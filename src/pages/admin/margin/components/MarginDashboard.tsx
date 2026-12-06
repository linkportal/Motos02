import type { ValuationRow } from '@/hooks/useCosting';

const brl = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number.isFinite(v) ? v : 0);

interface Props {
  products: ValuationRow[];
  loading: boolean;
}

export default function MarginDashboard({ products, loading }: Props) {
  const withPrice = products.filter((p) => p.price > 0);
  const avgMargin = withPrice.length ? withPrice.reduce((s, p) => s + p.margin, 0) / withPrice.length : 0;
  const negative = products.filter((p) => p.price > 0 && p.margin < 0);
  const potential = products.reduce((s, p) => s + p.stock * (p.price - p.costPrice), 0);
  const avgProfit = withPrice.length ? withPrice.reduce((s, p) => s + (p.price - p.costPrice), 0) / withPrice.length : 0;

  const cards = [
    { label: 'Margem média', value: `${avgMargin.toFixed(1)}%`, icon: 'ri-percent-line', accent: 'bg-primary-100 text-primary-700' },
    { label: 'Lucro médio por unidade', value: brl(avgProfit), icon: 'ri-money-dollar-circle-line', accent: 'bg-accent-100 text-accent-700' },
    { label: 'Lucro potencial em estoque', value: brl(potential), icon: 'ri-line-chart-line', accent: 'bg-secondary-100 text-secondary-700' },
    { label: 'Produtos no prejuízo', value: String(negative.length), icon: 'ri-arrow-down-line', accent: negative.length ? 'bg-red-100 text-red-700' : 'bg-secondary-100 text-secondary-700' },
  ];

  const ranked = [...withPrice].sort((a, b) => b.margin - a.margin);
  const top = ranked.slice(0, 5);
  const bottom = [...ranked].reverse().slice(0, 5);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="w-10 h-10 flex items-center justify-center">
          <i className="ri-loader-4-line text-2xl text-foreground-400 animate-spin"></i>
        </span>
      </div>
    );
  }

  const rankRow = (p: ValuationRow, i: number) => (
    <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
      <span className="w-6 h-6 flex items-center justify-center rounded-md bg-background-100 text-[11px] font-semibold text-foreground-500">{i + 1}</span>
      <span className="min-w-0 flex-1 truncate text-sm text-foreground-700">{p.name}</span>
      <span className={`tabular-nums text-sm font-semibold ${p.margin < 0 ? 'text-red-600' : 'text-green-700'}`}>{p.margin.toFixed(1)}%</span>
    </li>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((k) => (
          <div key={k.label} className="bg-background-50 border border-background-200/70 rounded-lg p-4 flex items-center gap-3">
            <span className={`w-11 h-11 rounded-lg flex items-center justify-center ${k.accent}`}>
              <i className={k.icon}></i>
            </span>
            <span className="min-w-0">
              <span className="block text-xs text-foreground-500 truncate">{k.label}</span>
              <span className="block font-heading font-bold text-lg text-foreground-900 whitespace-nowrap">{k.value}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-background-200/70">
            <span className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center">
              <i className="ri-trophy-line text-green-700 text-sm"></i>
            </span>
            <h3 className="font-heading font-semibold text-foreground-900 text-sm">Mais lucrativos</h3>
          </div>
          <ul className="divide-y divide-background-100">
            {top.length === 0 ? (
              <li className="px-5 py-8 text-center text-sm text-foreground-500">Sem dados suficientes.</li>
            ) : top.map(rankRow)}
          </ul>
        </div>

        <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-background-200/70">
            <span className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center">
              <i className="ri-alert-line text-red-500 text-sm"></i>
            </span>
            <h3 className="font-heading font-semibold text-foreground-900 text-sm">Margens mais apertadas</h3>
          </div>
          <ul className="divide-y divide-background-100">
            {bottom.length === 0 ? (
              <li className="px-5 py-8 text-center text-sm text-foreground-500">Sem dados suficientes.</li>
            ) : bottom.map(rankRow)}
          </ul>
        </div>
      </div>
    </div>
  );
}