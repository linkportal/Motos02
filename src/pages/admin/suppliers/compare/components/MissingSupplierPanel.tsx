import { useState } from 'react';
import type { MissingSupplierProduct } from '@/hooks/useMissingSupplierProducts';

interface MissingSupplierPanelProps {
  products: MissingSupplierProduct[];
  loading: boolean;
  error: string | null;
  onLink: (productId: number) => void;
  onReload: () => void;
}

const STATUS_LABELS: Record<string, string> = {
  active: 'Ativo',
  inactive: 'Inativo',
  draft: 'Rascunho',
};

const MODEL_LABELS: Record<string, string> = {
  dropshipping: 'Dropshipping',
  own_stock: 'Estoque Próprio',
};

export default function MissingSupplierPanel({
  products,
  loading,
  error,
  onLink,
  onReload,
}: MissingSupplierPanelProps) {
  const [open, setOpen] = useState(true);
  const count = products.length;

  return (
    <div className="mb-6 bg-accent-50 border border-accent-200/70 rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer hover:bg-accent-100/60 transition-colors"
      >
        <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-accent-100 text-accent-600 flex-shrink-0">
          <i className="ri-alert-line text-base"></i>
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-2">
            <span className="font-heading font-semibold text-sm text-foreground-900">
              Produtos sem fornecedor ativo
            </span>
            <span
              className={`inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-[10px] font-bold ${
                count > 0 ? 'bg-accent-500 text-background-50' : 'bg-primary-100 text-primary-700'
              }`}
            >
              {count}
            </span>
          </span>
          <span className="block text-xs text-foreground-500 mt-0.5">
            Estes produtos não conseguem completar o fulfillment enquanto não tiverem um fornecedor ativo.
          </span>
        </span>
        <span className="w-5 h-5 flex items-center justify-center flex-shrink-0 text-foreground-400">
          <i className={`ri-arrow-down-s-line transition-transform ${open ? 'rotate-180' : ''}`}></i>
        </span>
      </button>

      {open && (
        <div className="border-t border-accent-200/70 px-4 py-3">
          {loading ? (
            <p className="text-xs text-foreground-500 flex items-center gap-2 py-1">
              <span className="w-3.5 h-3.5 flex items-center justify-center">
                <i className="ri-loader-4-line animate-spin"></i>
              </span>
              Verificando...
            </p>
          ) : error ? (
            <div className="flex items-center gap-2 text-xs text-accent-700">
              <span className="w-3.5 h-3.5 flex items-center justify-center">
                <i className="ri-error-warning-line"></i>
              </span>
              {error}
              <button
                type="button"
                onClick={onReload}
                className="ml-auto px-3 py-1 bg-accent-500 text-background-50 text-[11px] font-semibold rounded-md cursor-pointer whitespace-nowrap"
              >
                Tentar novamente
              </button>
            </div>
          ) : count === 0 ? (
            <p className="text-xs text-primary-700 flex items-center gap-2 py-1">
              <span className="w-3.5 h-3.5 flex items-center justify-center">
                <i className="ri-checkbox-circle-line"></i>
              </span>
              Tudo certo — todos os produtos têm um fornecedor ativo vinculado.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-3 bg-background-50 border border-background-200/60 rounded-md px-3 py-2"
                >
                  <span className="w-7 h-7 flex items-center justify-center rounded-md bg-accent-100 text-accent-600 flex-shrink-0">
                    <i className="ri-box-3-line text-xs"></i>
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground-800 truncate">{p.name}</p>
                    <p className="text-[10px] text-foreground-400 flex items-center gap-1.5 flex-wrap">
                      <span className="whitespace-nowrap">#{p.id}</span>
                      <span className="w-1 h-1 rounded-full bg-foreground-300"></span>
                      <span className="whitespace-nowrap">{STATUS_LABELS[p.status] || p.status}</span>
                      {p.operation_model && (
                        <>
                          <span className="w-1 h-1 rounded-full bg-foreground-300"></span>
                          <span className="whitespace-nowrap">{MODEL_LABELS[p.operation_model] || p.operation_model}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLink(p.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold bg-primary-500 text-background-50 rounded-md hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer flex-shrink-0"
                  >
                    <span className="w-3 h-3 flex items-center justify-center">
                      <i className="ri-link"></i>
                    </span>
                    Vincular fornecedor
                  </button>
                </div>
              ))}
            </div>
          )}

          {!loading && !error && count > 0 && (
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-accent-200/70">
              <p className="text-[10px] text-accent-600">
                Vincule um fornecedor ativo (com custo e markup) para o fulfillment funcionar.
              </p>
              <button
                type="button"
                onClick={onReload}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground-500 hover:text-foreground-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="w-3 h-3 flex items-center justify-center">
                  <i className="ri-refresh-line"></i>
                </span>
                Atualizar
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}