import { useMemo, useState } from 'react';
import type { SupplierListing } from '@/hooks/useProspecting';

interface Props {
  item: SupplierListing;
  onCreate: (quantity: number) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

function fmt(value: number | null, currency: string): string {
  const n = Number(value || 0);
  const code = currency === 'BRL' ? 'BRL' : currency === 'USD' ? 'USD' : currency === 'CNY' ? 'CNY' : 'EUR';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: code });
}

const inputCls = 'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400';

export default function CreatePurchaseOrderModal({ item, onCreate, onClose }: Props) {
  const [quantity, setQuantity] = useState(String(item.min_order_qty || 1));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = useMemo(() => Number(item.price || 0) * (Number(quantity) || 0), [item.price, quantity]);

  const handleCreate = async () => {
    const q = Number(quantity);
    if (!q || q <= 0) {
      setError('Informe uma quantidade válida.');
      return;
    }
    setSaving(true);
    setError(null);
    const res = await onCreate(q);
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Erro ao criar ordem de compra.');
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-background-50 rounded-xl w-full max-w-md my-8 shadow-lg border border-background-200/70" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-semibold text-foreground-900 text-base">Gerar Ordem de Compra</h3>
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
              <span className="text-foreground-600">Item</span>
              <span className="font-medium text-foreground-800 text-right max-w-[60%] truncate">{item.product_name}</span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-background-100 text-sm">
              <span className="text-foreground-600">Fornecedor</span>
              <span className="font-medium text-foreground-800">{item.supplier?.name || '—'}</span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-background-100 text-sm">
              <span className="text-foreground-600">Custo unitário</span>
              <span className="font-semibold text-foreground-800">{fmt(item.price, item.currency)}</span>
            </div>
            {item.lead_time_days && (
              <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-background-100 text-sm">
                <span className="text-foreground-600">Prazo estimado</span>
                <span className="font-medium text-foreground-800">{item.lead_time_days} dias</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Quantidade</label>
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className={inputCls}
            />
            {item.min_order_qty ? (
              <p className="text-[10px] text-foreground-400 mt-1">Qtd. mínima do fornecedor: {item.min_order_qty}</p>
            ) : null}
          </div>

          {Number(quantity) > 0 && (
            <div className="px-3 py-2.5 rounded-lg bg-background-100 text-sm flex items-center justify-between">
              <span className="text-foreground-600">Total do item</span>
              <span className="font-semibold text-primary-700 whitespace-nowrap">{fmt(total, item.currency)}</span>
            </div>
          )}

          <p className="text-xs text-foreground-400">
            Será criada uma Ordem de Compra (rascunho) com este item, vinculada ao produto do catálogo quando houver. Você poderá ajustar custos e condições depois em Compras → Ordens de Compra.
          </p>
        </div>

        <div className="px-6 py-4 border-t border-background-200/70 flex items-center justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
            Cancelar
          </button>
          <button onClick={handleCreate} disabled={saving} className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
            {saving ? 'Criando...' : 'Gerar Ordem de Compra'}
          </button>
        </div>
      </div>
    </div>
  );
}