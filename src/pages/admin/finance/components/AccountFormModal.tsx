import { useState } from 'react';
import type { FinanceAccount } from '@/hooks/useFinance';

interface AccountFormModalProps {
  editing: FinanceAccount | null;
  onClose: () => void;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  saving: boolean;
}

const inputCls =
  'w-full px-3 py-2.5 text-sm text-foreground-900 bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400';
const labelCls = 'block text-sm font-medium text-foreground-700 mb-1.5';

export default function AccountFormModal({ editing, onClose, onSubmit, saving }: AccountFormModalProps) {
  const [name, setName] = useState(editing?.name || '');
  const [bankName, setBankName] = useState(editing?.bank_name || '');
  const [accountType, setAccountType] = useState(editing?.account_type || 'corrente');
  const [accountNumber, setAccountNumber] = useState(editing?.account_number || '');
  const [openingBalance, setOpeningBalance] = useState(
    editing ? String(editing.opening_balance || 0) : ''
  );
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setFormError(null);
    if (!name.trim()) {
      setFormError('Informe o nome da conta.');
      return;
    }
    try {
      await onSubmit({
        name: name.trim(),
        bank_name: bankName.trim() || null,
        account_type: accountType,
        account_number: accountNumber.trim() || null,
        opening_balance: Number(openingBalance || 0),
        currency: 'BRL',
      });
      onClose();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Erro ao salvar.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-background-50 rounded-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-bold text-lg text-foreground-900">
            {editing ? 'Editar conta' : 'Nova conta'}
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-background-100 text-foreground-500 cursor-pointer"
          >
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Nome da conta *</label>
              <input
                className={inputCls}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Caixa da Loja"
              />
            </div>
            <div>
              <label className={labelCls}>Banco</label>
              <input
                className={inputCls}
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="Ex.: Nubank"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Tipo</label>
              <select
                className={inputCls}
                value={accountType}
                onChange={(e) => setAccountType(e.target.value)}
              >
                <option value="corrente">Conta Corrente</option>
                <option value="poupanca">Poupança</option>
                <option value="caixa">Caixa</option>
                <option value="investimento">Investimento</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Nº da conta</label>
              <input
                className={inputCls}
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="00000-0"
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Saldo inicial (R$)</label>
            <input
              className={inputCls}
              type="number"
              min="0"
              step="0.01"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              placeholder="0,00"
            />
            <p className="text-xs text-foreground-500 mt-1">
              Usado como ponto de partida do saldo da conta.
            </p>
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
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}