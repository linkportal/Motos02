export interface SyncFailureItem {
  product_id?: number;
  name: string;
  reason: string;
  kind?: 'validation' | 'channel' | string;
}

interface SyncFailuresPanelProps {
  failures: SyncFailureItem[];
  title?: string;
  subtitle?: string;
  max?: number;
  onDismiss?: () => void;
  onOpenProduct?: (productId: number) => void;
}

const kindMeta = (kind?: string) => {
  if (kind === 'validation') {
    return { icon: 'ri-file-warning-line', cls: 'bg-amber-100 text-amber-700', label: 'Cadastro' };
  }
  return { icon: 'ri-cloud-off-line', cls: 'bg-red-100 text-red-700', label: 'Canal' };
};

/**
 * Lista os produtos que não foram enviados para o canal, um por linha, com o
 * motivo devolvido pelo canal. É o antídoto do "enviou e não apareceu nada".
 */
export default function SyncFailuresPanel({
  failures,
  title = 'Produtos que não foram enviados',
  subtitle,
  max = 10,
  onDismiss,
  onOpenProduct,
}: SyncFailuresPanelProps) {
  if (!failures || failures.length === 0) return null;
  const shown = failures.slice(0, max);
  const rest = failures.length - shown.length;

  return (
    <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
      <div className="flex items-start gap-2 px-4 py-3 border-b border-background-200/70 bg-accent-50/60">
        <span className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5 text-accent-600">
          <i className="ri-error-warning-line"></i>
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground-900">
            {title}
            <span className="ml-1.5 inline-flex px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-accent-100 text-accent-700 align-middle">
              {failures.length}
            </span>
          </p>
          {subtitle && <p className="text-[11px] text-foreground-500 mt-0.5">{subtitle}</p>}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="w-6 h-6 flex items-center justify-center rounded-md text-foreground-400 hover:bg-background-200/70 hover:text-foreground-700 transition-colors cursor-pointer flex-shrink-0"
            aria-label="Fechar lista de falhas"
          >
            <i className="ri-close-line"></i>
          </button>
        )}
      </div>

      <ul className="divide-y divide-background-100">
        {shown.map((f, i) => {
          const meta = kindMeta(f.kind);
          return (
            <li key={`${f.product_id ?? 'x'}-${i}`} className="flex items-start gap-2.5 px-4 py-2.5">
              <span className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${meta.cls}`}>
                <i className={`${meta.icon} text-sm`}></i>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-foreground-900 truncate" title={f.name}>
                  {f.name}
                </p>
                <p className="text-[11px] text-foreground-500 leading-snug break-words">{f.reason}</p>
              </div>
              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-background-100 text-foreground-500 whitespace-nowrap mt-0.5">
                {meta.label}
              </span>
              {onOpenProduct && f.product_id ? (
                <button
                  type="button"
                  onClick={() => onOpenProduct(f.product_id as number)}
                  className="w-6 h-6 flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer flex-shrink-0"
                  title="Abrir este produto"
                >
                  <i className="ri-arrow-right-up-line text-sm"></i>
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>

      {rest > 0 && (
        <p className="px-4 py-2 text-[11px] text-foreground-400 border-t border-background-100">
          +{rest} outro(s) produto(s) com o mesmo tipo de problema
        </p>
      )}
    </div>
  );
}