import { useState } from 'react';
import type { AutomationConfig, PaymentAccount, PendingPayable, ReceiptItem } from '@/hooks/useAutomation';

function fmtMoney(v: number): string {
  return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 });
}

function fmtDate(d: string | null): string {
  if (!d) return '—';
  const date = new Date(d.length === 10 ? d + 'T00:00:00' : d);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('pt-BR');
}

interface Props {
  config: AutomationConfig | null;
  receipts: ReceiptItem[];
  pending: PendingPayable[];
  accounts: PaymentAccount[];
  totals: { received: number; allocatable: number; total_pending: number };
  onToggleEnabled: (v: boolean) => void;
  onPercent: (v: number) => void;
  onSourceAccount: (id: number | null) => void;
  onApply: (accountId: number) => Promise<void>;
  applying: boolean;
}

export default function PaymentSyncTab({
  config, receipts, pending, accounts, totals, onToggleEnabled, onPercent, onSourceAccount, onApply, applying,
}: Props) {
  const [accountId, setAccountId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const runApply = async () => {
    setMessage(null);
    if (!accountId) {
      setMessage({ type: 'error', text: 'Selecione a conta bancária para pagar o fornecedor.' });
      return;
    }
    if (totals.allocatable <= 0) {
      setMessage({ type: 'error', text: 'Não há valor alocável agora. Registre recebimentos da loja primeiro.' });
      return;
    }
    try {
      await onApply(accountId);
      setMessage({ type: 'success', text: 'Pagamento dos fornecedores aplicado com o dinheiro recebido da loja!' });
      onSourceAccount(accountId);
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao aplicar pagamento.' });
    }
  };

  const autoAccount = config?.payment_source_account_id ?? null;

  return (
    <div className="space-y-6">
      <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="max-w-md">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-7 h-7 rounded-lg bg-green-100 flex items-center justify-center text-green-700">
                <i className="ri-exchange-funds-line text-sm"></i>
              </span>
              <h3 className="font-heading font-semibold text-foreground-900">Sincronizar pagamentos com recebimentos</h3>
            </div>
            <p className="text-xs text-foreground-500 leading-relaxed">
              Define quanto do dinheiro que entra da loja vai direto para pagar os fornecedores. O sistema calcula o
              plano e aplica as baixas das contas a pagar automaticamente.
            </p>
          </div>
          <button
            onClick={() => onToggleEnabled(!config?.payment_sync_enabled)}
            className={`relative w-12 h-6 rounded-full transition-colors cursor-pointer whitespace-nowrap ${config?.payment_sync_enabled ? 'bg-green-500' : 'bg-background-200'}`}
          >
            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-background-50 shadow transition-transform ${config?.payment_sync_enabled ? 'translate-x-6' : 'translate-x-0.5'}`} />
          </button>
        </div>

        {config?.payment_sync_enabled && (
          <div className="mt-4 pt-4 border-t border-background-200/70 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-foreground-700 mb-1.5">
                Percentual dos recebimentos destinado a fornecedores: <strong>{config.payment_allocation_percent ?? 60}%</strong>
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={config.payment_allocation_percent ?? 60}
                onChange={(e) => onPercent(Number(e.target.value))}
                className="w-full accent-green-600 cursor-pointer"
              />
              <p className="text-[10px] text-foreground-400 mt-1">
                Ex: 60% de cada R$ 1 recebido da loja vai para as contas a pagar dos fornecedores.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-foreground-700 mb-1.5">Conta bancária padrão para pagar fornecedores</label>
              <select
                value={autoAccount ?? accountId ?? ''}
                onChange={(e) => {
                  const v = e.target.value ? Number(e.target.value) : null;
                  setAccountId(v);
                  onSourceAccount(v);
                }}
                className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
              >
                <option value="">Selecionar conta...</option>
                {accounts.map((a) => (
                  <option key={a.id} value={String(a.id)}>{a.name}{a.bank_name ? ` · ${a.bank_name}` : ''}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">Recebido da loja</p>
          <p className="font-heading font-bold text-2xl text-green-600 whitespace-nowrap">{fmtMoney(totals.received)}</p>
          <p className="text-[11px] text-foreground-500 mt-1">{receipts.length} recebimento(s) pagos</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">Disponível p/ fornecedores</p>
          <p className="font-heading font-bold text-2xl text-foreground-900 whitespace-nowrap">{fmtMoney(totals.allocatable)}</p>
          <p className="text-[11px] text-foreground-500 mt-1">{(config?.payment_allocation_percent ?? 60)}% do recebido</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">A pagar (fornecedores)</p>
          <p className="font-heading font-bold text-2xl text-accent-600 whitespace-nowrap">{fmtMoney(totals.total_pending)}</p>
          <p className="text-[11px] text-foreground-500 mt-1">{pending.length} parcela(s) em aberto</p>
        </div>
      </div>

      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          <span className="w-4 h-4 flex items-center justify-center"><i className={message.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i></span>
          {message.text}
          <button onClick={() => setMessage(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer"><i className="ri-close-line"></i></button>
        </div>
      )}

      {/* Receipts */}
      <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-background-200/70 flex items-center justify-between">
          <h3 className="font-heading font-semibold text-foreground-900 text-sm">Recebimentos da loja (parcelas pagas)</h3>
          <span className="text-xs text-foreground-400">{receipts.length}</span>
        </div>
        {receipts.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-foreground-400">
            Nenhum recebimento pago ainda. Quando você der baixa nos recebimentos da loja (Financeiro → A Receber), eles aparecem aqui.
          </p>
        ) : (
          <div className="divide-y divide-background-100 max-h-60 overflow-y-auto">
            {receipts.slice(-12).reverse().map((r) => (
              <div key={r.id} className="flex items-center justify-between px-5 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm text-foreground-800 truncate">{r.description}</p>
                  <p className="text-[10px] text-foreground-400">pago em {fmtDate(r.paid_at?.slice(0, 10) || null)}</p>
                </div>
                <span className="text-sm font-semibold text-green-600 whitespace-nowrap">+ {fmtMoney(r.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Apply */}
      {pending.length > 0 && totals.allocatable > 0 && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-green-900">Plano de pagamento sugerido</p>
              <p className="text-xs text-green-700 mt-0.5">
                Aplicar <strong>{fmtMoney(totals.allocatable)}</strong> nas parcelas mais antigas a pagar dos fornecedores, a partir da conta selecionada.
              </p>
            </div>
            <button
              onClick={runApply}
              disabled={applying || !accountId}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center">
                <i className={applying ? 'ri-loader-4-line animate-spin' : 'ri-bank-card-line'}></i>
              </span>
              {applying ? 'Aplicando...' : 'Aplicar pagamento aos fornecedores'}
            </button>
          </div>
          <div className="mt-4 space-y-2 max-h-56 overflow-y-auto">
            {pending.map((p) => (
              <div key={p.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-background-50 border border-green-100">
                <div className="min-w-0">
                  <p className="text-xs text-foreground-800 truncate">{p.description}</p>
                  <p className="text-[10px] text-foreground-400">Parcela {p.installment_number} · vence {fmtDate(p.due_date)}{p.supplier_name ? ` · ${p.supplier_name}` : ''}</p>
                </div>
                <span className="text-sm font-semibold text-foreground-800 whitespace-nowrap">- {fmtMoney(p.remaining)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {totals.allocatable <= 0 && pending.length > 0 && (
        <div className="px-5 py-6 text-center rounded-lg border border-background-200/70 bg-background-50">
          <p className="text-sm text-foreground-500">Há contas a pagar pendentes, mas ainda não há recebimentos da loja para alocar. Registre as vendas e dê baixa nos recebimentos para liberar o pagamento automático aos fornecedores.</p>
        </div>
      )}
    </div>
  );
}