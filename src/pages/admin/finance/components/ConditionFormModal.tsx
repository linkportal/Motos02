import { useState } from 'react';
import type { PaymentCondition } from '@/hooks/useFinance';
import { fmtMoney } from '@/hooks/useFinance';

interface ConditionFormModalProps {
  editing: PaymentCondition | null;
  onClose: () => void;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  saving: boolean;
}

const inputCls =
  'w-full px-3 py-2.5 text-sm text-foreground-900 bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400';
const labelCls = 'block text-sm font-medium text-foreground-700 mb-1.5';

export default function ConditionFormModal({ editing, onClose, onSubmit, saving }: ConditionFormModalProps) {
  const [name, setName] = useState(editing?.name || '');
  const [installments, setInstallments] = useState(editing ? String(editing.installments) : '1');
  const [interest, setInterest] = useState(editing ? String(editing.interest_rate || 0) : '0');
  const [description, setDescription] = useState(editing?.description || '');
  const [formError, setFormError] = useState<string | null>(null);

  const n = Math.max(1, Math.floor(Number(installments || 1)));
  const sample = 1000;

  const handleSubmit = async () => {
    setFormError(null);
    if (!name.trim()) {
      setFormError('Informe o nome da condição.');
      return;
    }
    if (!n || n < 1) {
      setFormError('Número de parcelas inválido.');
      return;
    }
    try {
      await onSubmit({
        name: name.trim(),
        installments: n,
        interest_rate: Number(interest || 0),
        description: description.trim() || null,
        is_default: editing?.is_default || false,
      });
      onClose();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Erro ao salvar.');
    }
  };

  const parcela = Math.round((sample / n) * 100) / 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-background-50 rounded-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-bold text-lg text-foreground-900">
            {editing ? 'Editar condição' : 'Nova condição de pagamento'}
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
            <label className={labelCls}>Nome *</label>
            <input
              className={inputCls}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Parcelado 6x"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Nº de parcelas *</label>
              <input
                className={inputCls}
                type="number"
                min="1"
                value={installments}
                onChange={(e) => setInstallments(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Juros (% a.m.)</label>
              <input
                className={inputCls}
                type="number"
                min="0"
                step="0.01"
                value={interest}
                onChange={(e) => setInterest(e.target.value)}
                placeholder="0,00"
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Descrição</label>
            <textarea
              className={`${inputCls} resize-none`}
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalhes da condição"
            />
          </div>

          <div className="bg-background-100 rounded-lg p-3 text-sm text-foreground-700">
            <p>
              {n}x de <span className="font-semibold">{fmtMoney(parcela)}</span> para cada{' '}
              <span className="font-semibold">{fmtMoney(sample)}</span>
              {Number(interest) > 0 && (
                <span className="text-foreground-500"> (juros de {Number(interest)}% a.m.)</span>
              )}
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