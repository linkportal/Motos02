import { useState } from 'react';
import type { SupplierListing, ProspectSupplier } from '@/hooks/useProspecting';

interface Props {
  suppliers: ProspectSupplier[];
  initial: SupplierListing | null;
  onSave: (data: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const emptyForm = {
  supplier_id: '',
  product_name: '',
  sku: '',
  price: '',
  currency: 'BRL',
  url: '',
  platform: 'Direto',
  source_type: 'revenda',
  min_order_qty: '1',
  lead_time_days: '',
  status: 'novo',
  notes: '',
};

const SOURCE_OPTIONS = [
  { value: 'china_direto', label: 'China (direto)', icon: 'ri-flight-takeoff-line' },
  { value: 'brasil', label: 'Brasil', icon: 'ri-map-pin-2-line' },
  { value: 'revenda', label: 'Revenda (ML/Ali/Shopee)', icon: 'ri-store-2-line' },
];

const PLATFORM_OPTIONS = ['Direto', 'Alibaba', 'Made-in-China', 'Mercado Livre', 'AliExpress', 'Shopee', 'Amazon', 'Ebay', 'OLX', 'Outro'];

const STATUS_OPTIONS = ['novo', 'avaliando', 'vinculado', 'descartado'];

const inputCls = 'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400';

export default function ListingFormModal({ suppliers, initial, onSave, onClose }: Props) {
  const [form, setForm] = useState(() =>
    initial
      ? {
          supplier_id: initial.supplier_id ? String(initial.supplier_id) : '',
          product_name: initial.product_name,
          sku: initial.sku || '',
          price: initial.price != null ? String(initial.price) : '',
          currency: initial.currency || 'BRL',
          url: initial.url || '',
          platform: initial.platform || 'Direto',
          source_type: initial.source_type || 'revenda',
          min_order_qty: initial.min_order_qty ? String(initial.min_order_qty) : '1',
          lead_time_days: initial.lead_time_days ? String(initial.lead_time_days) : '',
          status: initial.status || 'novo',
          notes: initial.notes || '',
        }
      : emptyForm
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const set = (field: keyof typeof emptyForm, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!form.product_name.trim()) {
      setFormError('Informe o nome do item.');
      return;
    }
    setSaving(true);
    setFormError(null);
    const res = await onSave({
      id: initial?.id,
      supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
      product_name: form.product_name,
      sku: form.sku || null,
      price: form.price !== '' ? Number(form.price) : null,
      currency: form.currency,
      url: form.url || null,
      platform: form.platform,
      source_type: form.source_type,
      min_order_qty: form.min_order_qty ? Number(form.min_order_qty) : 1,
      lead_time_days: form.lead_time_days ? Number(form.lead_time_days) : null,
      status: form.status,
      notes: form.notes || null,
    });
    setSaving(false);
    if (!res.ok) {
      setFormError(res.error || 'Erro ao salvar.');
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-background-50 rounded-xl w-full max-w-2xl my-8 shadow-lg border border-background-200/70" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-semibold text-foreground-900 text-base">
            {initial ? 'Editar Item Garimpado' : 'Novo Item Garimpado'}
          </h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {formError && (
            <div className="px-3 py-2.5 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Nome do item *</label>
              <input
                type="text"
                value={form.product_name}
                onChange={(e) => set('product_name', e.target.value)}
                placeholder="Ex: Bateria 72V 30Ah para moto elétrica"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Fornecedor</label>
              <select
                value={form.supplier_id}
                onChange={(e) => set('supplier_id', e.target.value)}
                className={`${inputCls} cursor-pointer`}
              >
                <option value="">Sem fornecedor vinculado</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.country})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Origem</label>
              <select
                value={form.source_type}
                onChange={(e) => set('source_type', e.target.value)}
                className={`${inputCls} cursor-pointer`}
              >
                {SOURCE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Preço de compra</label>
              <div className="flex gap-2">
                <input type="number" min="0" step="0.01" value={form.price} onChange={(e) => set('price', e.target.value)} placeholder="0,00" className={inputCls} />
                <select
                  value={form.currency}
                  onChange={(e) => set('currency', e.target.value)}
                  className={`${inputCls} w-24 cursor-pointer`}
                >
                  <option value="BRL">R$</option>
                  <option value="USD">US$</option>
                  <option value="CNY">¥</option>
                  <option value="EUR">€</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Canal</label>
              <select
                value={form.platform}
                onChange={(e) => set('platform', e.target.value)}
                className={`${inputCls} cursor-pointer`}
              >
                {PLATFORM_OPTIONS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">SKU / Ref. do fornecedor</label>
              <input type="text" value={form.sku} onChange={(e) => set('sku', e.target.value)} placeholder="Ex: BATT-72V30AH" className={inputCls} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Qtd. mínima</label>
              <input type="number" min="1" value={form.min_order_qty} onChange={(e) => set('min_order_qty', e.target.value)} className={inputCls} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Prazo (dias)</label>
              <input type="number" min="0" value={form.lead_time_days} onChange={(e) => set('lead_time_days', e.target.value)} placeholder="Ex: 35" className={inputCls} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Status</label>
              <select
                value={form.status}
                onChange={(e) => set('status', e.target.value)}
                className={`${inputCls} cursor-pointer`}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s === 'novo' ? 'Novo' : s === 'avaliando' ? 'Avaliando' : s === 'vinculado' ? 'Vinculado' : 'Descartado'}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">URL do anúncio</label>
              <input type="text" value={form.url} onChange={(e) => set('url', e.target.value)} placeholder="https://..." className={inputCls} />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Observações</label>
              <textarea
                value={form.notes}
                onChange={(e) => set('notes', e.target.value)}
                rows={2}
                maxLength={300}
                placeholder="Fretes, impostos, qualidade, negociação..."
                className={`${inputCls} resize-none`}
              />
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-background-200/70 flex items-center justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
            {saving ? 'Salvando...' : initial ? 'Atualizar' : 'Adicionar Item'}
          </button>
        </div>
      </div>
    </div>
  );
}