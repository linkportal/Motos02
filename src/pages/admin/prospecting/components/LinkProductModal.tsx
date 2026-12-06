import { useMemo, useState } from 'react';
import type { ProspectProduct } from '@/hooks/useProspecting';

interface Props {
  products: ProspectProduct[];
  currentProductId: number | null;
  itemName: string;
  onLink: (productId: number | null) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const inputCls = 'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400';

export default function LinkProductModal({ products, currentProductId, itemName, onLink, onClose }: Props) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(currentProductId || null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return products;
    return products.filter((p) =>
      p.name.toLowerCase().includes(q) ||
      String(p.id).includes(q)
    );
  }, [products, search]);

  const selected = products.find((p) => p.id === selectedId) || null;

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    const res = await onLink(selectedId);
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Erro ao vincular.');
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-background-50 rounded-xl w-full max-w-lg my-8 shadow-lg border border-background-200/70" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-semibold text-foreground-900 text-base">Vincular a Produto do Catálogo</h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-foreground-600">
            Item garimpado: <span className="font-medium text-foreground-800">{itemName}</span>
          </p>

          {error && (
            <div className="px-3 py-2.5 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {error}
            </div>
          )}

          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
              <i className="ri-search-line text-foreground-400 text-sm"></i>
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar produto do catálogo..."
              className={`${inputCls} pl-9`}
            />
          </div>

          <div className="max-h-72 overflow-y-auto border border-background-200/70 rounded-lg divide-y divide-background-100">
            <button
              onClick={() => setSelectedId(null)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-left cursor-pointer hover:bg-background-100 transition-colors ${
                selectedId === null ? 'bg-primary-100/60' : ''
              }`}
            >
              <span className="w-5 h-5 flex items-center justify-center">
                <i className={selectedId === null ? 'ri-checkbox-circle-fill text-primary-600' : 'ri-circle-line text-foreground-300'}></i>
              </span>
              <span className="text-sm text-foreground-700">Sem vínculo (apenas salvar item)</span>
            </button>

            {filtered.map((p) => {
              const active = selectedId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setSelectedId(p.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-left cursor-pointer hover:bg-background-100 transition-colors ${
                    active ? 'bg-primary-100/60' : ''
                  }`}
                >
                  <span className="w-5 h-5 flex items-center justify-center">
                    <i className={active ? 'ri-checkbox-circle-fill text-primary-600' : 'ri-circle-line text-foreground-300'}></i>
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground-800 truncate">{p.name}</p>
                    <p className="text-[10px] text-foreground-400">
                      #{p.id} · {p.price != null ? p.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—'} · estoque {p.stock}
                    </p>
                  </div>
                </button>
              );
            })}

            {filtered.length === 0 && (
              <p className="px-3 py-6 text-sm text-foreground-500 text-center">Nenhum produto encontrado.</p>
            )}
          </div>

          {selected && (
            <div className="px-3 py-2.5 rounded-lg bg-background-100 text-sm flex items-center justify-between">
              <span className="text-foreground-600 truncate">Vincular a: {selected.name}</span>
              <span className="font-semibold text-primary-700 whitespace-nowrap ml-3">
                {selected.price != null ? selected.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—'}
              </span>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-background-200/70 flex items-center justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
            {saving ? 'Salvando...' : 'Vincular Item'}
          </button>
        </div>
      </div>
    </div>
  );
}