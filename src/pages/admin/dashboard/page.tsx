import { Link } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import DataTable, { type Column } from '@/components/feature/DataTable';
import { usePurchaseOrders, formatCurrency } from '@/hooks/usePurchaseOrders';
import { usePurchaseStatuses, STATUS_DOT_CLASSES } from '@/hooks/usePurchaseStatuses';
import type { PurchaseOrder } from '@/hooks/usePurchaseOrders';
import { refColumn } from '@/components/feature/RefColumn';
import { useSuppliers } from '@/hooks/useSuppliers';
import SalesOverview from './components/SalesOverview';

export default function AdminDashboard() {
  const { orders, loading } = usePurchaseOrders();
  const { statuses: purchaseStatuses, labels, badgeOf, colorOf } = usePurchaseStatuses();
  const { suppliers } = useSuppliers();

  const activeOrders = orders.filter((o) => !['entregue', 'cancelada'].includes(o.status));
  const inTransit = orders.filter((o) => ['em_transito', 'chegou_porto', 'na_alfandega', 'liberada', 'transporte_nacional'].includes(o.status));
  const totalInvested = orders.reduce((s, o) => s + o.total_amount, 0);
  const pendingDelivery = orders.filter((o) => ['enviada', 'confirmada', 'em_producao', 'em_transito'].includes(o.status));

  const recentColumns: Column<PurchaseOrder>[] = [
    refColumn<PurchaseOrder>((o) => o.id),
    {
      key: 'order_number',
      label: 'OC',
      sortable: true,
      sortValue: (o) => o.order_number || `OC #${o.id}`,
      render: (o) => (
        <Link to={`/admin/purchase-orders/${o.id}`} className="text-sm font-semibold text-primary-600 hover:underline whitespace-nowrap cursor-pointer">
          {o.order_number || `OC #${o.id}`}
        </Link>
      ),
    },
    {
      key: 'supplier',
      label: 'Fornecedor',
      sortable: true,
      sortValue: (o) => o.supplier?.name || `Fornecedor #${o.supplier_id}`,
      render: (o) => (
        <div>
          <p className="text-sm text-foreground-700 whitespace-nowrap">{o.supplier?.name || `Fornecedor #${o.supplier_id}`}</p>
          <p className="text-[10px] text-foreground-400">{o.supplier?.country}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      sortValue: (o) => labels[o.status] || o.status,
      render: (o) => (
        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${badgeOf(o.status)}`}>
          {labels[o.status] || o.status}
        </span>
      ),
    },
    {
      key: 'total_amount',
      label: 'Valor',
      sortable: true,
      sortValue: (o) => o.total_amount,
      align: 'right',
      render: (o) => <p className="text-sm font-semibold text-foreground-800 whitespace-nowrap">{formatCurrency(o.total_amount, o.currency)}</p>,
    },
  ];

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-96">
          <span className="w-10 h-10 flex items-center justify-center">
            <i className="ri-loader-4-line text-2xl text-foreground-400 animate-spin"></i>
          </span>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl">
        <div className="mb-8">
          <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">Dashboard</h1>
          <p className="text-sm text-foreground-500">Acompanhe suas vendas e as operações de compras e importação</p>
        </div>

        <SalesOverview />

        {/* KPIs de Compras */}
        <h2 className="font-heading font-bold text-xl text-foreground-900 mb-4">Operações de Compra</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
                <i className="ri-file-list-3-line text-primary-600 text-lg"></i>
              </span>
            </div>
            <p className="font-heading font-bold text-2xl text-foreground-900">{activeOrders.length}</p>
            <p className="text-xs text-foreground-500">Ordens Ativas</p>
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="w-10 h-10 rounded-lg bg-accent-100 flex items-center justify-center">
                <i className="ri-ship-line text-accent-600 text-lg"></i>
              </span>
            </div>
            <p className="font-heading font-bold text-2xl text-foreground-900">{inTransit.length}</p>
            <p className="text-xs text-foreground-500">Em Trânsito / Importação</p>
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="w-10 h-10 rounded-lg bg-secondary-100 flex items-center justify-center">
                <i className="ri-money-dollar-circle-line text-secondary-600 text-lg"></i>
              </span>
            </div>
            <p className="font-heading font-bold text-2xl text-foreground-900">
              {totalInvested.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}
            </p>
            <p className="text-xs text-foreground-500">Total Investido (estimado)</p>
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                <i className="ri-team-line text-green-600 text-lg"></i>
              </span>
            </div>
            <p className="font-heading font-bold text-2xl text-foreground-900">{suppliers.length}</p>
            <p className="text-xs text-foreground-500">Fornecedores Ativos</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Orders */}
          <div className="lg:col-span-2 bg-background-50 border border-background-200/70 rounded-lg">
            <div className="flex items-center justify-between px-5 py-4 border-b border-background-100">
              <h2 className="font-heading font-semibold text-foreground-900 text-sm">Compras Recentes</h2>
              <Link
                to="/admin/purchasing?view=grid"
                className="text-xs font-medium text-primary-600 hover:text-primary-700 whitespace-nowrap cursor-pointer"
              >
                Ver Todas
              </Link>
            </div>
            <DataTable
              columns={recentColumns}
              rows={orders.slice(0, 8)}
              rowKey={(o) => o.id}
              searchable={false}
              emptyMessage="Nenhuma ordem de compra"
              initialSort={{ key: 'order_number', direction: 'asc' }}
            />
          </div>

          {/* Status Overview */}
          <div className="bg-background-50 border border-background-200/70 rounded-lg">
            <div className="px-5 py-4 border-b border-background-100">
              <h2 className="font-heading font-semibold text-foreground-900 text-sm">Status das Compras</h2>
            </div>
            <div className="p-5 space-y-3">
              {purchaseStatuses.map((s) => {
                const status = s.status_key;
                const count = orders.filter((o) => o.status === status).length;
                if (count === 0) return null;
                return (
                  <div key={status} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${STATUS_DOT_CLASSES[colorOf(status)] || 'bg-primary-500'}`}></span>
                      <span className="text-xs text-foreground-600 whitespace-nowrap">{labels[status] || status}</span>
                    </div>
                    <span className="text-xs font-semibold text-foreground-800">{count}</span>
                  </div>
                );
              })}

              {pendingDelivery.length > 0 && (
                <div className="mt-4 pt-4 border-t border-background-100">
                  <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-2">Próximas Entregas</p>
                  {pendingDelivery.slice(0, 3).map((o) => (
                    <div key={o.id} className="flex items-center justify-between py-1.5">
                      <span className="text-xs text-foreground-600 truncate">{o.order_number}</span>
                      <span className="text-[10px] text-foreground-400 whitespace-nowrap">
                        {o.expected_delivery_date
                          ? new Date(o.expected_delivery_date + 'T00:00:00').toLocaleDateString('pt-BR')
                          : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link
            to="/admin/purchase-orders/new"
            className="flex items-center gap-3 p-4 bg-background-50 border border-background-200/70 rounded-lg hover:border-primary-300 transition-colors cursor-pointer group"
          >
            <span className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center group-hover:bg-primary-200 transition-colors">
              <i className="ri-add-line text-primary-600 text-lg"></i>
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground-800">Nova Compra</p>
              <p className="text-xs text-foreground-500">Criar compra para fornecedor</p>
            </div>
          </Link>
          <Link
            to="/admin/suppliers"
            className="flex items-center gap-3 p-4 bg-background-50 border border-background-200/70 rounded-lg hover:border-secondary-300 transition-colors cursor-pointer group"
          >
            <span className="w-10 h-10 rounded-lg bg-secondary-100 flex items-center justify-center group-hover:bg-secondary-200 transition-colors">
              <i className="ri-user-add-line text-secondary-600 text-lg"></i>
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground-800">Gerenciar Fornecedores</p>
              <p className="text-xs text-foreground-500">Cadastrar, editar, avaliar</p>
            </div>
          </Link>
          <Link
            to="/admin/purchasing?view=grid"
            className="flex items-center gap-3 p-4 bg-background-50 border border-background-200/70 rounded-lg hover:border-accent-300 transition-colors cursor-pointer group"
          >
            <span className="w-10 h-10 rounded-lg bg-accent-100 flex items-center justify-center group-hover:bg-accent-200 transition-colors">
              <i className="ri-ship-line text-accent-600 text-lg"></i>
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground-800">Acompanhar Compras</p>
              <p className="text-xs text-foreground-500">Compras, cargas e alfândega</p>
            </div>
          </Link>
          <Link
            to="/admin/finance"
            className="flex items-center gap-3 p-4 bg-background-50 border border-background-200/70 rounded-lg hover:border-primary-300 transition-colors cursor-pointer group"
          >
            <span className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center group-hover:bg-primary-200 transition-colors">
              <i className="ri-bank-card-line text-primary-600 text-lg"></i>
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground-800">Módulo Financeiro</p>
              <p className="text-xs text-foreground-500">Contas a receber/pagar, bancos</p>
            </div>
          </Link>
        </div>
      </div>
    </AdminLayout>
  );
}