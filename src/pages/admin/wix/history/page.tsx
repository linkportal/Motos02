import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import DataTable, { type Column } from '@/components/feature/DataTable';
import { refColumn } from '@/components/feature/RefColumn';
import { useWixProductSync, type SyncHistoryRow } from '@/hooks/useWixProductSync';

const STATUS_LABELS: Record<string, string> = {
  success: 'Sucesso',
  partial: 'Parcial',
  error: 'Falha',
};

const STATUS_COLORS: Record<string, string> = {
  success: 'bg-green-100 text-green-700',
  partial: 'bg-yellow-100 text-yellow-700',
  error: 'bg-red-100 text-red-700',
};

const SOURCE_LABELS: Record<string, string> = {
  manual: 'Manual',
  automatic: 'Automática',
};

function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function scopeLabel(scope: string): string {
  if (scope === 'all') return 'Todos os produtos';
  if (scope === 'automatic') return 'Automáticos';
  if (scope.startsWith('product:')) return `Produto #${scope.slice('product:'.length)}`;
  return scope;
}

export default function AdminWixSyncHistory() {
  const { history, historyLoading, error, loadHistory } = useWixProductSync();

  useEffect(() => {
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totals = useMemo(
    () =>
      history.reduce(
        (acc, h) => ({
          runs: acc.runs + 1,
          inserted: acc.inserted + (h.inserted || 0),
          updated: acc.updated + (h.updated || 0),
          pushed: acc.pushed + (h.pushed || 0),
          failed: acc.failed + (h.failed || 0),
        }),
        { runs: 0, inserted: 0, updated: 0, pushed: 0, failed: 0 }
      ),
    [history]
  );

  const columns: Column<SyncHistoryRow>[] = [
    refColumn<SyncHistoryRow>((h) => h.id),
    {
      key: 'created_at',
      label: 'Data',
      sortable: true,
      sortValue: (h) => new Date(h.created_at).getTime(),
      render: (h) => (
        <span className="text-sm text-foreground-700 whitespace-nowrap">{formatDate(h.created_at)}</span>
      ),
    },
    {
      key: 'source',
      label: 'Origem',
      sortable: true,
      sortValue: (h) => SOURCE_LABELS[h.source] || h.source,
      render: (h) => (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground-600 whitespace-nowrap">
          <span className="w-4 h-4 flex items-center justify-center">
            <i className={h.source === 'automatic' ? 'ri-refresh-line text-secondary-500' : 'ri-hand-coin-line text-primary-500'}></i>
          </span>
          {SOURCE_LABELS[h.source] || h.source}
        </span>
      ),
    },
    {
      key: 'scope',
      label: 'Escopo',
      sortable: true,
      sortValue: (h) => scopeLabel(h.scope),
      render: (h) => <span className="text-sm text-foreground-600 whitespace-nowrap">{scopeLabel(h.scope)}</span>,
    },
    {
      key: 'inserted',
      label: 'Novos',
      sortable: true,
      sortValue: (h) => h.inserted || 0,
      align: 'center',
      render: (h) => <span className="text-sm font-medium text-foreground-900">{h.inserted || 0}</span>,
    },
    {
      key: 'updated',
      label: 'Atualizados',
      sortable: true,
      sortValue: (h) => h.updated || 0,
      align: 'center',
      render: (h) => <span className="text-sm font-medium text-foreground-900">{h.updated || 0}</span>,
    },
    {
      key: 'pushed',
      label: 'Enviados',
      sortable: true,
      sortValue: (h) => h.pushed || 0,
      align: 'center',
      render: (h) => <span className="text-sm font-medium text-foreground-900">{h.pushed || 0}</span>,
    },
    {
      key: 'failed',
      label: 'Falhas',
      sortable: true,
      sortValue: (h) => h.failed || 0,
      align: 'center',
      render: (h) => (
        <span className={`text-sm font-medium ${h.failed ? 'text-red-600' : 'text-foreground-500'}`}>
          {h.failed || 0}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      sortValue: (h) => STATUS_LABELS[h.status] || h.status,
      render: (h) => (
        <span
          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
            STATUS_COLORS[h.status] || 'bg-background-100 text-foreground-500'
          }`}
        >
          {STATUS_LABELS[h.status] || h.status}
        </span>
      ),
    },
    {
      key: 'message',
      label: 'Detalhe',
      render: (h) => (
        <span className="text-xs text-foreground-500 line-clamp-1" title={h.message || ''}>
          {h.message || '—'}
        </span>
      ),
    },
  ];

  return (
    <AdminLayout>
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link
                to="/admin/channels"
                className="inline-flex items-center gap-1 text-xs font-medium text-foreground-500 hover:text-primary-600 transition-colors cursor-pointer"
              >
                <span className="w-4 h-4 flex items-center justify-center">
                  <i className="ri-arrow-left-line"></i>
                </span>
                Canais
              </Link>
            </div>
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">
              Histórico de Sincronizações
            </h1>
            <p className="text-sm text-foreground-500">
              Acompanhe cada sincronização com o Wix: quando aconteceu, o que mudou e o que falhou.
            </p>
          </div>
          <button
            onClick={() => loadHistory()}
            disabled={historyLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className={`w-4 h-4 flex items-center justify-center ${historyLoading ? 'animate-spin' : ''}`}>
              <i className="ri-refresh-line"></i>
            </span>
            Atualizar
          </button>
        </div>

        {/* Resumo */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
          <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">Sincronizações</p>
            <p className="text-xl font-bold text-foreground-900">{totals.runs}</p>
          </div>
          <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">Novos do Wix</p>
            <p className="text-xl font-bold text-primary-600">{totals.inserted}</p>
          </div>
          <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">Atualizados</p>
            <p className="text-xl font-bold text-secondary-600">{totals.updated}</p>
          </div>
          <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">Enviados ao Wix</p>
            <p className="text-xl font-bold text-accent-600">{totals.pushed}</p>
          </div>
          <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">Falhas</p>
            <p className={`text-xl font-bold ${totals.failed > 0 ? 'text-red-600' : 'text-foreground-900'}`}>
              {totals.failed}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-accent-50 border border-accent-200 rounded-lg p-3 flex items-start gap-3">
            <span className="w-4 h-4 flex items-center justify-center mt-0.5 flex-shrink-0">
              <i className="ri-error-warning-line text-accent-600"></i>
            </span>
            <div className="flex-1">
              <p className="text-xs text-accent-700">{error}</p>
            </div>
            <button onClick={() => loadHistory()} className="text-accent-500 hover:text-accent-700 cursor-pointer">
              <i className="ri-refresh-line"></i>
            </button>
          </div>
        )}

        {historyLoading ? (
          <div className="text-center py-20">
            <span className="w-10 h-10 flex items-center justify-center mx-auto mb-3">
              <i className="ri-loader-4-line text-2xl text-foreground-400 animate-spin"></i>
            </span>
            <p className="text-sm text-foreground-500">Carregando histórico...</p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={history}
            rowKey={(h) => h.id}
            searchKeys={(h) => [scopeLabel(h.scope), SOURCE_LABELS[h.source] || h.source, h.message || '']}
            searchPlaceholder="Buscar no histórico..."
            emptyMessage="Nenhuma sincronização registrada ainda"
          />
        )}
      </div>
    </AdminLayout>
  );
}