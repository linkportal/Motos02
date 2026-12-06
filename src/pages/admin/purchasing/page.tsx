import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell, { type SectionView } from '@/components/feature/SectionShell';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import PurchaseOrderFormSection from '@/components/feature/PurchaseOrderFormSection';
import { usePurchaseOrders, formatCurrency, type PurchaseOrder } from '@/hooks/usePurchaseOrders';
import { usePurchaseStatuses } from '@/hooks/usePurchaseStatuses';
import { usePurchaseKinds } from '@/hooks/usePurchaseKinds';
import { useSuppliers } from '@/hooks/useSuppliers';
import { usePurchaseComparison } from '@/hooks/usePurchaseChannels';
import { isDraftSupplier, supplierDisplayName } from '@/lib/draftSupplier';
import { exportCsv } from '@/utils/csv';

const ACTIVE_STATUSES = ['enviada', 'confirmada', 'em_producao', 'em_transito', 'chegou_porto', 'na_alfandega', 'liberada', 'transporte_nacional'];

export default function PurchasingPanel() {
  const { orders, loading, error, refetch, updateOrderFull } = usePurchaseOrders();
  const { statuses, labels, badgeOf, lateDaysOf } = usePurchaseStatuses();
  const { kinds, kindOf } = usePurchaseKinds();
  const { suppliers } = useSuppliers();
  const { rows: comparisonRows } = usePurchaseComparison();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [kindFilter, setKindFilter] = useState('todos');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [supplierFilter, setSupplierFilter] = useState('todos');

  const view: SectionView = searchParams.get('view') === 'grid' ? 'grid' : 'dashboard';
  const isGrid = view === 'grid';

  const supplierOptions = useMemo(() => suppliers.filter((s) => !isDraftSupplier(s)), [suppliers]);

  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (kindFilter !== 'todos' && (o.kind || 'compra') !== kindFilter) return false;
      if (statusFilter !== 'todos' && o.status !== statusFilter) return false;
      if (supplierFilter !== 'todos' && String(o.supplier_id) !== supplierFilter) return false;
      return true;
    });
  }, [orders, kindFilter, statusFilter, supplierFilter]);

  const kindCounts = useMemo(() => {
    const counts: Record<string, number> = { todos: orders.length };
    for (const o of orders) {
      const key = o.kind || 'compra';
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [orders]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of orders) counts[o.status] = (counts[o.status] || 0) + 1;
    return counts;
  }, [orders]);

  const stats = useMemo(() => {
    const active = orders.filter((o) => ACTIVE_STATUSES.includes(o.status));
    const notCancelled = orders.filter((o) => o.status !== 'cancelada');
    const inTransit = orders.filter((o) => ['em_transito', 'chegou_porto', 'na_alfandega', 'liberada', 'transporte_nacional'].includes(o.status));
    const delivered = orders.filter((o) => o.status === 'entregue');
    const late = orders
      .map((o) => ({ order: o, days: lateDaysOf(o.status, o.expected_delivery_date) }))
      .filter((x): x is { order: PurchaseOrder; days: number } => x.days !== null)
      .sort((a, b) => b.days - a.days);

    const totalSpent = notCancelled.reduce((s, o) => s + o.total_amount, 0);
    const monthSpent = notCancelled
      .filter((o) => (o.order_date || '').startsWith(currentMonth))
      .reduce((s, o) => s + o.total_amount, 0);

    const avgDeliveryDays = delivered.length > 0
      ? Math.round(delivered.reduce((sum, o) => {
          if (!o.order_date || !o.expected_delivery_date) return sum;
          const diff = (new Date(o.expected_delivery_date + 'T00:00:00').getTime() - new Date(o.order_date + 'T00:00:00').getTime()) / 86400000;
          return sum + (diff > 0 ? diff : 0);
        }, 0) / delivered.length)
      : 0;

    const spentBySupplier = new Map<number, { name: string; total: number; count: number }>();
    for (const o of notCancelled) {
      const key = Number(o.supplier_id) || 0;
      const cur = spentBySupplier.get(key) || { name: supplierDisplayName(o.supplier, o.supplier_id ? `#${o.supplier_id}` : null), total: 0, count: 0 };
      cur.total += o.total_amount;
      cur.count += 1;
      spentBySupplier.set(key, cur);
    }
    const topSuppliers = [...spentBySupplier.values()].sort((a, b) => b.total - a.total).slice(0, 5);
    const maxTop = topSuppliers[0]?.total || 1;

    const upcoming = orders
      .filter((o) => ACTIVE_STATUSES.includes(o.status) && o.expected_delivery_date)
      .sort((a, b) => a.expected_delivery_date!.localeCompare(b.expected_delivery_date!))
      .slice(0, 5);

    return { active, totalSpent, monthSpent, inTransit: inTransit.length, deliveredCount: delivered.length, avgDeliveryDays, topSuppliers, maxTop, upcoming, late };
  }, [orders, currentMonth, lateDaysOf]);

  const comparison = useMemo(() => {
    const products = new Set<number>();
    const channels = new Set<string>();
    const bestByProduct = new Map<number, number>();
    for (const r of comparisonRows) {
      products.add(r.productId);
      if (r.channel && r.channel !== '—') channels.add(r.channel);
      const cur = bestByProduct.get(r.productId);
      if (cur === undefined || r.landedUnit < cur) bestByProduct.set(r.productId, r.landedUnit);
    }
    let savings = 0;
    for (const r of comparisonRows) {
      const best = bestByProduct.get(r.productId) ?? r.landedUnit;
      savings += Math.max(0, r.landedUnit - best);
    }
    return { products: products.size, channels: channels.size, savings };
  }, [comparisonRows]);

  const columns: GridColumn<PurchaseOrder>[] = useMemo(() => [
    {
      key: 'order_number',
      label: 'Compra',
      width: 120,
      sortable: true,
      sortValue: (o) => o.order_number || `#${o.id}`,
      render: (o) => (
        <span className="font-semibold text-primary-600 whitespace-nowrap">{o.order_number || `Compra #${o.id}`}</span>
      ),
    },
    {
      key: 'kind',
      label: 'Tipo',
      width: 120,
      sortable: true,
      sortValue: (o) => kindOf(o.kind).label,
      render: (o) => {
        const kind = kindOf(o.kind);
        return (
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${kind.badge}`}>
            <span className="w-3 h-3 flex items-center justify-center"><i className={kind.icon}></i></span>
            {kind.label}
          </span>
        );
      },
    },
    {
      key: 'supplier',
      label: 'Fornecedor',
      width: 200,
      sortable: true,
      sortValue: (o) => o.supplier?.name || '',
      render: (o) => (
        <div className="min-w-0">
          <p className="text-foreground-700 whitespace-nowrap truncate">{supplierDisplayName(o.supplier, o.supplier_id ? `#${o.supplier_id}` : null)}</p>
          <p className="text-[9px] text-foreground-400 whitespace-nowrap">{o.supplier ? `${o.supplier.country} · ${o.supplier.platform}` : 'rascunho'}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      width: 140,
      sortable: true,
      sortValue: (o) => labels[o.status] || o.status,
      render: (o) => (
        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${badgeOf(o.status)}`}>
          {labels[o.status] || o.status}
        </span>
      ),
    },
    {
      key: 'order_date',
      label: 'Data',
      width: 90,
      sortable: true,
      sortValue: (o) => o.order_date || '',
      render: (o) => (
        <span className="text-foreground-600 whitespace-nowrap">{o.order_date ? new Date(o.order_date + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}</span>
      ),
    },
    {
      key: 'expected_delivery_date',
      label: 'Previsão',
      width: 118,
      sortable: true,
      sortValue: (o) => o.expected_delivery_date || '',
      render: (o) => {
        const lateDays = lateDaysOf(o.status, o.expected_delivery_date);
        return (
          <div className="whitespace-nowrap">
            <span className={lateDays !== null ? 'text-red-600 font-semibold' : 'text-foreground-600'}>
              {o.expected_delivery_date ? new Date(o.expected_delivery_date + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}
            </span>
            {lateDays !== null && (
              <span className="ml-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-red-100 text-red-700">
                <i className="ri-alarm-warning-line text-[9px]"></i>
                {lateDays}d
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'items',
      label: 'Itens',
      width: 60,
      align: 'right',
      sortable: true,
      sortValue: (o) => o.items?.length || 0,
      render: (o) => <span className="tabular-nums text-foreground-700">{o.items?.length || 0}</span>,
    },
    {
      key: 'total_amount',
      label: 'Valor',
      width: 120,
      align: 'right',
      sortable: true,
      sortValue: (o) => o.total_amount,
      render: (o) => (
        <span className="tabular-nums font-semibold text-foreground-900 whitespace-nowrap">{formatCurrency(o.total_amount, o.currency)}</span>
      ),
    },
    {
      key: 'actions',
      label: '',
      width: 60,
      align: 'right',
      render: (o) => (
        <button
          onClick={(e) => { e.stopPropagation(); navigate(`/admin/purchase-orders/${o.id}`); }}
          className="w-7 h-7 inline-flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"
          title="Abrir compra"
        >
          <i className="ri-external-link-line text-sm"></i>
        </button>
      ),
    },
  ], [labels, badgeOf, navigate, kindOf, lateDaysOf]);

  const handleExport = () => {
    const rows = filtered.map((o) => ({
      Compra: o.order_number || `Compra #${o.id}`,
      Tipo: kindOf(o.kind).label,
      Fornecedor: supplierDisplayName(o.supplier, o.supplier_id ? `#${o.supplier_id}` : null),
      Status: labels[o.status] || o.status,
      'Data do pedido': o.order_date || '',
      'Previsão de entrega': o.expected_delivery_date || '',
      'Atraso (dias)': lateDaysOf(o.status, o.expected_delivery_date) ?? '',
      Itens: o.items?.length || 0,
      'Valor total': o.total_amount,
      Moeda: o.currency,
      Rastreio: o.tracking_number || '',
      Observações: o.notes || '',
    }));
    const stamp = new Date().toISOString().slice(0, 10);
    exportCsv(`compras-${stamp}.csv`, rows);
  };

  const chip = (active: boolean) =>
    `px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
      active
        ? 'bg-primary-500 text-background-50'
        : 'bg-background-50 border border-background-200/70 text-foreground-600 hover:bg-background-100'
    }`;

  const gridFilters = (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[9px] uppercase tracking-wide text-foreground-400 mr-0.5">Tipo</span>
        <button type="button" onClick={() => setKindFilter('todos')} className={chip(kindFilter === 'todos')}>Todos ({kindCounts.todos || 0})</button>
        {kinds.map((k) => (
          <button key={k.value} type="button" onClick={() => setKindFilter(k.value)} className={chip(kindFilter === k.value)}>
            {k.label} ({kindCounts[k.value] || 0})
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[9px] uppercase tracking-wide text-foreground-400 mr-0.5">Status</span>
        <button type="button" onClick={() => setStatusFilter('todos')} className={chip(statusFilter === 'todos')}>Todos</button>
        {statuses.filter((s) => (statusCounts[s.status_key] || 0) > 0).map((s) => (
          <button key={s.status_key} type="button" onClick={() => setStatusFilter(s.status_key)} className={chip(statusFilter === s.status_key)}>
            {s.label} ({statusCounts[s.status_key] || 0})
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[9px] uppercase tracking-wide text-foreground-400 mr-0.5">Fornecedor</span>
        <select
          value={supplierFilter}
          onChange={(e) => setSupplierFilter(e.target.value)}
          className="px-2.5 py-1 text-[11px] bg-background-50 border border-background-200/70 rounded-full text-foreground-700 focus:outline-none focus:border-primary-400 cursor-pointer max-w-[240px]"
        >
          <option value="todos">Todos os fornecedores</option>
          {supplierOptions.map((s) => (
            <option key={s.id} value={String(s.id)}>{s.name}</option>
          ))}
        </select>
        {(kindFilter !== 'todos' || statusFilter !== 'todos' || supplierFilter !== 'todos') && (
          <button
            type="button"
            onClick={() => { setKindFilter('todos'); setStatusFilter('todos'); setSupplierFilter('todos'); }}
            className="px-2.5 py-1 text-[11px] font-medium text-foreground-500 hover:text-foreground-800 whitespace-nowrap cursor-pointer"
          >
            Limpar filtros
          </button>
        )}
      </div>
    </div>
  );

  const gridToolbar = (
    <button
      type="button"
      onClick={handleExport}
      disabled={filtered.length === 0}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-foreground-700 border border-background-200/70 rounded-md hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
      title="Exportar as linhas filtradas em CSV"
    >
      <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-file-download-line"></i></span>
      Exportar CSV
    </button>
  );

  const dashboard = (
    <div className="space-y-6">
      {error && (
        <div className="px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
          <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
          {error}
          <button onClick={refetch} className="ml-auto px-3 py-1 bg-red-600 text-white text-xs rounded-md cursor-pointer whitespace-nowrap">Tentar Novamente</button>
        </div>
      )}

      {stats.late.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-5 h-5 flex items-center justify-center text-red-600"><i className="ri-alarm-warning-line"></i></span>
            <p className="text-sm font-semibold text-red-800">
              {stats.late.length} {stats.late.length === 1 ? 'compra atrasada' : 'compras atrasadas'}
            </p>
            <Link to="/admin/settings" className="ml-auto text-[11px] font-medium text-red-700 hover:underline whitespace-nowrap cursor-pointer">
              Configurar alertas
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {stats.late.slice(0, 6).map(({ order, days }) => (
              <button
                key={order.id}
                onClick={() => navigate(`/admin/purchase-orders/${order.id}`)}
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-background-50 border border-red-200 text-[11px] text-foreground-700 hover:bg-red-100 transition-colors cursor-pointer"
              >
                <span className="font-semibold whitespace-nowrap">{order.order_number || `Compra #${order.id}`}</span>
                <span className="text-foreground-400 whitespace-nowrap">{labels[order.status] || order.status}</span>
                <span className="font-semibold text-red-600 whitespace-nowrap">+{days}d</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400">Total em Compras</p>
            <span className="w-7 h-7 rounded-lg bg-secondary-100 flex items-center justify-center text-secondary-700"><i className="ri-bank-card-line text-sm"></i></span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900 whitespace-nowrap">{formatCurrency(stats.totalSpent, 'BRL')}</p>
          <p className="text-[11px] text-foreground-500 mt-1">acumulado em todas as compras</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400">Em Andamento</p>
            <span className="w-7 h-7 rounded-lg bg-accent-100 flex items-center justify-center text-accent-700"><i className="ri-timer-line text-sm"></i></span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900">{stats.active.length}</p>
          <p className="text-[11px] text-foreground-500 mt-1">compras ativas ({stats.inTransit} em trânsito)</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400">Gasto no Mês</p>
            <span className="w-7 h-7 rounded-lg bg-primary-100 flex items-center justify-center text-primary-700"><i className="ri-calendar-line text-sm"></i></span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900 whitespace-nowrap">{formatCurrency(stats.monthSpent, 'BRL')}</p>
          <p className="text-[11px] text-foreground-500 mt-1">compras de {now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400">Entregues / Atrasadas</p>
            <span className="w-7 h-7 rounded-lg bg-green-100 flex items-center justify-center text-green-700"><i className="ri-truck-line text-sm"></i></span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900">{stats.deliveredCount} <span className="text-base font-medium text-foreground-400">·</span> <span className={stats.late.length > 0 ? 'text-red-600' : ''}>{stats.late.length}</span></p>
          <p className="text-[11px] text-foreground-500 mt-1">prazo médio de {stats.avgDeliveryDays} dias</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-7 h-7 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center"><i className="ri-bar-chart-2-line text-sm"></i></span>
            <h2 className="font-heading font-semibold text-foreground-900 text-sm">Gastos por Fornecedor</h2>
          </div>
          {stats.topSuppliers.length === 0 ? (
            <p className="text-sm text-foreground-500 py-8 text-center">Nenhum gasto registrado ainda.</p>
          ) : (
            <div className="space-y-4">
              {stats.topSuppliers.map((s) => (
                <div key={s.name}>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-medium text-foreground-700 truncate">{s.name}</p>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-foreground-500">{s.count} {s.count === 1 ? 'compra' : 'compras'}</span>
                      <span className="font-semibold text-foreground-800 whitespace-nowrap">{formatCurrency(s.total, 'BRL')}</span>
                    </div>
                  </div>
                  <div className="h-2 bg-background-100 rounded-full overflow-hidden">
                    <div className="h-full bg-primary-500 rounded-full" style={{ width: `${Math.round((s.total / stats.maxTop) * 100)}%` }}></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-7 h-7 rounded-lg bg-accent-100 text-accent-700 flex items-center justify-center"><i className="ri-alarm-line text-sm"></i></span>
            <h2 className="font-heading font-semibold text-foreground-900 text-sm">Lembretes · próximas entregas</h2>
          </div>
          {stats.upcoming.length === 0 ? (
            <p className="text-sm text-foreground-500 py-8 text-center">Nenhuma previsão de entrega.</p>
          ) : (
            <div className="space-y-3">
              {stats.upcoming.map((o) => (
                <button key={o.id} onClick={() => navigate(`/admin/purchase-orders/${o.id}`)} className="w-full flex items-center justify-between gap-3 p-2.5 rounded-lg hover:bg-background-100 transition-colors cursor-pointer text-left">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground-800 truncate">{o.order_number || `Compra #${o.id}`}</p>
                    <p className="text-[10px] text-foreground-400 truncate">{supplierDisplayName(o.supplier, null)}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs font-semibold text-primary-600 whitespace-nowrap">{new Date(o.expected_delivery_date + 'T00:00:00').toLocaleDateString('pt-BR')}</p>
                    <span className={`inline-flex px-1.5 py-0.5 rounded-full text-[9px] font-semibold ${badgeOf(o.status)}`}>{labels[o.status] || o.status}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-secondary-100 text-secondary-700 flex items-center justify-center"><i className="ri-scales-3-line text-sm"></i></span>
            <div>
              <h2 className="font-heading font-semibold text-foreground-900 text-sm">Comparação de compras</h2>
              <p className="text-[11px] text-foreground-500">Custo aterrado por produto entre os canais de compra</p>
            </div>
          </div>
          <Link to="/admin/suppliers/compare" className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-600 hover:text-primary-700 whitespace-nowrap cursor-pointer">
            Abrir comparador
            <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-arrow-right-line"></i></span>
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg bg-background-100/60 px-4 py-3">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400">Produtos comparados</p>
            <p className="font-heading font-bold text-xl text-foreground-900 mt-0.5">{comparison.products}</p>
          </div>
          <div className="rounded-lg bg-background-100/60 px-4 py-3">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400">Canais analisados</p>
            <p className="font-heading font-bold text-xl text-foreground-900 mt-0.5">{comparison.channels}</p>
          </div>
          <div className="rounded-lg bg-background-100/60 px-4 py-3">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400">Economia possível</p>
            <p className="font-heading font-bold text-xl text-green-700 mt-0.5 whitespace-nowrap">{formatCurrency(comparison.savings, 'BRL')}</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <AdminLayout>
      <SectionShell
        title={isGrid ? 'Compras' : 'Lembretes de Compras'}
        subtitle={isGrid
          ? 'Tabela única: compras, importações, dropshipping e fabricação no mesmo lugar'
          : 'Visão geral de gastos, fornecedores, atrasos e próximas entregas'}
        view={view}
        hideViewTabs
        actions={
          <>
            <button onClick={refetch} className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-refresh-line"></i></span>
              Atualizar
            </button>
            <Link to="/admin/purchase-orders/new" className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
              Nova Compra
            </Link>
          </>
        }
        dashboard={dashboard}
        grid={
          <Grid
            columns={columns}
            rows={filtered}
            rowKey={(o) => o.id}
            density="compact"
            loading={loading}
            maxHeight={640}
            searchPlaceholder="Buscar compra, fornecedor ou observação..."
            searchKeys={(o) => [o.order_number || `Compra #${o.id}`, o.supplier?.name || '', o.notes || '']}
            initialSort={{ key: 'order_date', direction: 'desc' }}
            emptyMessage="Nenhuma compra encontrada"
            emptyHint="Ajuste os filtros ou crie uma nova compra."
            filters={gridFilters}
            toolbar={gridToolbar}
            footer={<span>{filtered.length} de {orders.length} compras</span>}
            onEditRow={() => undefined}
            editTitle={(o) => `Editar ${o.order_number || `Compra #${o.id}`}`}
            editWidth="max-w-4xl"
            renderEdit={(o, close) => (
              <PurchaseOrderFormSection
                suppliers={suppliers}
                initial={o}
                submitLabel="Salvar compra"
                onSave={(payload) => updateOrderFull(o.id, payload)}
                onSaved={close}
              />
            )}
          />
        }
      />
    </AdminLayout>
  );
}