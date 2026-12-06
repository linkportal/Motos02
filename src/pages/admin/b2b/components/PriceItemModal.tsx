import { useEffect, useMemo, useState } from 'react';
import type { B2BCustomer, B2BPriceItem, ProductOption } from '@/hooks/useB2B';

interface PriceItemModalProps {
  editing: B2BPriceItem | null;
  customers: B2BCustomer[];
  products: ProductOption[];
  defaultCustomerId?: number;
  saving: boolean;
  onClose: () => void;
  onSave: (data: Record<string, unknown>) => void;
}

const inputCls = 'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900';

function fmtBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function PriceItemModal({ editing, customers, products, defaultCustomerId, saving, onClose, onSave }: PriceItemModalProps) {
  const [customerId, setCustomerId] = useState<number>(editing?.customer_id || defaultCustomerId || customers[0]?.id || 0);
  const [productId, setProductId] = useState<number>(editing?.product_id || 0);
  const [productName, setProductName] = useState(editing?.product_name || '');
  const [sku, setSku] = useState(editing?.sku || '');
  const [discount, setDiscount] = useState<number>(editing?.discount_percentage ?? 0);
  const [unitPrice, setUnitPrice] = useState<number>(editing?.unit_price ?? 0);
  const [minQuantity, setMinQuantity] = useState<number>(editing?.min_quantity ?? 0);
  const [minValue, setMinValue] = useState<number>(editing?.min_value ?? 0);
  const [active, setActive] = useState(editing?.active ?? true);
  const [notes, setNotes] = useState(editing?.notes || '');
  const [err, setErr] = useState<string | null>(null);

  const listPrice = useMemo(() => {
    if (!productId) return 0;
    return products.find((p) => p.id === productId)?.price || 0;
  }, [productId, products]);

  // Quando troca o produto, preenche o nome e sugere preço pela lista.
  useEffect(() => {
    if (editing) return;
    const p = products.find((x) => x.id === productId);
    if (p) {
      setProductName(p.name);
      const suggested = discount > 0 ? p.price * (1 - discount / 100) : p.price;
      setUnitPrice(Number(suggested.toFixed(2)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  // Ao ajustar o desconto, recalcula o preço unitário a partir da lista.
  useEffect(() => {
    if (editing || !listPrice) return;
    setUnitPrice(Number((listPrice * (1 - discount / 100)).toFixed(2)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discount]);

  const savings = listPrice > 0 && unitPrice > 0 ? listPrice - unitPrice : 0;

  const handleSave = () => {
    if (!customerId) {
      setErr('Selecione o cliente.');
      return;
    }
    if (!productId && !productName.trim()) {
      setErr('Selecione um produto do catálogo.');
      return;
    }
    setErr(null);
    onSave({
      id: editing?.id,
      customer_id: customerId,
      product_id: productId || null,
      product_name: productName.trim(),
      sku: sku.trim(),
      discount_percentage: discount,
      unit_price: unitPrice,
      min_quantity: minQuantity,
      min_value: minValue,
      active,
      notes: notes.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-background-50 rounded-xl w-full max-w-2xl my-8 shadow-lg border border-background-200/70" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-semibold text-foreground-900 text-base flex items-center gap-2">
            <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-secondary-100 text-secondary-700">
              <i className="ri-price-tag-3-line text-sm"></i>
            </span>
            {editing ? 'Editar tabela de preço' : 'Nova tabela de preço'}
          </h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {err && (
            <div className="px-3 py-2.5 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {err}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Cliente atacadista *</label>
              <select value={customerId} onChange={(e) => setCustomerId(Number(e.target.value))} className={`${inputCls} cursor-pointer`}>
                <option value={0}>Selecione o cliente...</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Produto do catálogo *</label>
              <select value={productId} onChange={(e) => setProductId(Number(e.target.value))} className={`${inputCls} cursor-pointer`}>
                <option value={0}>Selecione o produto...</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}{p.price > 0 ? ` — ${fmtBRL(p.price)}` : ''}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Nome do item (negociado)</label>
              <input type="text" value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="Preenchido ao escolher o produto" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">SKU / Referência</label>
              <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Opcional" className={inputCls} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Desconto negociado (%)</label>
              <input type="number" min="0" max="100" step="0.1" value={discount} onChange={(e) => setDiscount(Number(e.target.value) || 0)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Preço unitário negociado (R$)</label>
              <input type="number" min="0" step="0.01" value={unitPrice} onChange={(e) => setUnitPrice(Number(e.target.value) || 0)} className={inputCls} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Quantidade mínima</label>
              <input type="number" min="0" step="1" value={minQuantity} onChange={(e) => setMinQuantity(Number(e.target.value) || 0)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Valor mínimo do pedido (R$)</label>
              <input type="number" min="0" step="0.01" value={minValue} onChange={(e) => setMinValue(Number(e.target.value) || 0)} className={inputCls} />
            </div>
          </div>

          {/* Prévia do preço */}
          {listPrice > 0 && (
            <div className="bg-background-100/70 border border-background-200/70 rounded-lg p-4">
              <p className="text-[11px] font-semibold text-foreground-600 uppercase tracking-wider mb-3">Prévia do preço</p>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <p className="text-[10px] text-foreground-400">Preço de tabela</p>
                  <p className="text-sm font-semibold text-foreground-700">{fmtBRL(listPrice)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-foreground-400">Preço negociado</p>
                  <p className="text-sm font-bold text-primary-700">{fmtBRL(unitPrice)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-foreground-400">Economia do cliente</p>
                  <p className="text-sm font-bold text-green-700">{savings > 0 ? fmtBRL(savings) : '—'}</p>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Observações</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={300} placeholder="Ex: frete CIF, grade fechada..." className={`${inputCls} resize-none`} />
          </div>

          <label className="flex items-center gap-2 text-sm text-foreground-700 cursor-pointer">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-primary-500 w-4 h-4" />
            Condição ativa
          </label>
        </div>

        <div className="px-6 py-4 border-t border-background-200/70 flex items-center justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
            {saving ? 'Salvando...' : editing ? 'Atualizar' : 'Salvar preço'}
          </button>
        </div>
      </div>
    </div>
  );
}