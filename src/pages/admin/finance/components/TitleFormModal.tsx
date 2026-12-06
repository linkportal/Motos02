import { useMemo, useState } from 'react';
import type { PaymentCondition, FinanceAccount } from '@/hooks/useFinance';
import { fmtMoney } from '@/hooks/useFinance';

export interface TitleFormValue {
  id?: number;
  description: string;
  name: string;
  email: string;
  total_amount: number;
  payment_condition_id: number | null;
  account_id: number | null;
  first_due_date: string;
  notes: string;
}

interface TitleFormModalProps {
  kind: 'receivable' | 'payable';
  editing: TitleFormValue | null;
  conditions: PaymentCondition[];
  accounts: FinanceAccount[];
  onClose: () => void;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  saving: boolean;
}

function splitPreview(total: number, count: number): number[] {
  const n = Math.max(1, Math.floor(count));
  const base = Math.round((total / n) * 100) / 100;
  const out: number[] = [];
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const v = i === n - 1 ? Math.round((total - acc) * 100) / 100 : base;
    out.push(v);
    acc += v;
  }
  return out;
}

function toLocalDateInput(d: string): string {
  if (!d) {
    const now = new Date();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${m}-${day}`;
  }
  return d.includes('T') ? d.slice(0, 10) : d.slice(0, 10);
}

const inputCls =
  'w-full px-3 py-2.5 text-sm text-foreground-900 bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400 placeholder:text-foreground-400';
const labelCls = 'block text-sm font-medium text-foreground-700 mb-1.5';

export default function TitleFormModal({
  kind,
  editing,
  conditions,
  accounts,
  onClose,
  onSubmit,
  saving,
}: TitleFormModalProps) {
  const isReceivable = kind === 'receivable';
  const [description, setDescription] = useState(editing?.description || '');
  const [name, setName] = useState(editing?.name || '');
  const [email, setEmail] = useState(editing?.email || '');
  const [total, setTotal] = useState(editing?.total_amount ? String(editing.total_amount) : '');
  const [conditionId, setConditionId] = useState<number | null>(editing?.payment_condition_id ?? null);
  const [accountId, setAccountId] = useState<number | null>(editing?.account_id ?? null);
  const [dueDate, setDueDate] = useState(toLocalDateInput(editing?.first_due_date || ''));
  const [notes, setNotes] = useState(editing?.notes || '');
  const [formError, setFormError] = useState<string | null>(null);

  const condition = useMemo(
    () => conditions.find((c) => c.id === conditionId) || null,
    [conditions, conditionId]
  );

  const preview = useMemo(() => {
    const totalNum = Number(total || 0);
    if (!condition || totalNum <= 0) return [];
    return splitPreview(totalNum, condition.installments);
  }, [condition, total]);

  const handleSubmit = async () => {
    setFormError(null);
    const totalNum = Number(total || 0);
    if (!description.trim()) {
      setFormError('Informe a descrição do título.');
      return;
    }
    if (!totalNum || totalNum <= 0) {
      setFormError('Informe um valor válido.');
      return;
    }
    if (!conditionId) {
      setFormError('Selecione a condição de pagamento.');
      return;
    }
    if (!dueDate) {
      setFormError('Informe a data do primeiro vencimento.');
      return;
    }
    try {
      const payload: Record<string, unknown> = {
        description: description.trim(),
        total_amount: totalNum,
        payment_condition_id: conditionId,
        account_id: accountId,
        first_due_date: dueDate,
        notes: notes.trim() || null,
      };
      if (isReceivable) {
        payload.customer_name = name.trim() || null;
        payload.customer_email = email.trim() || null;
      } else {
        payload.supplier_name = name.trim() || null;
      }
      await onSubmit(payload);
      onClose();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Erro ao salvar.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-background-50 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-bold text-lg text-foreground-900">
            {editing ? 'Editar' : 'Novo'} {isReceivable ? 'Recebimento' : 'Pagamento'}
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-background-100 text-foreground-500 cursor-pointer"
          >
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div>
            <label className={labelCls}>Descrição *</label>
            <input
              className={inputCls}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isReceivable ? 'Ex.: Venda - Volt R1' : 'Ex.: Compra de peças'}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{isReceivable ? 'Cliente' : 'Fornecedor'}</label>
              <input
                className={inputCls}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isReceivable ? 'Nome do cliente' : 'Nome do fornecedor'}
              />
            </div>
            {isReceivable && (
              <div>
                <label className={labelCls}>E-mail</label>
                <input
                  className={inputCls}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="cliente@email.com"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Valor total (R$) *</label>
              <input
                className={inputCls}
                type="number"
                min="0"
                step="0.01"
                value={total}
                onChange={(e) => setTotal(e.target.value)}
                placeholder="0,00"
              />
            </div>
            <div>
              <label className={labelCls}>Data do 1º vencimento *</label>
              <input
                className={inputCls}
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Condição de pagamento *</label>
              <select
                className={inputCls}
                value={conditionId ?? ''}
                onChange={(e) => setConditionId(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Selecione...</option>
                {conditions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.installments}x)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Conta</label>
              <select
                className={inputCls}
                value={accountId ?? ''}
                onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Sem conta</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {condition && preview.length > 0 && (
            <div className="bg-background-100 rounded-lg p-3">
              <p className="text-xs font-semibold text-foreground-600 uppercase tracking-wide mb-2">
                Prévia das parcelas ({preview.length}x)
              </p>
              <ul className="space-y-1">
                {preview.map((v, i) => (
                  <li key={i} className="flex items-center justify-between text-sm text-foreground-700">
                    <span>Parcela {i + 1}</span>
                    <span className="font-medium">{fmtMoney(v)}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-foreground-500 mt-2">
                Total: <span className="font-semibold text-foreground-700">{fmtMoney(Number(total || 0))}</span>
              </p>
            </div>
          )}

          <div>
            <label className={labelCls}>Observações</label>
            <textarea
              className={`${inputCls} resize-none`}
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anotações opcionais"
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
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}