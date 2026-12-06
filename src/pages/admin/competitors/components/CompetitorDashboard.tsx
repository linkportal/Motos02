import type { Competitor, CompetitorLink } from '@/hooks/useCompetitors';

interface CompetitorDashboardProps {
  competitors: Competitor[];
  links: CompetitorLink[];
  loading: boolean;
  onOpenLink: (link: CompetitorLink) => void;
}

function fmtBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtRel(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return 'hoje';
  if (days === 1) return 'ontem';
  if (days < 30) return `há ${days} dias`;
  return d.toLocaleDateString('pt-BR');
}

interface KpiCardProps {
  label: string;
  value: string;
  hint: string;
  icon: string;
  tone: 'primary' | 'accent' | 'secondary' | 'muted';
}

function KpiCard({ label, value, hint, icon, tone }: KpiCardProps) {
  const tones: Record<string, string> = {
    primary: 'bg-primary-100 text-primary-700',
    accent: 'bg-accent-100 text-accent-600',
    secondary: 'bg-secondary-100 text-secondary-700',
    muted: 'bg-background-200 text-foreground-500',
  };
  return (
    <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
      <div className="flex items-center gap-3">
        <span className={`w-10 h-10 flex items-center justify-center rounded-lg ${tones[tone]}`}>
          <i className={`${icon} text-base`}></i>
        </span>
        <div className="min-w-0">
          <p className="text-[11px] text-foreground-500 whitespace-nowrap">{label}</p>
          <p className="font-heading font-bold text-xl text-foreground-900 leading-tight whitespace-nowrap">{value}</p>
        </div>
      </div>
      <p className="text-[10px] text-foreground-400 mt-2">{hint}</p>
    </div>
  );
}

export default function CompetitorDashboard({ competitors, links, loading, onOpenLink }: CompetitorDashboardProps) {
  const activeCompetitors = competitors.filter((c) => c.active).length;

  const valid = links.filter((l) => (l.my_price ?? 0) > 0 && l.competitor_price > 0);
  const losing = valid
    .filter((l) => (l.my_price as number) > l.competitor_price)
    .sort((a, b) => ((b.my_price as number) - b.competitor_price) - ((a.my_price as number) - a.competitor_price));
  const winning = valid.filter((l) => (l.my_price as number) < l.competitor_price);

  const lastCheck = links
    .map((l) => l.last_checked_at)
    .filter((v): v is string => Boolean(v))
    .sort()
    .pop() || null;

  if (loading) {
    return (
      <div className="py-16 text-center">
        <span className="w-9 h-9 flex items-center justify-center mx-auto mb-2">
          <i className="ri-loader-4-line text-xl text-foreground-400 animate-spin"></i>
        </span>
        <p className="text-sm text-foreground-500">Carregando inteligência de mercado...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Concorrentes seguidos" value={String(activeCompetitors)} hint={`${competitors.length} cadastrados no total`} icon="ri-store-2-line" tone="primary" />
        <KpiCard label="Produtos monitorados" value={String(links.length)} hint="Comparações de preço ativas" icon="ri-scales-3-line" tone="secondary" />
        <KpiCard label="Você está mais caro" value={String(losing.length)} hint="Oportunidades de ajuste de preço" icon="ri-arrow-up-line" tone="accent" />
        <KpiCard label="Última coleta" value={fmtRel(lastCheck)} hint={`${winning.length} itens em que você está mais barato`} icon="ri-history-line" tone="muted" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Onde você está mais caro */}
        <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-background-200/70 bg-accent-50">
            <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-accent-100 text-accent-600">
              <i className="ri-alert-line text-sm"></i>
            </span>
            <div>
              <p className="font-heading font-semibold text-sm text-foreground-900">Atenção: concorrente mais barato</p>
              <p className="text-[11px] text-foreground-500">{losing.length} produto(s) em que você está acima do mercado</p>
            </div>
          </div>
          <div className="divide-y divide-background-100 max-h-80 overflow-y-auto">
            {losing.length === 0 ? (
              <p className="text-xs text-foreground-400 px-4 py-6 text-center">Nenhum ponto de atenção — bom trabalho!</p>
            ) : (
              losing.slice(0, 8).map((l) => {
                const diff = (l.my_price as number) - l.competitor_price;
                const pct = l.competitor_price > 0 ? (diff / l.competitor_price) * 100 : 0;
                return (
                  <button
                    key={l.id}
                    onClick={() => onOpenLink(l)}
                    className="w-full text-left px-4 py-3 hover:bg-background-100/60 transition-colors cursor-pointer flex items-center gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-foreground-800 truncate">{l.product_name || l.competitor_product_name || `#${l.product_id}`}</p>
                      <p className="text-[10px] text-foreground-400 truncate">
                        {l.competitor?.name || 'Concorrente'} · você {fmtBRL(l.my_price as number)} vs {fmtBRL(l.competitor_price)}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-red-600 whitespace-nowrap">+{pct.toFixed(1)}%</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Coletas recentes */}
        <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-background-200/70 bg-secondary-50">
            <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-secondary-100 text-secondary-700">
              <i className="ri-history-line text-sm"></i>
            </span>
            <div>
              <p className="font-heading font-semibold text-sm text-foreground-900">Coletas recentes</p>
              <p className="text-[11px] text-foreground-500">Últimos preços registrados nos concorrentes</p>
            </div>
          </div>
          <div className="divide-y divide-background-100 max-h-80 overflow-y-auto">
            {links.length === 0 ? (
              <p className="text-xs text-foreground-400 px-4 py-6 text-center">Nenhuma coleta registrada ainda.</p>
            ) : (
              [...links]
                .sort((a, b) => (b.last_checked_at || '').localeCompare(a.last_checked_at || ''))
                .slice(0, 8)
                .map((l) => (
                  <button
                    key={l.id}
                    onClick={() => onOpenLink(l)}
                    className="w-full text-left px-4 py-3 hover:bg-background-100/60 transition-colors cursor-pointer flex items-center gap-3"
                  >
                    <span className="w-7 h-7 flex items-center justify-center rounded-md bg-secondary-100 text-secondary-700 flex-shrink-0">
                      <i className="ri-price-tag-3-line text-xs"></i>
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-foreground-800 truncate">{l.competitor?.name || 'Concorrente'}</p>
                      <p className="text-[10px] text-foreground-400 truncate">{l.product_name || l.competitor_product_name || `#${l.product_id}`}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xs font-semibold text-foreground-800 whitespace-nowrap">{fmtBRL(l.competitor_price)}</p>
                      <p className="text-[10px] text-foreground-400 whitespace-nowrap">{fmtRel(l.last_checked_at)}</p>
                    </div>
                  </button>
                ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}