import type { useCosting } from '@/hooks/useCosting';

type Costing = ReturnType<typeof useCosting>;

const brl = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number.isFinite(v) ? v : 0);

function currentPeriod(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

interface Props {
  costing: Costing;
  onOpenGrid: () => void;
  onCloseMonth: () => void;
  onOpenRevaluation: () => void;
}

export default function CostingDashboard({ costing, onOpenGrid, onCloseMonth, onOpenRevaluation }: Props) {
  const { kpis, products, revaluations, closings, loading } = costing;

  const noCost = products.filter((p) => p.stock > 0 && p.costPrice <= 0);
  const negative = products.filter((p) => p.price > 0 && p.margin < 0);
  const lowMargin = products.filter((p) => p.price > 0 && p.margin >= 0 && p.margin < 15);

  const cards = [
    { label: 'Valor do estoque', value: brl(kpis.totalValue), icon: 'ri-wallet-3-line', accent: 'bg-primary-100 text-primary-700' },
    { label: 'Unidades em estoque', value: kpis.totalQty.toLocaleString('pt-BR'), icon: 'ri-stack-line', accent: 'bg-secondary-100 text-secondary-700' },
    { label: 'Produtos com estoque', value: String(kpis.withStock), icon: 'ri-box-3-line', accent: 'bg-accent-100 text-accent-700' },
    { label: 'Margem média', value: `${kpis.avgMargin.toFixed(1)}%`, icon: 'ri-line-chart-line', accent: 'bg-secondary-100 text-secondary-700' },
  ];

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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Fechamento mensal */}
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center">
              <i className="ri-lock-2-line text-primary-600 text-sm"></i>
            </span>
            <h3 className="font-heading font-semibold text-foreground-900 text-sm">Fechamento de custo</h3>
          </div>
          {kpis.lastClosing ? (
            <div className="text-xs text-foreground-600 space-y-1 mb-3">
              <p>
                Último fechamento: <strong className="text-foreground-900">{kpis.lastClosing.period}</strong>
              </p>
              <p>Valor do estoque travado: <strong className="text-foreground-900">{brl(kpis.lastClosing.totalValue)}</strong></p>
              <p>{kpis.lastClosing.productsCount} produtos · {kpis.lastClosing.totalQty.toLocaleString('pt-BR')} un.</p>
            </div>
          ) : (
            <p className="text-xs text-foreground-500 mb-3">Nenhum fechamento mensal registrado ainda.</p>
          )}
          <button
            onClick={onCloseMonth}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-lock-2-line"></i></span>
            Fechar {currentPeriod()}
          </button>
        </div>

        {/* Reavaliação */}
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-8 h-8 rounded-lg bg-accent-100 flex items-center justify-center">
              <i className="ri-refresh-line text-accent-700 text-sm"></i>
            </span>
            <h3 className="font-heading font-semibold text-foreground-900 text-sm">Reavaliação de custo</h3>
          </div>
          <p className="text-xs text-foreground-500 mb-3">
            Lance custos de importação/frete que chegaram <strong>depois</strong> do recebimento e reavalie o custo do estoque.
          </p>
          <div className="text-xs text-foreground-600 mb-3">
            {revaluations.length} reavaliação(ões) registrada(s).
          </div>
          <button
            onClick={onOpenRevaluation}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-background-200/70 text-foreground-700 text-sm font-semibold rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
            Nova reavaliação
          </button>
        </div>

        {/* Closings recentes */}
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-8 h-8 rounded-lg bg-secondary-100 flex items-center justify-center">
              <i className="ri-history-line text-secondary-700 text-sm"></i>
            </span>
            <h3 className="font-heading font-semibold text-foreground-900 text-sm">Histórico de fechamentos</h3>
          </div>
          {closings.length === 0 ? (
            <p className="text-xs text-foreground-500">Sem histórico.</p>
          ) : (
            <ul className="space-y-2">
              {closings.slice(0, 4).map((c) => (
                <li key={c.id} className="flex items-center justify-between text-xs">
                  <span className="text-foreground-700 font-medium">{c.period}</span>
                  <span className="text-foreground-500">{brl(c.totalValue)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Lembretes de custo */}
      <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-background-200/70">
          <span className="w-8 h-8 rounded-lg bg-accent-100 flex items-center justify-center">
            <i className="ri-alarm-line text-accent-700 text-sm"></i>
          </span>
          <h3 className="font-heading font-semibold text-foreground-900 text-sm">Lembretes de custo</h3>
          <span className="ml-auto text-[11px] text-foreground-400">
            {noCost.length + negative.length + lowMargin.length} alerta(s)
          </span>
        </div>

        <div className="divide-y divide-background-100">
          {noCost.length > 0 && (
            <div className="px-5 py-3.5 flex items-start gap-3">
              <span className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className="ri-error-warning-line text-red-500 text-sm"></i>
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground-800">Produtos com estoque sem custo definido</p>
                <p className="text-xs text-foreground-500 mt-0.5">
                  {noCost.slice(0, 5).map((p) => p.name).join(', ')}
                  {noCost.length > 5 ? ` e mais ${noCost.length - 5}` : ''}
                </p>
              </div>
              <button
                onClick={onOpenGrid}
                className="ml-auto text-xs font-semibold text-primary-600 hover:text-primary-700 whitespace-nowrap cursor-pointer flex-shrink-0"
              >
                Corrigir
              </button>
            </div>
          )}

          {negative.length > 0 && (
            <div className="px-5 py-3.5 flex items-start gap-3">
              <span className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className="ri-arrow-down-line text-red-500 text-sm"></i>
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground-800">Produtos vendendo abaixo do custo</p>
                <p className="text-xs text-foreground-500 mt-0.5">
                  {negative.slice(0, 5).map((p) => p.name).join(', ')}
                  {negative.length > 5 ? ` e mais ${negative.length - 5}` : ''}
                </p>
              </div>
            </div>
          )}

          {lowMargin.length > 0 && (
            <div className="px-5 py-3.5 flex items-start gap-3">
              <span className="w-7 h-7 rounded-lg bg-yellow-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className="ri-alert-line text-yellow-600 text-sm"></i>
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground-800">Margem abaixo de 15%</p>
                <p className="text-xs text-foreground-500 mt-0.5">
                  {lowMargin.length} produto(s) com margem apertada.
                </p>
              </div>
              <button
                onClick={onOpenGrid}
                className="ml-auto text-xs font-semibold text-primary-600 hover:text-primary-700 whitespace-nowrap cursor-pointer flex-shrink-0"
              >
                Ver
              </button>
            </div>
          )}

          {noCost.length === 0 && negative.length === 0 && lowMargin.length === 0 && (
            <div className="px-5 py-8 text-center">
              <span className="w-10 h-10 flex items-center justify-center mx-auto mb-2">
                <i className="ri-checkbox-circle-line text-2xl text-green-500"></i>
              </span>
              <p className="text-sm text-foreground-500">Nenhum alerta de custo. Tudo em ordem!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}