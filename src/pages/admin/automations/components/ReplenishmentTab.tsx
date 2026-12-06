import { useState } from 'react';
import type { AutomationConfig, ReplenishmentProduct } from '@/hooks/useAutomation';

function fmtMoney(v: number, currency?: string): string {
  const n = Number(v || 0);
  const code = (currency || 'BRL') === 'BRL' ? 'BRL' : currency === 'USD' ? 'USD' : currency === 'CNY' ? 'CNY' : 'EUR';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: code, maximumFractionDigits: 2 });
}

function fmtImg(p: ReplenishmentProduct): string | null {
  const m = Array.isArray(p.media) && p.media.length ? p.media[0] : null;
  return m?.url ? String(m.url) : null;
}

interface Props {
  config: AutomationConfig | null;
  products: ReplenishmentProduct[];
  needsOrder: ReplenishmentProduct[];
  saving: boolean;
  onToggleEnabled: (v: boolean) => void;
  onDefaultMin: (v: number) => void;
  onAutoCreate: (v: boolean) => void;
  onSetMinStock: (id: number, min: number | null) => Promise<void>;
  onGenerate: () => Promise<void>;
  generating: boolean;
}

export default function ReplenishmentTab({
  config, products, needsOrder, saving, onToggleEnabled, onDefaultMin, onAutoCreate, onSetMinStock, onGenerate, generating,
}: Props) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftMin, setDraftMin] = useState('');

  const totalOrderValue = needsOrder.reduce((s, p) => {
    const cost = p.supplier?.cost_price != null ? Number(p.supplier.cost_price) : p.price;
    return s + cost * p.suggested_quantity;
  }, 0);

  const groupedSuppliers = new Map<string, ReplenishmentProduct[]>();
  for (const p of needsOrder) {
    const sname = p.supplier?.supplier?.name ? String(p.supplier.supplier.name) : 'Sem fornecedor';
    if (!groupedSuppliers.has(sname)) groupedSuppliers.set(sname, []);
    groupedSuppliers.get(sname)!.push(p);
  }

  const confirmMin = async (p: ReplenishmentProduct) => {
    if (editingId !== p.id) {
      setEditingId(p.id);
      setDraftMin(p.min_stock_set != null ? String(p.min_stock_set) : String(p.effective_min_stock));
      return;
    }
    const val = draftMin.trim() === '' ? null : Math.max(0, Math.floor(Number(draftMin)));
    await onSetMinStock(p.id, val);
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      {/* Config */}
      <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="max-w-md">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-7 h-7 rounded-lg bg-accent-100 flex items-center justify-center text-accent-700">
                <i className="ri-refresh-line text-sm"></i>
              </span>
              <h3 className="font-heading font-semibold text-foreground-900">Reposição automática de estoque</h3>
            </div>
            <p className="text-xs text-foreground-500 leading-relaxed">
              Quando o estoque de um calçado cair abaixo do mínimo, o sistema calcula a reposição e monta
              automaticamente a Ordem de Compra pro fornecedor vinculado. Você só revisa e aprova.
            </p>
          </div>
          <button
            onClick={() => onToggleEnabled(!config?.replenishment_enabled)}
            disabled={saving}
            className={`relative w-12 h-6 rounded-full transition-colors cursor-pointer whitespace-nowrap ${config?.replenishment_enabled ? 'bg-primary-500' : 'bg-background-200'}`}
          >
            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-background-50 shadow transition-transform ${config?.replenishment_enabled ? 'translate-x-6' : 'translate-x-0.5'}`} />
          </button>
        </div>

        {config?.replenishment_enabled && (
          <div className="mt-4 pt-4 border-t border-background-200/70 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-foreground-700 mb-1.5">Estoque mínimo padrão (novos produtos)</label>
              <input
                type="number"
                min={0}
                value={config.default_min_stock ?? 3}
                onChange={(e) => onDefaultMin(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900"
              />
              <p className="text-[10px] text-foreground-400 mt-1">Aplicado aos produtos sem um mínimo próprio definido.</p>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-background-100 p-3">
              <div>
                <p className="text-sm font-medium text-foreground-800">Criar OC automaticamente</p>
                <p className="text-[10px] text-foreground-500">Gera a ordem de compra pronta para aprovação.</p>
              </div>
              <button
                onClick={() => onAutoCreate(!config.auto_create_orders)}
                className={`relative w-12 h-6 rounded-full transition-colors cursor-pointer whitespace-nowrap flex-shrink-0 ${config.auto_create_orders ? 'bg-primary-500' : 'bg-background-200'}`}
              >
                <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-background-50 shadow transition-transform ${config.auto_create_orders ? 'translate-x-6' : 'translate-x-0.5'}`} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">Produtos abaixo do mínimo</p>
          <p className="font-heading font-bold text-2xl text-accent-600">{needsOrder.length}</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">Fornecedores envolvidos</p>
          <p className="font-heading font-bold text-2xl text-foreground-900">{groupedSuppliers.size}</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">Valor estimado da reposição</p>
          <p className="font-heading font-bold text-2xl text-foreground-900 whitespace-nowrap">{fmtMoney(totalOrderValue)}</p>
        </div>
      </div>

      {/* Generate button */}
      {needsOrder.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-primary-200 bg-primary-50 p-4">
          <div>
            <p className="text-sm font-semibold text-primary-900">Estoque precisa de reposição</p>
            <p className="text-xs text-primary-700 mt-0.5">
              {needsOrder.length} produtos · {groupedSuppliers.size} fornecedores. Gere as Ordens de Compra sugeridas em um clique.
            </p>
          </div>
          <button
            onClick={onGenerate}
            disabled={generating}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center">
              <i className={generating ? 'ri-loader-4-line animate-spin' : 'ri-shopping-basket-line'}></i>
            </span>
            {generating ? 'Gerando OCs...' : `Gerar ${groupedSuppliers.size} OCs de reposição`}
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-background-200/70 flex items-center justify-between">
          <h3 className="font-heading font-semibold text-foreground-900 text-sm">Produtos no catálogo</h3>
          <span className="text-xs text-foreground-400">{products.length} ativos</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-background-100 text-left text-[10px] uppercase tracking-wide text-foreground-400">
                <th className="px-5 py-3 font-semibold">Produto</th>
                <th className="px-3 py-3 font-semibold">Estoque</th>
                <th className="px-3 py-3 font-semibold">Estoque mínimo</th>
                <th className="px-3 py-3 font-semibold">Sugestão</th>
                <th className="px-3 py-3 font-semibold">Fornecedor</th>
                <th className="px-5 py-3 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background-100">
              {products.map((p) => {
                const img = fmtImg(p);
                const supplierName = p.supplier?.supplier?.name ? String(p.supplier.supplier.name) : '—';
                return (
                  <tr key={p.id} className="hover:bg-background-100/50">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg overflow-hidden flex-shrink-0 bg-background-100">
                          {img ? (
                            <img src={img} alt={p.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center"><i className="ri-image-line text-foreground-300"></i></div>
                          )}
                        </div>
                        <span className="text-foreground-800 font-medium">{p.name}</span>
                      </div>
                    </td>
                    <td className={`px-3 py-3 font-semibold whitespace-nowrap ${p.needs_order ? 'text-accent-600' : 'text-foreground-700'}`}>
                      {p.stock}
                    </td>
                    <td className="px-3 py-3">
                      {editingId === p.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={draftMin}
                            onChange={(e) => setDraftMin(e.target.value)}
                            className="w-20 px-2 py-1 text-sm bg-background-50 border border-primary-300 rounded-md focus:outline-none text-foreground-900"
                            autoFocus
                          />
                          <button onClick={() => confirmMin(p)} className="w-6 h-6 flex items-center justify-center text-primary-600 hover:bg-primary-50 rounded cursor-pointer"><i className="ri-check-line"></i></button>
                          <button onClick={() => setEditingId(null)} className="w-6 h-6 flex items-center justify-center text-foreground-400 hover:bg-background-100 rounded cursor-pointer"><i className="ri-close-line"></i></button>
                        </div>
                      ) : (
                        <button
                          onClick={() => confirmMin(p)}
                          title="Clique para alterar"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-foreground-700 hover:bg-background-100 cursor-pointer whitespace-nowrap"
                        >
                          {p.min_stock_set != null ? p.min_stock_set : `${p.effective_min_stock} (padrão)`}
                          <span className="w-3.5 h-3.5 flex items-center justify-center text-foreground-400"><i className="ri-pencil-line text-[10px]"></i></span>
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {p.needs_order ? (
                        <span className="text-sm font-semibold text-accent-600">{p.suggested_quantity} un</span>
                      ) : (
                        <span className="text-sm text-foreground-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-foreground-600 whitespace-nowrap">{supplierName}</td>
                    <td className="px-5 py-3 text-right">
                      {p.needs_order ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-accent-100 text-accent-700 whitespace-nowrap">
                          <span className="w-3 h-3 flex items-center justify-center"><i className="ri-alarm-line"></i></span>
                          Repor
                        </span>
                      ) : (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700 whitespace-nowrap">OK</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {products.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-foreground-400">
                    Nenhum produto ativo no catálogo desta loja.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}