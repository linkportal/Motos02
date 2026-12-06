import { useEffect, useState } from 'react';
import type { ProductCategory } from '@/types/product';

interface CategorySyncFilterProps {
  categories: ProductCategory[];
  selectedIds: number[];
  loading?: boolean;
  saving?: boolean;
  error?: string | null;
  onSave: (ids: number[]) => void | Promise<unknown>;
}

/**
 * Painel que mostra quais categorias podem sincronizar com o Wix e abre uma
 * janela com a lista para marcar/desmarcar. Lista vazia = todas sincronizam.
 */
export default function CategorySyncFilter({
  categories,
  selectedIds,
  loading = false,
  saving = false,
  error = null,
  onSave,
}: CategorySyncFilterProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<number[]>(selectedIds);

  useEffect(() => {
    if (open) setDraft(selectedIds);
  }, [open, selectedIds]);

  const selectedCategories = categories.filter((c) => selectedIds.includes(c.id));
  const restricted = selectedIds.length > 0;

  const toggle = (id: number) => {
    setDraft((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async () => {
    await onSave(draft);
    setOpen(false);
  };

  return (
    <div className="rounded-lg border border-background-200/70 bg-background-100/60 p-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-foreground-700 flex items-center gap-1.5">
            <span className="w-4 h-4 flex items-center justify-center">
              <i className="ri-filter-3-line text-secondary-600"></i>
            </span>
            Categorias que sincronizam
          </p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {loading ? (
              <span className="text-xs text-foreground-400">Carregando...</span>
            ) : restricted ? (
              selectedCategories.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-secondary-100 text-secondary-900 border border-secondary-200 whitespace-nowrap"
                >
                  {c.name}
                </span>
              ))
            ) : (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-accent-100 text-accent-900 border border-accent-200 whitespace-nowrap">
                Todas as categorias
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-semibold text-foreground-700 border border-background-200/70 bg-background-50 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
        >
          <span className="w-4 h-4 flex items-center justify-center">
            <i className="ri-list-check-2"></i>
          </span>
          Escolher categorias
        </button>
      </div>

      <p className="text-[11px] text-foreground-400 leading-relaxed mt-2">
        {restricted
          ? 'Só produtos dessas categorias entram na sincronização automática e no envio/importação com o Wix.'
          : 'Nenhuma categoria selecionada: todas as categorias sincronizam.'}
      </p>

      {error && <p className="text-[11px] text-red-600 mt-1">{error}</p>}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)}></div>
          <div className="relative w-full max-w-md bg-background-50 rounded-xl border border-background-200/70 overflow-hidden">
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-background-200/70">
              <div>
                <h3 className="font-heading font-semibold text-foreground-900 text-sm">
                  Categorias que sincronizam
                </h3>
                <p className="text-[11px] text-foreground-400 mt-0.5">
                  Marque as categorias que podem ir para o Wix.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-background-100 transition-colors cursor-pointer text-foreground-500 flex-shrink-0"
              >
                <i className="ri-close-line"></i>
              </button>
            </div>

            <div className="px-5 py-3 flex items-center justify-between gap-3 border-b border-background-200/70">
              <span className="text-[11px] text-foreground-500">
                {draft.length} selecionada(s)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDraft(categories.map((c) => c.id))}
                  className="text-[11px] font-medium text-primary-600 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Marcar todas
                </button>
                <span className="text-foreground-300">|</span>
                <button
                  type="button"
                  onClick={() => setDraft([])}
                  className="text-[11px] font-medium text-foreground-500 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Limpar
                </button>
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto px-3 py-2">
              {categories.length === 0 ? (
                <p className="text-xs text-foreground-400 text-center py-6">
                  Nenhuma categoria cadastrada ainda.
                </p>
              ) : (
                categories.map((c) => {
                  const checked = draft.includes(c.id);
                  return (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => toggle(c.id)}
                      className="w-full flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-background-100 transition-colors cursor-pointer text-left"
                    >
                      <span
                        className={`w-5 h-5 flex items-center justify-center flex-shrink-0 ${
                          checked ? 'text-primary-500' : 'text-foreground-300'
                        }`}
                      >
                        <i className={checked ? 'ri-checkbox-fill' : 'ri-checkbox-blank-line'}></i>
                      </span>
                      <span className="text-sm text-foreground-800 truncate">{c.name}</span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-background-200/70 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-2 text-sm font-medium text-foreground-600 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                {saving ? (
                  <>
                    <span className="w-4 h-4 flex items-center justify-center animate-spin">
                      <i className="ri-loader-4-line"></i>
                    </span>
                    Salvando...
                  </>
                ) : (
                  <>
                    <span className="w-4 h-4 flex items-center justify-center">
                      <i className="ri-check-line"></i>
                    </span>
                    Salvar
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}