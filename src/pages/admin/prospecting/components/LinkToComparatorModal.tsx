import { useMemo, useState } from 'react';
import type { SupplierListing } from '@/hooks/useProspecting';

interface Props {
  item: SupplierListing;
  productName: string | null;
  productPrice: number | null;
  onSave: (productId: number, markup: number) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

function fmt(value: number | null, currency: string): string {
  const n = Number(value || 0);
  const code = currency === 'BRL' ? 'BRL' : currency === 'USD' ? 'USD' : currency === 'CNY' ? 'CNY' : 'EUR';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: code });
}

const inputCls = 'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400';

export default function LinkToComparatorModal({ item, productName, productPrice, onSave, onClose }: Props) {
  const [markup, setMarkup] = useState('50');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggested = useMemo(() => {
    const cost = Number(item.price || 0);
    return cost * (1 + (Number(markup) || 0) / 100);
  }, [item.price, markup]);

  const handleSave = async () => {
    if (!item.product_id) {
      setError('Este item ainda não está vinculado a um produto do catálogo.');
      return;
    }
    setSaving(true);
    setError(null);
    const res = await onSave(item.product_id, Number(markup) || 0);
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Erro ao criar ligação.');
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-background-50 rounded-xl w-full max-w-md my-8 shadow-lg border border-background-200/70" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-semibold text-foreground-900 text-base">Criar Ligação no Comparador</h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {error && (
            <div className="px-3 py-2.5 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {error}
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-background-100 text-sm">
              <span className="text-foreground-600">Item garimpado</span>
              <span className="font-medium text-foreground-800 text-right max-w-[55%] truncate">{item.product_name}</span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-background-100 text-sm">
              <span className="text-foreground-600">Fornecedor</span>
              <span className="font-medium text-foreground-800">{item.supplier?.name || '—'}</span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-background-100 text-sm">
              <span className="text-foreground-600">Custo de compra</span>
              <span className="font-semibold text-foreground-800">{fmt(item.price, item.currency)}</span>
            </div>
            {productName && (
              <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-background-100 text-sm">
                <span className="text-foreground-600">Produto do catálogo</span>
                <span className="font-medium text-foreground-800 text-right max-w-[55%] truncate">{productName}</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Markup (%) para sugestão de venda</label>
            <input type="number" min="0" step="0.01" value={markup} onChange={(e) => setMarkup(e.target.value)} className={inputCls} />
          </div>

          {Number(markup) > 0 && (
            <div className="px-3 py-2.5 rounded-lg bg-background-100 text-sm flex items-center justify-between">
              <span className="text-foreground-600">Preço sugerido de venda</span>
              <span className="font-semibold text-primary-700 whitespace-nowrap">{fmt(suggested, item.currency)}</span>
            </div>
          )}

          {productPrice != null && (
            <p className="text-xs text-foreground-500">
              Preço atual do catálogo: {productPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </p>
          )}

          <p className="text-xs text-foreground-400">
            A ligação produto ↔ fornecedor será criada no Comparador de Fornecedores com custo, moeda, SKU, URL e prazo vindos deste item garimpado.
          </p>
        </div>

        <div className="px-6 py-4 border-t border-background-200/70 flex items-center justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
            {saving ? 'Criando...' : 'Criar Ligação'}
          </button>
        </div>
      </div>
    </div>
  );
}