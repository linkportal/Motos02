import { useState } from 'react';
import type { FinanceAccount } from '@/hooks/useFinance';

interface TransactionModalProps {
  defaultAccountId?: number | null;
  accounts: FinanceAccount[];
  onClose: () => void;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  saving: boolean;
}

const inputCls =
  'w-full px-3 py-2.5 text-sm text-foreground-900 bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400';
const labelCls = 'block text-sm font-medium text-foreground-700 mb-1.5';

export default function TransactionModal({
  defaultAccountId,
  accounts,
  onClose,
  onSubmit,
  saving,
}: TransactionModalProps) {
  const [accountId, setAccountId] = useState<number | null>(defaultAccountId ?? null);
  const [type, setType] = useState<'in' | 'out'>('in');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setFormError(null);
    const value = Number(amount || 0);
    if (!accountId) {
      setFormError('Selecione a conta.');
      return;
    }
    if (!description.trim()) {
      setFormError('Informe a descrição.');
      return;
    }
    if (!value || value <= 0) {
      setFormError('Informe um valor válido.');
      return;
    }
    try {
      await onSubmit({
        account_id: accountId,
        type,
        description: description.trim(),
        amount: value,
        category: 'manual',
      });
      onClose();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Erro ao lançar.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-background-50 rounded-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-bold text-lg text-foreground-900">Lançar movimentação</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-background-100 text-foreground-500 cursor-pointer"
          >
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div className="inline-flex items-center bg-background-100 rounded-full p-1">
            {[
              { value: 'in' as const, label: 'Entrada', icon: 'ri-arrow-down-line' },
              { value: 'out' as const, label: 'Saída', icon: 'ri-arrow-up-line' },
            ].map((t) => (
              <button
                key={t.value}
                onClick={() => setType(t.value)}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  type === t.value ? 'bg-background-50 text-primary-700 shadow-sm' : 'text-foreground-500 hover:text-foreground-700'
                }`}
              >
                <span className="w-4 h-4 flex items-center justify-center"><i className={`${t.icon} ${type === t.value ? 'text-primary-600' : 'text-foreground-400'}`}></i></span>
                {t.label}
              </button>
            ))}
          </div>

          <div>
            <label className={labelCls}>Conta *</label>
            <select
              className={inputCls}
              value={accountId ?? ''}
              onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">Selecione a conta...</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Descrição *</label>
            <input
              className={inputCls}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={type === 'in' ? 'Ex.: Depósito / Venda à vista' : 'Ex.: Pagamento de fornecedor'}
            />
          </div>

          <div>
            <label className={labelCls}>Valor (R$) *</label>
            <input
              className={inputCls}
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0,00"
            />
          </div>

          {formError && (
            <div className="px-3 py-2.5 rounded-lg bg-red-50 text-red-700 text-sm flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {formError}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-background-200/70">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            {saving && <span className="w-4 h-4 border-2 border-background-50 border-t-transparent rounded-full animate-spin"></span>}
            {saving ? 'Lançando...' : 'Lançar'}
          </button>
        </div>
      </div>
    </div>
  );
}