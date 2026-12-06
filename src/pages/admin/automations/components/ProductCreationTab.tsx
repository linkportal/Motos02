import { useState } from 'react';
import type { CategoryOption, UnlinkedListing } from '@/hooks/useAutomation';

function fmtMoney(v: number, currency?: string): string {
  const n = Number(v || 0);
  const code = (currency || 'BRL') === 'BRL' ? 'BRL' : currency === 'USD' ? 'USD' : currency === 'CNY' ? 'CNY' : 'EUR';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: code, maximumFractionDigits: 2 });
}

interface Props {
  unlinked: UnlinkedListing[];
  categories: CategoryOption[];
  onCreate: (listingId: number, categoryId: number | null, markup: number) => Promise<{ product_id: number | null; product_name: string }>;
  onCreateMany: (listings: UnlinkedListing[], categoryId: number | null, markup: number) => Promise<{ product_id: number | null; product_name: string }>;
  onRefresh: () => void;
}

export default function ProductCreationTab({ unlinked, categories, onCreate, onCreateMany, onRefresh }: Props) {
  const [creating, setCreating] = useState<number | null>(null);
  const [creatingMany, setCreatingMany] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkMarkup, setBulkMarkup] = useState('40');
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const runOne = async (listing: UnlinkedListing) => {
    setCreating(listing.id);
    setMessage(null);
    try {
      const cat = categories.length === 1 ? categories[0].id : null;
      const res = await onCreate(listing.id, cat, 40);
      setMessage({ type: 'success', text: `Produto "${res.product_name}" criado no catálogo (rascunho)!` });
      onRefresh();
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao criar produto.' });
    } finally {
      setCreating(null);
    }
  };

  const runMany = async () => {
    const targets = unlinked.filter((l) => selected.has(l.id));
    if (targets.length === 0) return;
    setCreatingMany(true);
    setMessage(null);
    try {
      const cat = bulkCategory ? Number(bulkCategory) : null;
      const markup = Math.max(0, Number(bulkMarkup) || 0);
      let created = 0;
      let first = '';
      for (const l of targets) {
        const res = await onCreate(l.id, cat, markup);
        created++;
        if (!first) first = res.product_name;
      }
      setMessage({ type: 'success', text: `${created} produto(s) criado(s) no catálogo (rascunho)! Ex: "${first}".` });
      setSelected(new Set());
      onRefresh();
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao criar produtos.' });
    } finally {
      setCreatingMany(false);
    }
  };

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = unlinked.length > 0 && selected.size === unlinked.length;

  return (
    <div className="space-y-6">
      <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-lg bg-primary-100 flex items-center justify-center text-primary-700 flex-shrink-0">
            <i className="ri-magic-line text-lg"></i>
          </span>
          <div>
            <h3 className="font-heading font-semibold text-foreground-900">Cadastro em 1 clique a partir do item garimpado</h3>
            <p className="text-xs text-foreground-500 leading-relaxed mt-0.5 max-w-2xl">
              Quando você encontra um calçado num fornecedor (Garimpo de Fornecedores), este botão cria o produto no
              catálogo com nome, preço de custo, markup de venda e o vínculo do fornecedor (SKU, URL, mínimo e prazo).
              Ele entra como <strong>rascunho</strong> para você finalizar preço, imagem e descrição antes de ativar.
            </p>
          </div>
        </div>

        {/* Bulk actions */}
        {unlinked.length > 0 && (
          <div className="mt-4 pt-4 border-t border-background-200/70 flex flex-col lg:flex-row lg:items-end gap-3">
            <div className="w-full lg:w-52">
              <label className="block text-xs font-medium text-foreground-700 mb-1.5">Categoria (em massa)</label>
              <select
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
              >
                <option value="">Sem categoria</option>
                {categories.map((c) => (
                  <option key={c.id} value={String(c.id)}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="w-full lg:w-40">
              <label className="block text-xs font-medium text-foreground-700 mb-1.5">Markup de venda (%)</label>
              <input
                type="number"
                min={0}
                value={bulkMarkup}
                onChange={(e) => setBulkMarkup(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900"
              />
            </div>
            <button
              onClick={runMany}
              disabled={creatingMany || selected.size === 0}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center">
                <i className={creatingMany ? 'ri-loader-4-line animate-spin' : 'ri-stack-line'}></i>
              </span>
              {creatingMany ? 'Criando...' : `Criar ${selected.size} produto(s) selecionado(s)`}
            </button>
          </div>
        )}
      </div>

      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          <span className="w-4 h-4 flex items-center justify-center"><i className={message.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i></span>
          {message.text}
          <button onClick={() => setMessage(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer"><i className="ri-close-line"></i></button>
        </div>
      )}

      <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-background-200/70 flex items-center justify-between">
          <h3 className="font-heading font-semibold text-foreground-900 text-sm">Itens garimpados sem produto vinculado</h3>
          <label className="flex items-center gap-2 text-xs text-foreground-600 cursor-pointer">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() => setSelected(allSelected ? new Set() : new Set(unlinked.map((l) => l.id)))}
              className="w-4 h-4 accent-primary-500 cursor-pointer"
            />
            Selecionar todos
          </label>
        </div>

        {unlinked.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
              <i className="ri-check-double-line text-3xl text-green-500"></i>
            </span>
            <p className="text-sm font-medium text-foreground-700 mb-1">Nada pendente</p>
            <p className="text-xs text-foreground-400">Todos os itens garimpados já estão vinculados a produtos. Use o Garimpo de Fornecedores para registrar novos achados.</p>
          </div>
        ) : (
          <div className="divide-y divide-background-100">
            {unlinked.map((l) => {
              const supplierName = l.supplier?.name ? String(l.supplier.name) : '—';
              const isSelected = selected.has(l.id);
              return (
                <div key={l.id} className="flex items-center gap-3 px-5 py-3 hover:bg-background-100/50">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggle(l.id)}
                    className="w-4 h-4 accent-primary-500 cursor-pointer flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground-800 font-medium truncate">{l.product_name}</p>
                    <p className="text-[10px] text-foreground-400 truncate">
                      {supplierName} · {l.platform}{l.sku ? ` · SKU ${l.sku}` : ''}{l.lead_time_days ? ` · prazo ${l.lead_time_days}d` : ''}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold text-foreground-800 whitespace-nowrap">{fmtMoney(l.price, l.currency)}</p>
                    <p className="text-[10px] text-foreground-400">custo</p>
                  </div>
                  <button
                    onClick={() => runOne(l)}
                    disabled={creating === l.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-primary-700 border border-primary-200 rounded-lg hover:bg-primary-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="w-3.5 h-3.5 flex items-center justify-center">
                      <i className={creating === l.id ? 'ri-loader-4-line animate-spin' : 'ri-magic-line'}></i>
                    </span>
                    {creating === l.id ? 'Criando...' : 'Criar produto'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}