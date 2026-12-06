import { useState } from 'react';
import type { Referral, RewardType, ReferralStatus } from '@/hooks/useReferrals';
import { REWARD_TYPE_LABELS, STATUS_LABELS } from '@/hooks/useReferrals';

interface ReferralFormModalProps {
  referral: Referral | null;
  onSave: (referral: Partial<Referral>) => Promise<void>;
  onClose: () => void;
}

const emptyForm = {
  referrer_name: '',
  referrer_email: '',
  referral_code: '',
  referred_name: '',
  referred_email: '',
  status: 'pending' as ReferralStatus,
  reward_type: 'percent' as RewardType,
  reward_value: 10,
  order_id: '',
  order_total: 0,
  notes: '',
};

export default function ReferralFormModal({ referral, onSave, onClose }: ReferralFormModalProps) {
  const [form, setForm] = useState(() =>
    referral
      ? {
          referrer_name: referral.referrer_name || '',
          referrer_email: referral.referrer_email || '',
          referral_code: referral.referral_code || '',
          referred_name: referral.referred_name || '',
          referred_email: referral.referred_email || '',
          status: referral.status,
          reward_type: referral.reward_type,
          reward_value: referral.reward_value,
          order_id: referral.order_id ? String(referral.order_id) : '',
          order_total: referral.order_total,
          notes: referral.notes || '',
        }
      : { ...emptyForm }
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async () => {
    setFormError(null);
    if (!form.referrer_name.trim() && !form.referrer_email.trim()) {
      setFormError('Informe o nome ou e-mail de quem indica.');
      return;
    }
    setSubmitting(true);
    try {
      await onSave({
        id: referral?.id,
        referrer_name: form.referrer_name,
        referrer_email: form.referrer_email,
        referral_code: form.referral_code,
        referred_name: form.referred_name,
        referred_email: form.referred_email,
        status: form.status,
        reward_type: form.reward_type,
        reward_value: Number(form.reward_value) || 0,
        order_id: form.order_id ? Number(form.order_id) : undefined,
        order_total: Number(form.order_total) || 0,
        notes: form.notes,
      });
      onClose();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Erro ao salvar.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = "w-full px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900";
  const labelCls = "block text-[10px] uppercase tracking-wide text-foreground-400 mb-1.5";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose}></div>
      <div className="relative bg-background-50 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70 sticky top-0 bg-background-50 z-10">
          <div>
            <h3 className="font-heading font-semibold text-foreground-900 text-lg">
              {referral ? 'Editar Indicação' : 'Nova Indicação'}
            </h3>
            <p className="text-xs text-foreground-500">Cadastre ou edite uma indicação no programa</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-background-100 text-foreground-500 cursor-pointer">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="p-6 space-y-5">
          {formError && (
            <div className="px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {formError}
            </div>
          )}

          <div>
            <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-2 flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-share-forward-line"></i></span>
              Quem Indica
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Nome</label>
                <input className={inputCls} placeholder="Ex.: Maria Souza" value={form.referrer_name} onChange={(e) => set('referrer_name', e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>E-mail</label>
                <input className={inputCls} type="email" placeholder="maria@email.com" value={form.referrer_email} onChange={(e) => set('referrer_email', e.target.value)} />
              </div>
            </div>
          </div>

          <div>
            <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-2 flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-user-add-line"></i></span>
              Quem Foi Indicado
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Nome</label>
                <input className={inputCls} placeholder="Ex.: João Pereira" value={form.referred_name} onChange={(e) => set('referred_name', e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>E-mail</label>
                <input className={inputCls} type="email" placeholder="joao@email.com" value={form.referred_email} onChange={(e) => set('referred_email', e.target.value)} />
              </div>
            </div>
          </div>

          <div>
            <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-2 flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-ticket-2-line"></i></span>
              Código e Pedido
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Código de Indicação</label>
                <input className={inputCls} placeholder="Ex.: EMOTO-ABC123" value={form.referral_code} onChange={(e) => set('referral_code', e.target.value.toUpperCase())} />
              </div>
              <div>
                <label className={labelCls}>Pedido (ID)</label>
                <input className={inputCls} placeholder="Ex.: 100023" value={form.order_id} onChange={(e) => set('order_id', e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Total do Pedido (R$)</label>
                <input className={inputCls} type="number" min="0" step="0.01" value={form.order_total} onChange={(e) => set('order_total', Number(e.target.value))} />
              </div>
            </div>
          </div>

          <div>
            <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-2 flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-settings-3-line"></i></span>
              Status e Recompensa
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Status</label>
                <select className={inputCls} value={form.status} onChange={(e) => set('status', e.target.value as ReferralStatus)}>
                  {(Object.keys(STATUS_LABELS) as ReferralStatus[]).map((s) => (
                    <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Tipo de Recompensa</label>
                <select className={inputCls} value={form.reward_type} onChange={(e) => set('reward_type', e.target.value as RewardType)}>
                  {(Object.keys(REWARD_TYPE_LABELS) as RewardType[]).map((t) => (
                    <option key={t} value={t}>{REWARD_TYPE_LABELS[t]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>{form.reward_type === 'percent' ? 'Valor (%)' : 'Valor (R$)'}</label>
                <input className={inputCls} type="number" min="0" step={form.reward_type === 'percent' ? '1' : '0.01'} value={form.reward_value} onChange={(e) => set('reward_value', Number(e.target.value))} />
              </div>
            </div>
          </div>

          <div>
            <label className={labelCls}>Observações</label>
            <textarea
              className={`${inputCls} resize-none`}
              rows={3}
              maxLength={500}
              placeholder="Observações sobre a indicação (opcional)"
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
            ></textarea>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-background-200/70">
          <button onClick={onClose} className="inline-flex items-center px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center">
              {submitting ? <i className="ri-loader-4-line animate-spin"></i> : <i className="ri-check-line"></i>}
            </span>
            {submitting ? 'Salvando...' : referral ? 'Salvar Alterações' : 'Criar Indicação'}
          </button>
        </div>
      </div>
    </div>
  );
}