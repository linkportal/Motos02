import { useMemo, useState } from 'react';
import type { Competitor, CompetitorLink, PricePoint, ProductOption } from '@/hooks/useCompetitors';
import PriceHistoryChart from './PriceHistoryChart';

interface CompetitorLinkModalProps {
  editing: CompetitorLink | null;
  competitors: Competitor[];
  products: ProductOption[];
  history: PricePoint[];
  saving: boolean;
  onClose: () => void;
  onSave: (data: Record<string, unknown>) => void;
}

const inputCls = 'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900';

function fmtBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function CompetitorLinkModal({
  editing,
  competitors,
  products,
  history,
  saving,
  onClose,
  onSave,
}: CompetitorLinkModalProps) {
  const [competitorId, setCompetitorId] = useState<number>(editing?.competitor_id || 0);
  const [productId, setProductId] = useState<number>(editing?.product_id || 0);
  const [adName, setAdName] = useState(editing?.competitor_product_name || '');
  const [sku, setSku] = useState(editing?.competitor_sku || '');
  const [url, setUrl] = useState(editing?.competitor_url || '');
  const [price, setPrice] = useState<number>(editing?.competitor_price || 0);
  const [currency, setCurrency] = useState(editing?.currency || 'BRL');
  const [rank, setRank] = useState<number>(editing?.ranking_position || 0);
  const [stockNote, setStockNote] = useState(editing?.stock_note || '');
  const [notes, setNotes] = useState(editing?.notes || '');
  const [err, setErr] = useState<string | null>(null);

  const myPrice = useMemo(() => {
    const p = products.find((x) => x.id === productId);
    return p ? p.price : 0;
  }, [products, productId]);

  const linkHistory = useMemo(
    () => (editing ? history.filter((h) => h.competitor_product_id === editing.id) : []),
    [editing, history]
  );

  const diff = myPrice > 0 && price > 0 ? myPrice - price : 0;
  const diffPct = price > 0 && myPrice > 0 ? ((myPrice - price) / price) * 100 : 0;

  const handleSave = () => {
    if (!competitorId) {
      setErr('Selecione o concorrente.');
      return;
    }
    if (price <= 0) {
      setErr('Informe o preço praticado pelo concorrente.');
      return;
    }
    setErr(null);
    const prod = products.find((p) => p.id === productId);
    onSave({
      id: editing?.id,
      competitor_id: competitorId,
      product_id: productId || null,
      product_name: prod?.name || null,
      competitor_product_name: adName.trim(),
      competitor_sku: sku.trim(),
      competitor_url: url.trim(),
      competitor_price: price,
      currency,
      ranking_position: rank || null,
      stock_note: stockNote.trim(),
      notes: notes.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-background-50 rounded-xl w-full max-w-2xl my-8 shadow-lg border border-background-200/70" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-semibold text-foreground-900 text-base flex items-center gap-2">
            <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-accent-100 text-accent-600">
              <i className="ri-scales-3-line text-sm"></i>
            </span>
            {editing ? 'Editar comparação' : 'Nova comparação de preço'}
          </h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {err && (
            <div className="px-3 py-2.5 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {err}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Concorrente *</label>
              <select value={competitorId || ''} onChange={(e) => setCompetitorId(Number(e.target.value) || 0)} className={`${inputCls} cursor-pointer`}>
                <option value="">Selecionar concorrente...</option>
                {competitors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Meu produto</label>
              <select value={productId || ''} onChange={(e) => setProductId(Number(e.target.value) || 0)} className={`${inputCls} cursor-pointer`}>
                <option value="">Selecionar produto...</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}{p.status !== 'active' ? ` (${p.status})` : ''}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Nome do anúncio no concorrente</label>
            <input type="text" value={adName} onChange={(e) => setAdName(e.target.value)} placeholder="Como esse produto aparece na loja dele" className={inputCls} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Preço do concorrente *</label>
              <input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(Number(e.target.value) || 0)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Moeda</label>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={`${inputCls} cursor-pointer`}>
                <option value="BRL">BRL</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Posição no ranking</label>
              <input type="number" min="0" value={rank} onChange={(e) => setRank(Number(e.target.value) || 0)} placeholder="Ex: 3" className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">SKU / referência</label>
              <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Ex: EB-3000S8" className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">URL do anúncio dele</label>
              <input type="text" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." className={inputCls} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Estoque / disponibilidade</label>
            <input type="text" value={stockNote} onChange={(e) => setStockNote(e.target.value)} placeholder="Ex: Em estoque / Últimas unidades / Sob encomenda" className={inputCls} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Observações</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={300} placeholder="Notas da comparação..." className={`${inputCls} resize-none`} />
          </div>

          {myPrice > 0 && price > 0 && (
            <div className="px-3 py-3 rounded-lg bg-primary-100/70 border border-primary-200/70 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-foreground-600">Meu preço</span>
                <span className="text-sm font-medium text-foreground-800 whitespace-nowrap">{fmtBRL(myPrice)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-foreground-600">Preço do concorrente</span>
                <span className="text-sm font-medium text-foreground-800 whitespace-nowrap">{fmtBRL(price)}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-primary-200/70">
                <span className="font-semibold text-foreground-800">Diferença</span>
                <span className={`font-bold text-base whitespace-nowrap ${diff > 0 ? 'text-red-600' : diff < 0 ? 'text-green-700' : 'text-foreground-600'}`}>
                  {diff > 0 ? '+' : ''}{fmtBRL(diff)} ({diffPct > 0 ? '+' : ''}{diffPct.toFixed(1)}%)
                </span>
              </div>
              <p className="text-[10px] text-foreground-400">
                {diff > 0 ? 'Você está mais caro que o concorrente.' : diff < 0 ? 'Você está mais barato que o concorrente.' : 'Preços iguais.'}
              </p>
            </div>
          )}

          {editing && (
            <div>
              <PriceHistoryChart points={linkHistory} />
              <p className="text-[10px] text-foreground-400 mt-2">
                Cada vez que você salvar/atualizar o preço deste item, um novo ponto entra no histórico automaticamente.
              </p>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-background-200/70 flex items-center justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
            {saving ? 'Salvando...' : editing ? 'Atualizar' : 'Criar comparação'}
          </button>
        </div>
      </div>
    </div>
  );
}