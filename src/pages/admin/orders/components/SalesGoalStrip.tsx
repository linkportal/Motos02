import { useSalesSummary } from '@/hooks/useSalesSummary';

function brl(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

export default function SalesGoalStrip() {
  const { summary, loading } = useSalesSummary(1);

  const confirmed = summary?.today.confirmed ?? 0;
  const goal = summary?.goal ?? 1;
  const percent = Math.min(100, goal > 0 ? (confirmed / goal) * 100 : 0);
  const goalReached = confirmed >= goal;

  return (
    <div className="bg-background-50 border border-background-200/70 rounded-lg p-4 md:p-5 mb-6">
      <div className="flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-6">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-5 h-5 flex items-center justify-center">
              <i className={`${goalReached ? 'ri-trophy-line text-primary-600' : 'ri-focus-3-line text-accent-600'}`}></i>
            </span>
            <p className="text-sm font-semibold text-foreground-800">
              Meta do dia: {confirmed}/{goal} venda{goal > 1 ? 's' : ''}
            </p>
            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${goalReached ? 'bg-green-100 text-green-700' : 'bg-secondary-100 text-secondary-700'}`}>
              {goalReached ? 'Batida' : 'Em andamento'}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-background-200/70 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${goalReached ? 'bg-primary-500' : 'bg-accent-500'}`}
              style={{ width: `${percent}%` }}
            ></div>
          </div>
        </div>

        <div className="flex items-center gap-5 md:gap-8">
          <div className="text-center">
            <p className="font-heading font-bold text-lg text-foreground-900">{loading ? '—' : confirmed}</p>
            <p className="text-[10px] text-foreground-400 whitespace-nowrap">Vendas hoje</p>
          </div>
          <div className="w-px h-8 bg-background-200/70"></div>
          <div className="text-center">
            <p className="font-heading font-bold text-lg text-foreground-900">{loading ? '—' : (summary?.pendingCount ?? 0)}</p>
            <p className="text-[10px] text-foreground-400 whitespace-nowrap">Aguardando pgto.</p>
          </div>
          <div className="w-px h-8 bg-background-200/70"></div>
          <div className="text-center">
            <p className="font-heading font-bold text-lg text-foreground-900 whitespace-nowrap">{loading ? '—' : brl(summary?.month.revenue ?? 0)}</p>
            <p className="text-[10px] text-foreground-400 whitespace-nowrap">Faturamento do mês</p>
          </div>
        </div>
      </div>
    </div>
  );
}