import { useMemo, useState } from 'react';
import type { FinanceTransaction, FinanceAccount } from '@/hooks/useFinance';
import { fmtMoney } from '@/hooks/useFinance';
import DataTable, { type Column } from '@/components/feature/DataTable';
import { refColumn } from '@/components/feature/RefColumn';
import { FinanceLoading, FinanceError, FinanceEmpty } from './FinanceStates';

interface TransactionsTabProps {
  transactions: FinanceTransaction[];
  accounts: FinanceAccount[];
  loading: boolean;
  error: string | null;
  onNew: () => void;
  onRetry: () => void;
}

type PeriodKey = 'all' | '7d' | '30d' | 'month';

const CATEGORY_LABELS: Record<string, string> = {
  receber: 'Recebimento',
  pagar: 'Pagamento',
  manual: 'Manual',
};

function fmtDateTime(d: string): string {
  if (!d) return '—';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const inputClass =
  'px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer';

export default function TransactionsTab({
  transactions,
  accounts,
  loading,
  error,
  onNew,
  onRetry,
}: TransactionsTabProps) {
  const [accountFilter, setAccountFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'in' | 'out'>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodKey>('all');

  const accountName = (id: number | null) => (id ? accounts.find((a) => a.id === id)?.name || '—' : '—');

  const filtered = useMemo(() => {
    const now = Date.now();
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const threshold: Record<PeriodKey, number> = {
      all: 0,
      '7d': now - 7 * 24 * 60 * 60 * 1000,
      '30d': now - 30 * 24 * 60 * 60 * 1000,
      month: monthStart.getTime(),
    };
    const min = threshold[periodFilter];

    return transactions.filter((t) => {
      if (accountFilter !== 'all' && String(t.account_id) !== accountFilter) return false;
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (min > 0) {
        const ts = t.date ? new Date(t.date).getTime() : 0;
        if (Number.isNaN(ts) || ts < min) return false;
      }
      return true;
    });
  }, [transactions, accountFilter, typeFilter, periodFilter]);

  const totals = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    filtered.forEach((t) => {
      if (t.type === 'in') inflow += t.amount;
      else outflow += t.amount;
    });
    return { inflow, outflow, net: inflow - outflow };
  }, [filtered]);

  const hasFilters = accountFilter !== 'all' || typeFilter !== 'all' || periodFilter !== 'all';
  const clearFilters = () => {
    setAccountFilter('all');
    setTypeFilter('all');
    setPeriodFilter('all');
  };

  const columns: Column<FinanceTransaction>[] = [
    refColumn<FinanceTransaction>((t) => t.id),
    {
      key: 'date',
      label: 'Data',
      sortable: true,
      sortValue: (t) => (t.date ? new Date(t.date).getTime() : 0),
      render: (t) => <span className="text-foreground-600 whitespace-nowrap">{fmtDateTime(t.date)}</span>,
    },
    {
      key: 'description',
      label: 'Descrição',
      sortable: true,
      sortValue: (t) => t.description,
      render: (t) => <span className="text-foreground-900 font-medium min-w-[220px]">{t.description}</span>,
    },
    {
      key: 'category',
      label: 'Categoria',
      sortable: true,
      sortValue: (t) => CATEGORY_LABELS[t.category] || t.category,
      render: (t) => (
        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${t.type === 'in' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
          {CATEGORY_LABELS[t.category] || t.category}
        </span>
      ),
    },
    {
      key: 'account',
      label: 'Conta',
      sortable: true,
      sortValue: (t) => accountName(t.account_id),
      render: (t) => <span className="text-foreground-600 whitespace-nowrap">{accountName(t.account_id)}</span>,
    },
    {
      key: 'amount',
      label: 'Valor',
      sortable: true,
      sortValue: (t) => Number(t.amount) * (t.type === 'in' ? 1 : -1),
      align: 'right',
      render: (t) => (
        <span className={`font-semibold whitespace-nowrap ${t.type === 'in' ? 'text-green-700' : 'text-red-600'}`}>
          {t.type === 'in' ? '+' : '−'} {fmtMoney(t.amount)}
        </span>
      ),
    },
  ];

  if (loading) return <FinanceLoading label="Carregando movimentações..." />;
  if (error) return <FinanceError message={error} onRetry={onRetry} />;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-foreground-500">{transactions.length} movimentação(ões)</p>
        <button
          onClick={onNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
          Lançar Movimentação
        </button>
      </div>

      {transactions.length === 0 ? (
        <FinanceEmpty
          icon="ri-swap-line"
          title="Nenhuma movimentação registrada."
          hint="Lançamentos manuais e baixas de títulos aparecem aqui automaticamente."
        />
      ) : (
        <>
          {/* Filtros */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                className={inputClass}
              >
                <option value="all">Todas as contas</option>
                {accounts.map((a) => (
                  <option key={a.id} value={String(a.id)}>{a.name}</option>
                ))}
              </select>

              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value as PeriodKey)}
                className={inputClass}
              >
                <option value="all">Todo o período</option>
                <option value="7d">Últimos 7 dias</option>
                <option value="30d">Últimos 30 dias</option>
                <option value="month">Este mês</option>
              </select>

              <div className="inline-flex items-center bg-background-100 rounded-full p-1">
                {[
                  { value: 'all', label: 'Todos' },
                  { value: 'in', label: 'Entradas' },
                  { value: 'out', label: 'Saídas' },
                ].map((t) => (
                  <button
                    key={t.value}
                    onClick={() => setTypeFilter(t.value as 'all' | 'in' | 'out')}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      typeFilter === t.value ? 'bg-background-50 text-primary-700' : 'text-foreground-500 hover:text-foreground-700'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {hasFilters && (
              <button
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-foreground-700 border border-background-300/60 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="w-4 h-4 flex items-center justify-center"><i className="ri-close-line"></i></span>
                Limpar filtros
              </button>
            )}
          </div>

          {/* Resumo do resultado filtrado */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="bg-background-50 border border-background-200/70 rounded-lg p-3 flex items-center gap-3">
              <span className="w-9 h-9 rounded-lg bg-accent-100 text-accent-600 flex items-center justify-center">
                <i className="ri-arrow-down-line"></i>
              </span>
              <span className="min-w-0">
                <span className="block text-xs text-foreground-500">Entradas</span>
                <span className="block font-heading font-bold text-green-700 whitespace-nowrap">{fmtMoney(totals.inflow)}</span>
              </span>
            </div>
            <div className="bg-background-50 border border-background-200/70 rounded-lg p-3 flex items-center gap-3">
              <span className="w-9 h-9 rounded-lg bg-primary-100 text-primary-600 flex items-center justify-center">
                <i className="ri-arrow-up-line"></i>
              </span>
              <span className="min-w-0">
                <span className="block text-xs text-foreground-500">Saídas</span>
                <span className="block font-heading font-bold text-red-600 whitespace-nowrap">{fmtMoney(totals.outflow)}</span>
              </span>
            </div>
            <div className="bg-background-50 border border-background-200/70 rounded-lg p-3 flex items-center gap-3">
              <span className="w-9 h-9 rounded-lg bg-secondary-100 text-secondary-700 flex items-center justify-center">
                <i className="ri-scales-3-line"></i>
              </span>
              <span className="min-w-0">
                <span className="block text-xs text-foreground-500">Saldo do filtro</span>
                <span className={`block font-heading font-bold whitespace-nowrap ${totals.net < 0 ? 'text-red-600' : 'text-foreground-900'}`}>{fmtMoney(totals.net)}</span>
              </span>
            </div>
          </div>

          {filtered.length === 0 ? (
            <FinanceEmpty
              icon="ri-filter-off-line"
              title="Nenhuma movimentação com esses filtros."
              hint="Ajuste a conta, o tipo ou o período para ver resultados."
              action={
                <button
                  onClick={clearFilters}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-foreground-700 border border-background-300/60 rounded-lg hover:bg-background-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="w-4 h-4 flex items-center justify-center"><i className="ri-close-line"></i></span>
                  Limpar filtros
                </button>
              }
            />
          ) : (
            <DataTable
              columns={columns}
              rows={filtered}
              rowKey={(t) => t.id}
              searchKeys={(t) => [t.description, CATEGORY_LABELS[t.category] || t.category, accountName(t.account_id)]}
              searchPlaceholder="Buscar movimentação..."
              initialSort={{ key: 'date', direction: 'desc' }}
              emptyMessage="Nenhuma movimentação registrada."
            />
          )}
        </>
      )}
    </div>
  );
}