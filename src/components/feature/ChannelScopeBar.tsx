import type { ChannelScopeData } from '@/hooks/useChannelScope';

/**
 * Faixa que avisa que o módulo está filtrado por um canal.
 * Aparece só quando a página foi aberta com `?channel_id=` na URL.
 */
interface ChannelScopeBarProps {
  scope: ChannelScopeData;
  /** Quais contadores mostrar (ex.: ['products'] na tela de Produtos). */
  keys?: string[];
}

const LABEL: Record<string, string> = {
  products: 'produtos',
  categories: 'categorias',
  contacts: 'contatos',
  orders: 'pedidos',
  inbox: 'conversas',
};

export default function ChannelScopeBar({ scope, keys }: ChannelScopeBarProps) {
  if (!scope.channelId) return null;

  const shown = (keys && keys.length ? keys : ['products', 'categories', 'contacts', 'orders', 'inbox']).filter(
    (k) => typeof scope.counts[k] === 'number'
  );

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg border border-primary-200 bg-primary-50/70">
      <span className="w-6 h-6 rounded-md bg-primary-500 text-background-50 flex items-center justify-center flex-shrink-0">
        <i className="ri-filter-3-line text-xs"></i>
      </span>
      <p className="text-xs text-foreground-700 leading-relaxed">
        Mostrando só o que é do canal{' '}
        <strong className="font-semibold text-foreground-900">{scope.channelName || `#${scope.channelId}`}</strong>
      </p>
      {shown.length > 0 && (
        <span className="inline-flex items-center gap-1.5 flex-wrap">
          {shown.map((k) => (
            <span
              key={k}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-background-50 border border-primary-200 text-[10px] font-semibold text-foreground-600 whitespace-nowrap"
            >
              {scope.counts[k]} {LABEL[k] || k}
            </span>
          ))}
        </span>
      )}
      {scope.loading && (
        <span className="w-3.5 h-3.5 flex items-center justify-center text-primary-500 animate-spin">
          <i className="ri-loader-4-line"></i>
        </span>
      )}
      {scope.error && (
        <span className="text-[11px] text-red-600 leading-relaxed">{scope.error}</span>
      )}
      <button
        type="button"
        onClick={scope.clear}
        className="ml-auto inline-flex items-center gap-1 px-2 h-7 rounded-md border border-primary-200 bg-background-50 text-[11px] font-semibold text-foreground-600 hover:text-primary-600 hover:border-primary-300 transition-colors cursor-pointer whitespace-nowrap"
      >
        <span className="w-3 h-3 flex items-center justify-center"><i className="ri-close-line"></i></span>
        Ver todos os canais
      </button>
    </div>
  );
}