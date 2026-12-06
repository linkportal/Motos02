import type { PricePoint } from '@/hooks/useCompetitors';

interface PriceHistoryChartProps {
  points: PricePoint[];
}

function fmtBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

/**
 * Histórico de preço do concorrente: barras (sem SVG) mostrando a evolução,
 * com o menor e o maior preço coletados no período.
 */
export default function PriceHistoryChart({ points }: PriceHistoryChartProps) {
  if (!points.length) {
    return (
      <div className="px-3 py-4 rounded-lg bg-background-100/60 border border-background-200/60 text-center">
        <p className="text-xs text-foreground-400">Sem histórico de preço ainda. Registre uma coleta para começar a acompanhar a evolução.</p>
      </div>
    );
  }

  const prices = points.map((p) => p.price);
  const max = Math.max(...prices);
  const min = Math.min(...prices);
  const range = max - min || 1;
  const first = points[0].price;
  const last = points[points.length - 1].price;
  const delta = last - first;
  const deltaPct = first > 0 ? (delta / first) * 100 : 0;
  const down = delta < 0;

  return (
    <div className="rounded-lg border border-background-200/60 bg-background-50 p-3">
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] font-semibold text-foreground-600 flex items-center gap-1.5">
          <span className="w-4 h-4 flex items-center justify-center">
            <i className="ri-line-chart-line text-foreground-400"></i>
          </span>
          Histórico de preço do concorrente
        </p>
        <span className={`text-[11px] font-semibold whitespace-nowrap ${down ? 'text-green-700' : delta > 0 ? 'text-red-600' : 'text-foreground-500'}`}>
          {delta === 0 ? 'estável' : `${down ? '▼' : '▲'} ${Math.abs(deltaPct).toFixed(1)}%`}
        </span>
      </div>

      <div className="flex items-end gap-1.5 h-28">
        {points.map((p) => {
          const h = 20 + ((p.price - min) / range) * 80;
          const isLast = p === points[points.length - 1];
          return (
            <div key={p.id} className="flex-1 flex flex-col items-center justify-end gap-1 min-w-0" title={`${fmtBRL(p.price)} · ${fmtDate(p.recorded_at)}`}>
              <span className="text-[9px] text-foreground-500 whitespace-nowrap">{fmtBRL(p.price)}</span>
              <div
                className={`w-full rounded-t-md ${isLast ? 'bg-primary-500' : 'bg-secondary-300'}`}
                style={{ height: `${h}%` }}
              ></div>
              <span className="text-[9px] text-foreground-400 whitespace-nowrap">{fmtDate(p.recorded_at)}</span>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between mt-3 pt-3 border-t border-background-200/60">
        <div>
          <p className="text-[10px] text-foreground-400">Menor coletado</p>
          <p className="text-xs font-semibold text-primary-700 whitespace-nowrap">{fmtBRL(min)}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-foreground-400">Maior coletado</p>
          <p className="text-xs font-semibold text-foreground-700 whitespace-nowrap">{fmtBRL(max)}</p>
        </div>
      </div>
    </div>
  );
}