import { Link } from 'react-router-dom';
import { useSalesSummary, useSalesReadiness, calcOrderTotal } from '@/hooks/useSalesSummary';

const STATUS_LABELS: Record<string, string> = {
  pending_payment: 'Pagamento Pendente',
  paid: 'Pago',
  processing: 'Em Processamento',
  shipped: 'Enviado',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
  refunded: 'Reembolsado',
};

const STATUS_COLORS: Record<string, string> = {
  pending_payment: 'bg-yellow-100 text-yellow-700',
  paid: 'bg-green-100 text-green-700',
  processing: 'bg-secondary-100 text-secondary-700',
  shipped: 'bg-primary-100 text-primary-700',
  delivered: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
  refunded: 'bg-foreground-100 text-foreground-600',
};

function brl(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 });
}

function formatDateTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export default function SalesOverview() {
  const { summary, loading, error, refetch } = useSalesSummary(1);
  const readiness = useSalesReadiness();

  const confirmed = summary?.today.confirmed ?? 0;
  const goal = summary?.goal ?? 1;
  const percent = Math.min(100, goal > 0 ? (confirmed / goal) * 100 : 0);
  const goalReached = confirmed >= goal;

  return (
    <div className="mb-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
        <div>
          <h2 className="font-heading font-bold text-xl text-foreground-900 mb-0.5">Painel de Vendas</h2>
          <p className="text-sm text-foreground-500">Meta de 1 venda por dia — acompanhe e veja o que falta para bater.</p>
        </div>
        <Link
          to="/admin/orders"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors whitespace-nowrap cursor-pointer self-start sm:self-auto"
        >
          <span className="w-4 h-4 flex items-center justify-center"><i className="ri-list-check-3"></i></span>
          Ver Pedidos
        </Link>
      </div>

      {error ? (
        <div className="mb-6 px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
          <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
          {error}
          <button onClick={refetch} className="ml-auto px-3 py-1 bg-red-600 text-white text-xs rounded-md cursor-pointer whitespace-nowrap">Tentar Novamente</button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {/* Meta do dia */}
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[10px] uppercase tracking-wide text-foreground-400">Meta do dia</span>
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${goalReached ? 'bg-green-100 text-green-700' : 'bg-secondary-100 text-secondary-700'}`}>
              <span className="w-3 h-3 flex items-center justify-center">
                <i className={goalReached ? 'ri-trophy-line text-[11px]' : 'ri-focus-3-line text-[11px]'}></i>
              </span>
              {goalReached ? 'Batida' : 'Em andamento'}
            </span>
          </div>

          <div className="flex items-end gap-2 mb-3">
            <span className="font-heading font-bold text-4xl text-foreground-900 leading-none">{confirmed}</span>
            <span className="text-sm text-foreground-400 mb-0.5">/ {goal} venda{goal > 1 ? 's' : ''}</span>
          </div>

          <div className="w-full h-2 rounded-full bg-background-200/70 overflow-hidden mb-3">
            <div
              className={`h-full rounded-full transition-all ${goalReached ? 'bg-primary-500' : 'bg-accent-500'}`}
              style={{ width: `${percent}%` }}
            ></div>
          </div>

          <p className="text-xs text-foreground-500 leading-relaxed">
            {goalReached
              ? 'Meta do dia batida! Continue assim.'
              : confirmed > 0
                ? `Falta ${goal - confirmed} venda para bater a meta de hoje.`
                : 'Ainda sem vendas hoje.'}
            {summary && summary.today.pending > 0
              ? ` Você tem ${summary.today.pending} pedido(s) aguardando pagamento.`
              : ''}
          </p>
        </div>

        {/* KPIs */}
        <div className="lg:col-span-2 grid grid-cols-2 gap-4">
          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <span className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center mb-3">
              <i className="ri-shopping-bag-3-line text-primary-600 text-lg"></i>
            </span>
            <p className="font-heading font-bold text-2xl text-foreground-900">{loading ? '—' : (summary?.today.confirmed ?? 0)}</p>
            <p className="text-xs text-foreground-500">Vendas confirmadas hoje</p>
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <span className="w-10 h-10 rounded-lg bg-accent-100 flex items-center justify-center mb-3">
              <i className="ri-money-dollar-circle-line text-accent-600 text-lg"></i>
            </span>
            <p className="font-heading font-bold text-2xl text-foreground-900 whitespace-nowrap">
              {loading ? '—' : brl(summary?.month.revenue ?? 0)}
            </p>
            <p className="text-xs text-foreground-500">Faturamento do mês</p>
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <span className="w-10 h-10 rounded-lg bg-secondary-100 flex items-center justify-center mb-3">
              <i className="ri-time-line text-secondary-600 text-lg"></i>
            </span>
            <p className="font-heading font-bold text-2xl text-foreground-900">{loading ? '—' : (summary?.pendingCount ?? 0)}</p>
            <p className="text-xs text-foreground-500">Aguardando pagamento</p>
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <span className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center mb-3">
              <i className="ri-receipt-line text-primary-600 text-lg"></i>
            </span>
            <p className="font-heading font-bold text-2xl text-foreground-900 whitespace-nowrap">
              {loading ? '—' : brl(summary?.ticketAvg ?? 0)}
            </p>
            <p className="text-xs text-foreground-500">Ticket médio do mês</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Checklist: nada pode faltar */}
        <div className="bg-background-50 border border-background-200/70 rounded-lg">
          <div className="flex items-center justify-between px-5 py-4 border-b border-background-100">
            <div>
              <h3 className="font-heading font-semibold text-foreground-900 text-sm">Pronto para vender</h3>
              <p className="text-xs text-foreground-500 mt-0.5">Tudo que precisa estar no lugar para não faltar nada</p>
            </div>
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${readiness.done === readiness.total ? 'bg-green-100 text-green-700' : 'bg-secondary-100 text-secondary-700'}`}>
              {readiness.done}/{readiness.total}
            </span>
          </div>
          <div className="p-5 space-y-2">
            {readiness.items.map((item) => (
              <div key={item.key} className="flex items-start gap-3 p-3 rounded-lg hover:bg-background-100/70 transition-colors">
                <span className={`w-6 h-6 flex items-center justify-center flex-shrink-0 rounded-full ${item.ok ? 'bg-green-100 text-green-700' : 'bg-accent-100 text-accent-600'}`}>
                  <i className={item.ok ? 'ri-check-line text-sm' : 'ri-error-warning-line text-xs'}></i>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground-800">{item.label}</p>
                  <p className="text-xs text-foreground-500 mt-0.5">{item.hint}</p>
                </div>
                {!item.ok && (
                  <Link
                    to={item.to}
                    className="text-xs font-semibold text-primary-700 hover:text-primary-800 whitespace-nowrap cursor-pointer self-center"
                  >
                    {item.cta}
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Últimos pedidos + últimos 7 dias */}
        <div className="bg-background-50 border border-background-200/70 rounded-lg">
          <div className="flex items-center justify-between px-5 py-4 border-b border-background-100">
            <h3 className="font-heading font-semibold text-foreground-900 text-sm">Vendas Recentes</h3>
            <Link to="/admin/orders" className="text-xs font-medium text-primary-600 hover:text-primary-700 whitespace-nowrap cursor-pointer">
              Ver todas
            </Link>
          </div>

          <div className="px-5 py-4 border-b border-background-100">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-3">Confirmadas nos últimos 7 dias</p>
            <div className="flex items-end justify-between gap-1.5 h-16">
              {readiness.loading && !summary ? (
                <div className="w-full flex items-center justify-center text-foreground-300">
                  <i className="ri-loader-4-line animate-spin"></i>
                </div>
              ) : (
                (summary?.last7Days ?? []).map((d) => {
                  const max = Math.max(1, ...(summary?.last7Days ?? []).map((x) => x.confirmed));
                  const h = Math.round((d.confirmed / max) * 100);
                  return (
                    <div key={d.key} className="flex-1 flex flex-col items-center gap-1.5">
                      <div className="w-full h-12 flex items-end">
                        <div
                          className={`w-full rounded-t ${d.confirmed > 0 ? 'bg-primary-500' : 'bg-background-200'}`}
                          style={{ height: `${d.confirmed > 0 ? Math.max(12, h) : 6}%` }}
                          title={`${d.confirmed} venda(s)`}
                        ></div>
                      </div>
                      <span className="text-[9px] text-foreground-400 capitalize">{d.label}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="p-5">
            {loading ? (
              <div className="flex items-center justify-center py-6">
                <i className="ri-loader-4-line animate-spin text-foreground-400"></i>
              </div>
            ) : (summary?.recent ?? []).length === 0 ? (
              <div className="text-center py-6">
                <span className="w-10 h-10 flex items-center justify-center mx-auto mb-2 rounded-full bg-background-100">
                  <i className="ri-shopping-bag-line text-foreground-300"></i>
                </span>
                <p className="text-xs text-foreground-500">Nenhuma venda registrada ainda.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {(summary?.recent ?? []).map((o) => (
                  <div key={o.id} className="flex items-center gap-3">
                    <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-background-100 flex-shrink-0">
                      <i className="ri-shopping-bag-line text-foreground-500 text-sm"></i>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground-800 truncate">{o.recipient?.name || 'Cliente não identificado'}</p>
                      <p className="text-[10px] text-foreground-400">#{o.id} · {formatDateTime(o.created_at)}</p>
                    </div>
                    <span className={`hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${STATUS_COLORS[o.status] || 'bg-foreground-100 text-foreground-600'}`}>
                      {STATUS_LABELS[o.status] || o.status}
                    </span>
                    <span className="text-sm font-semibold text-foreground-800 whitespace-nowrap">{brl(calcOrderTotal(o))}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}