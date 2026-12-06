import { useEffect } from 'react';
import AdminLayout from '@/components/feature/AdminLayout';
import { useSalesChannels } from '@/hooks/useSalesChannels';
import { useSyncHistory } from '@/hooks/useSyncHistory';
import HistoryGrid from './components/HistoryGrid';

export default function AdminChannelHistory() {
  const { load: loadChannels } = useSalesChannels();
  const { history, loading: historyLoading, error, load: loadHistory } = useSyncHistory();

  useEffect(() => {
    loadChannels();
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 max-w-7xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">
              Histórico de Sincronização
            </h1>
            <p className="text-sm text-foreground-500">
              Cada sincronização em uma Grade com a informação separada: canal, ação, tabela afetada e quanto foi / quanto falta.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              loadChannels();
              loadHistory();
            }}
            disabled={historyLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <span className={`w-4 h-4 flex items-center justify-center ${historyLoading ? 'animate-spin' : ''}`}>
              <i className={historyLoading ? 'ri-loader-4-line' : 'ri-refresh-line'}></i>
            </span>
            Atualizar
          </button>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2 px-3 py-2.5 rounded-lg text-sm bg-red-50 text-red-700 border border-red-200">
            <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
              <i className="ri-error-warning-line"></i>
            </span>
            <span className="flex-1 leading-relaxed">{error}</span>
            <button
              type="button"
              onClick={() => loadHistory()}
              className="text-red-500 hover:text-red-700 cursor-pointer flex-shrink-0"
              title="Tentar novamente"
            >
              <i className="ri-refresh-line"></i>
            </button>
          </div>
        )}

        {/* Grade do Histórico */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="w-7 h-7 rounded-lg bg-secondary-100 flex items-center justify-center flex-shrink-0">
              <i className="ri-history-line text-secondary-700 text-sm"></i>
            </span>
            <div>
              <h2 className="font-heading font-semibold text-foreground-900 text-sm md:text-base">Histórico de sincronizações</h2>
              <p className="text-[11px] text-foreground-400">
                Filtre por Tabela afetada (Produtos, Categorias, Inbox, Contatos, Pedidos) no cabeçalho da Grade.
              </p>
            </div>
          </div>
          <HistoryGrid rows={history} loading={historyLoading} />
        </div>
      </div>
    </AdminLayout>
  );
}