import { useState } from 'react';
import type { FinanceAccount, FinanceInstallment } from '@/hooks/useFinance';
import { fmtMoney, fmtDate } from '@/hooks/useFinance';

interface PaymentActionModalProps {
  kind: 'receivable' | 'payable';
  installment: FinanceInstallment;
  titleLabel: string;
  accounts: FinanceAccount[];
  saving: boolean;
  onConfirm: (accountId: number) => Promise<void>;
  onClose: () => void;
}

const inputCls =
  'w-full px-3 py-2.5 text-sm text-foreground-900 bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400';
const labelCls = 'block text-sm font-medium text-foreground-700 mb-1.5';

export default function PaymentActionModal({
  kind,
  installment,
  titleLabel,
  accounts,
  saving,
  onConfirm,
  onClose,
}: PaymentActionModalProps) {
  const [accountId, setAccountId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const isReceivable = kind === 'receivable';

  const handleConfirm = async () => {
    setFormError(null);
    if (!accountId) {
      setFormError('Selecione a conta para lançar a movimentação.');
      return;
    }
    try {
      await onConfirm(accountId);
      onClose();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Erro ao processar.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-background-50 rounded-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-bold text-lg text-foreground-900">
            {isReceivable ? 'Receber parcela' : 'Pagar parcela'}
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-background-100 text-foreground-500 cursor-pointer"
          >
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div className="bg-background-100 rounded-lg p-3 text-sm">
            <p className="text-foreground-700">
              <span className="text-foreground-500">Título:</span> {titleLabel}
            </p>
            <p className="text-foreground-700 mt-1">
              <span className="text-foreground-500">Parcela:</span> {installment.installment_number} • venc.{' '}
              {fmtDate(installment.due_date)}
            </p>
            <p className="mt-1 font-semibold text-foreground-900">{fmtMoney(installment.amount)}</p>
          </div>

          <div>
            <label className={labelCls}>Conta de {isReceivable ? 'recebimento' : 'pagamento'} *</label>
            <select
              className={inputCls}
              value={accountId ?? ''}
              onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">Selecione a conta...</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} {a.account_type ? `(${a.account_type})` : ''}
                </option>
              ))}
            </select>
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
            onClick={handleConfirm}
            disabled={saving}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-background-50 text-sm font-semibold rounded-lg disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap ${
              isReceivable ? 'bg-accent-500 hover:bg-accent-600' : 'bg-primary-500 hover:bg-primary-600'
            }`}
          >
            {saving && <span className="w-4 h-4 border-2 border-background-50 border-t-transparent rounded-full animate-spin"></span>}
            {saving ? 'Processando...' : isReceivable ? 'Confirmar Recebimento' : 'Confirmar Pagamento'}
          </button>
        </div>
      </div>
    </div>
  );
}