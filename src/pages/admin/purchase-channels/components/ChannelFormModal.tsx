import { useState } from 'react';
import type { PurchaseChannel } from '@/hooks/usePurchaseChannels';
import {
  CHANNEL_KIND_OPTIONS,
  COUNTRY_SUGGESTIONS,
  CURRENCY_OPTIONS,
  type ChannelKind,
} from '@/lib/purchaseChannels';

interface ChannelFormModalProps {
  initial: PurchaseChannel | null;
  onSave: (channel: PurchaseChannel) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const empty: PurchaseChannel = {
  id: '',
  name: '',
  kind: 'sales',
  country: 'Brasil',
  currency: 'BRL',
  url: '',
  match: '',
  icon: 'ri-store-2-line',
  accent: 'bg-secondary-100 text-secondary-700',
  active: true,
  notes: '',
  last_synced_at: null,
  supplier_count: 0,
  client_count: 0,
};

const inputCls =
  'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900';

export default function ChannelFormModal({ initial, onSave, onClose }: ChannelFormModalProps) {
  const [form, setForm] = useState<PurchaseChannel>(initial ? { ...empty, ...initial } : { ...empty });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!form.name.trim()) {
      setError('Informe o nome do canal.');
      return;
    }
    setSaving(true);
    setError(null);
    const res = await onSave(form);
    setSaving(false);
    if (res.ok) onClose();
    else setError(res.error || 'Erro ao salvar canal.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      <div
        className="bg-background-50 rounded-xl w-full max-w-lg my-8 shadow-lg border border-background-200/70"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-semibold text-foreground-900 text-base">
            {initial ? 'Editar canal' : 'Novo canal'}
          </h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {error && (
            <div className="px-3 py-2.5 rounded-lg text-xs font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Nome do canal *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Ex: Mercado Livre, Shopee, Wix, 1688..."
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Como este canal é usado *</label>
            <div className="inline-flex bg-background-100 rounded-full p-1">
              {CHANNEL_KIND_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, kind: o.value as ChannelKind }))}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    form.kind === o.value
                      ? 'bg-primary-500 text-background-50'
                      : 'text-foreground-500 hover:text-foreground-800'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-foreground-400 mt-1.5">
              Vendas = onde a loja vende (lojas, catálogos). Compras = onde a loja busca fornecedores.
              Um mesmo canal pode ser os dois.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">País</label>
              <input
                type="text"
                list="channel-countries"
                value={form.country}
                onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                placeholder="Ex: Brasil"
                className={inputCls}
              />
              <datalist id="channel-countries">
                {COUNTRY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Moeda</label>
              <select
                value={form.currency}
                onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
                className={`${inputCls} cursor-pointer`}
              >
                {!CURRENCY_OPTIONS.some((o) => o.value === form.currency) && form.currency && (
                  <option value={form.currency}>{form.currency}</option>
                )}
                {CURRENCY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>
          <p className="text-[11px] text-foreground-400 -mt-1 flex items-start gap-1.5">
            <span className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0 mt-0.5"><i className="ri-information-line"></i></span>
            País e moeda são do canal. Fornecedores e clientes ligados a ele herdam os dois valores — e cada
            cadastro pode ajustar os seus. Padrão: Brasil / BRL.
          </p>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Endereço / site</label>
            <input
              type="text"
              value={form.url}
              onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))}
              placeholder="https://..."
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Palavras-chave (fornecedores deste canal)</label>
            <input
              type="text"
              value={form.match}
              onChange={(e) => setForm((p) => ({ ...p, match: e.target.value }))}
              placeholder="Ex: mercado livre, mercadolivre"
              className={inputCls}
            />
            <p className="text-[11px] text-foreground-400 mt-1.5">
              Usadas para reconhecer, na sua base, os fornecedores que vêm deste canal. Separe por vírgula.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Observações</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              rows={2}
              maxLength={300}
              placeholder="Notas sobre o canal..."
              className={`${inputCls} resize-none`}
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-foreground-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
              className="accent-primary-500 w-4 h-4"
            />
            Canal ativo
          </label>
        </div>

        <div className="px-6 py-4 border-t border-background-200/70 flex items-center justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
            Cancelar
          </button>
          <button onClick={handleSubmit} disabled={saving} className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
            {saving ? 'Salvando...' : initial ? 'Atualizar' : 'Criar canal'}
          </button>
        </div>
      </div>
    </div>
  );
}