import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell, { type SectionView } from '@/components/feature/SectionShell';
import DataTable, { type Column } from '@/components/feature/DataTable';
import useFitHeight from '@/hooks/useFitHeight';
import { refColumn } from '@/components/feature/RefColumn';
import { STAGE_COLOR_CLASSES, formatBRL, type CrmDeal } from '@/types/crm';
import { useCrmPipeline, type DealInput } from '@/hooks/useCrmPipeline';
import { useCrmContacts } from '@/hooks/useCrm';
import DealFormModal from '@/pages/admin/crm/components/DealFormModal';
import StageManager from '@/pages/admin/crm/components/StageManager';

function formatShortDate(dateStr: string | null): string {
  if (!dateStr) return '';
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

function formatFullDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function AdminCrmPipeline() {
  const {
    stages, deals, loading, error, refetch,
    addStage, updateStage, moveStage, deleteStage,
    addDeal, updateDeal, moveDeal, deleteDeal,
  } = useCrmPipeline();
  const { contacts } = useCrmContacts();

  const [dealModal, setDealModal] = useState<{ open: boolean; deal: CrmDeal | null; defaultStage?: number }>({ open: false, deal: null });
  const [stageManagerOpen, setStageManagerOpen] = useState(false);
  const [deleteDealId, setDeleteDealId] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const view: SectionView = searchParams.get('view') === 'grid' ? 'grid' : 'dashboard';
  const setView = (v: SectionView) => setSearchParams(v === 'grid' ? { view: 'grid' } : {});
  const [boardMode, setBoardMode] = useState<'table' | 'card'>('table');
  // Mesma moldura de altura do grid: o quadro também rola dentro da caixa.
  const { scrollRef: boardRef, height: boardHeight } = useFitHeight<HTMLDivElement, HTMLDivElement>(240);

  const sortedStages = useMemo(() => [...stages].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)), [stages]);

  const dealsByStage = useMemo(() => {
    const map = new Map<number, CrmDeal[]>();
    for (const d of deals) {
      if (!map.has(d.stage_id)) map.set(d.stage_id, []);
      map.get(d.stage_id)!.push(d);
    }
    return map;
  }, [deals]);

  const stageName = (stageId: number) => sortedStages.find((s) => s.id === stageId)?.name || '—';
  const stageColor = (stageId: number) => sortedStages.find((s) => s.id === stageId)?.color || '';

  const getAdjacentStage = (stageId: number, direction: -1 | 1) => {
    const index = sortedStages.findIndex((s) => s.id === stageId);
    if (index < 0) return undefined;
    return sortedStages[index + direction];
  };

  const handleSaveDeal = async (input: DealInput) => {
    if (dealModal.deal) {
      await updateDeal(dealModal.deal.id, input);
      setStatusMsg({ type: 'success', text: 'Oportunidade atualizada!' });
    } else {
      await addDeal(input);
      setStatusMsg({ type: 'success', text: 'Oportunidade criada!' });
    }
  };

  const handleDeleteDeal = async () => {
    if (deleteDealId === null) return;
    try {
      await deleteDeal(deleteDealId);
      setStatusMsg({ type: 'success', text: 'Oportunidade removida.' });
      setDeleteDealId(null);
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao remover.' });
    }
  };

  const handleMoveDeal = async (deal: CrmDeal, direction: -1 | 1) => {
    const adjacent = getAdjacentStage(deal.stage_id, direction);
    if (!adjacent) return;
    try {
      await moveDeal(deal.id, adjacent.id);
    } catch {
      // ignore
    }
  };

  const totalValue = (stageId: number) => (dealsByStage.get(stageId) || []).reduce((s, d) => s + (d.value || 0), 0);
  const funnelValue = deals.reduce((s, d) => s + (d.value || 0), 0);

  const columns: Column<CrmDeal>[] = [
    refColumn<CrmDeal>((d) => d.id),
    {
      key: 'title',
      label: 'Oportunidade',
      sortable: true,
      sortValue: (d) => d.title,
      render: (d) => <span className="text-sm font-medium text-foreground-800 whitespace-nowrap">{d.title}</span>,
    },
    {
      key: 'contact',
      label: 'Contato',
      sortable: true,
      sortValue: (d) => d.contact?.name || '',
      render: (d) => <span className="text-xs text-foreground-600 whitespace-nowrap">{d.contact?.name || 'Contato removido'}</span>,
    },
    {
      key: 'stage',
      label: 'Etapa',
      sortable: true,
      sortValue: (d) => stageName(d.stage_id),
      render: (d) => (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${STAGE_COLOR_CLASSES[stageColor(d.stage_id)] || 'bg-foreground-300'}`}></span>
          <span className="text-xs text-foreground-600">{stageName(d.stage_id)}</span>
        </span>
      ),
    },
    {
      key: 'value',
      label: 'Valor',
      align: 'right',
      sortable: true,
      sortValue: (d) => d.value || 0,
      render: (d) => <span className="text-sm font-semibold text-foreground-900 tabular-nums whitespace-nowrap">{formatBRL(d.value)}</span>,
    },
    {
      key: 'expected_close_date',
      label: 'Fechamento',
      sortable: true,
      sortValue: (d) => (d.expected_close_date ? new Date(d.expected_close_date + 'T00:00:00').getTime() : 0),
      render: (d) => <span className="text-xs text-foreground-600 whitespace-nowrap">{formatFullDate(d.expected_close_date)}</span>,
    },
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (d) => (
        <div className="flex items-center justify-end gap-1.5">
          <button onClick={() => setDealModal({ open: true, deal: d })} className="w-8 h-8 rounded-lg hover:bg-background-200 flex items-center justify-center transition-colors cursor-pointer" title="Editar">
            <i className="ri-pencil-line text-foreground-500 text-sm"></i>
          </button>
          <button onClick={() => setDeleteDealId(d.id)} className="w-8 h-8 rounded-lg hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer" title="Remover">
            <i className="ri-delete-bin-line text-foreground-400 hover:text-red-500 text-sm"></i>
          </button>
        </div>
      ),
    },
  ];

  const pipelineDashboard = (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-4 flex items-center gap-3">
          <span className="w-11 h-11 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center"><i className="ri-stack-line"></i></span>
          <span className="min-w-0">
            <span className="block text-xs text-foreground-500">Oportunidades Abertas</span>
            <span className="block font-heading font-bold text-lg text-foreground-900">{deals.length}</span>
          </span>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-4 flex items-center gap-3">
          <span className="w-11 h-11 rounded-lg bg-accent-100 text-accent-700 flex items-center justify-center"><i className="ri-money-dollar-circle-line"></i></span>
          <span className="min-w-0">
            <span className="block text-xs text-foreground-500">Valor Total no Funil</span>
            <span className="block font-heading font-bold text-lg text-foreground-900 whitespace-nowrap">{formatBRL(funnelValue)}</span>
          </span>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-4 flex items-center gap-3">
          <span className="w-11 h-11 rounded-lg bg-secondary-100 text-secondary-700 flex items-center justify-center"><i className="ri-contacts-book-line"></i></span>
          <span className="min-w-0">
            <span className="block text-xs text-foreground-500">Contatos Disponíveis</span>
            <span className="block font-heading font-bold text-lg text-foreground-900">{contacts.length}</span>
          </span>
        </div>
      </div>

      <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-7 h-7 rounded-lg bg-secondary-100 text-secondary-700 flex items-center justify-center"><i className="ri-bar-chart-2-line text-sm"></i></span>
          <h2 className="font-heading font-semibold text-foreground-900 text-sm">Resumo por etapa do funil</h2>
        </div>
        {sortedStages.length === 0 ? (
          <p className="text-sm text-foreground-500 py-6 text-center">Nenhuma etapa configurada ainda.</p>
        ) : (
          <div className="space-y-2">
            {sortedStages.map((s) => {
              const count = (dealsByStage.get(s.id) || []).length;
              return (
                <div key={s.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-background-100">
                  <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${STAGE_COLOR_CLASSES[s.color] || 'bg-foreground-300'}`}></span>
                  <span className="text-sm font-medium text-foreground-800 flex-1 min-w-0 truncate">{s.name}</span>
                  <span className="text-xs text-foreground-500 whitespace-nowrap">{count} oport.</span>
                  <span className="text-sm font-semibold text-foreground-900 tabular-nums whitespace-nowrap">{formatBRL(totalValue(s.id))}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  const boardToggle = (
    <div className="inline-flex items-center bg-background-100 rounded-full p-1">
      <button
        type="button"
        onClick={() => setBoardMode('table')}
        className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
          boardMode === 'table' ? 'bg-background-50 text-primary-700 shadow-sm' : 'text-foreground-500 hover:text-foreground-700'
        }`}
      >
        <span className="w-4 h-4 flex items-center justify-center"><i className="ri-table-line"></i></span>
        Tabela
      </button>
      <button
        type="button"
        onClick={() => setBoardMode('card')}
        className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
          boardMode === 'card' ? 'bg-background-50 text-primary-700 shadow-sm' : 'text-foreground-500 hover:text-foreground-700'
        }`}
      >
        <span className="w-4 h-4 flex items-center justify-center"><i className="ri-layout-grid-line"></i></span>
        Cartão
      </button>
    </div>
  );

  const kanban = (
    <div
      ref={boardRef}
      className="flex gap-3 overflow-auto pb-2 items-start"
      style={{ height: boardHeight ?? undefined, maxHeight: boardHeight ?? undefined }}
    >
      {sortedStages.map((stage) => {
        const stageDeals = dealsByStage.get(stage.id) || [];
        return (
          <div key={stage.id} className="w-72 flex-shrink-0 bg-background-100 rounded-lg">
            <div className="px-4 py-3 border-b border-background-200/60 flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${STAGE_COLOR_CLASSES[stage.color] || 'bg-foreground-300'}`}></span>
              <p className="text-sm font-semibold text-foreground-800 truncate">{stage.name}</p>
              <span className="ml-auto px-1.5 py-0.5 rounded-full bg-background-50 text-[10px] font-semibold text-foreground-500 whitespace-nowrap">{stageDeals.length}</span>
            </div>
            <div className="px-4 py-2 border-b border-background-200/60">
              <p className="text-xs text-foreground-500 whitespace-nowrap">
                Total: <span className="font-semibold text-foreground-800">{formatBRL(totalValue(stage.id))}</span>
              </p>
            </div>

            <div className="p-3 space-y-2.5 min-h-[120px]">
              {stageDeals.map((deal) => (
                <div
                  key={deal.id}
                  onClick={() => setDealModal({ open: true, deal })}
                  className="bg-background-50 border border-background-200/70 rounded-lg p-3 cursor-pointer hover:border-primary-300 transition-colors"
                >
                  <p className="text-sm font-semibold text-foreground-800 mb-1">{deal.title}</p>
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-user-line text-foreground-400 text-xs"></i></span>
                    <p className="text-xs text-foreground-500 truncate">{deal.contact?.name || 'Contato removido'}</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-foreground-900 whitespace-nowrap">{formatBRL(deal.value)}</span>
                      {deal.expected_close_date && (
                        <span className="text-[10px] text-foreground-400 flex items-center gap-0.5 whitespace-nowrap">
                          <span className="w-3 h-3 flex items-center justify-center"><i className="ri-calendar-line"></i></span>
                          {formatShortDate(deal.expected_close_date)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleMoveDeal(deal, -1)}
                        disabled={!getAdjacentStage(deal.stage_id, -1)}
                        className="w-6 h-6 flex items-center justify-center rounded hover:bg-background-200 disabled:opacity-30 cursor-pointer"
                        title="Mover para etapa anterior"
                      >
                        <i className="ri-arrow-left-s-line text-foreground-500"></i>
                      </button>
                      <button
                        onClick={() => handleMoveDeal(deal, 1)}
                        disabled={!getAdjacentStage(deal.stage_id, 1)}
                        className="w-6 h-6 flex items-center justify-center rounded hover:bg-background-200 disabled:opacity-30 cursor-pointer"
                        title="Mover para próxima etapa"
                      >
                        <i className="ri-arrow-right-s-line text-foreground-500"></i>
                      </button>
                      <button
                        onClick={() => setDeleteDealId(deal.id)}
                        className="w-6 h-6 flex items-center justify-center rounded hover:bg-red-50 text-foreground-400 hover:text-red-500 cursor-pointer"
                        title="Excluir"
                      >
                        <i className="ri-delete-bin-line text-xs"></i>
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {stageDeals.length === 0 && (
                <button
                  onClick={() => setDealModal({ open: true, deal: null, defaultStage: stage.id })}
                  className="w-full py-6 rounded-lg border border-dashed border-background-300 text-xs text-foreground-400 hover:text-primary-600 hover:border-primary-300 transition-colors cursor-pointer"
                >
                  <span className="w-4 h-4 inline-flex items-center justify-center mr-1"><i className="ri-add-line"></i></span>
                  Adicionar oportunidade
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <AdminLayout>
      <SectionShell
        title="CRM · Pipeline"
        subtitle="Acompanhe suas oportunidades de venda por etapa do funil"
        dashboardLabel="Lembretes"
        gridLabel="Tabela"
        view={view}
        onViewChange={setView}
        actions={
          <>
            <button
              onClick={() => setStageManagerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-settings-3-line"></i></span>
              Etapas
            </button>
            <button
              onClick={() => setDealModal({ open: true, deal: null, defaultStage: sortedStages[0]?.id })}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
              Nova Oportunidade
            </button>
          </>
        }
        dashboard={pipelineDashboard}
        grid={
          <div className="space-y-4">
            {statusMsg && (
              <div className={`px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
                statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
              }`}>
                <span className="w-4 h-4 flex items-center justify-center"><i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i></span>
                {statusMsg.text}
                <button onClick={() => setStatusMsg(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer"><i className="ri-close-line"></i></button>
              </div>
            )}

            {loading ? (
              <div className="text-center py-20">
                <span className="w-10 h-10 flex items-center justify-center mx-auto mb-3">
                  <i className="ri-loader-4-line text-2xl text-foreground-400 animate-spin"></i>
                </span>
                <p className="text-sm text-foreground-500">Carregando pipeline...</p>
              </div>
            ) : error ? (
              <div className="text-center py-20">
                <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
                  <i className="ri-error-warning-line text-3xl text-foreground-300"></i>
                </span>
                <p className="text-sm text-foreground-500 mb-4">{error}</p>
                <button onClick={refetch} className="px-4 py-2 bg-primary-500 text-background-50 text-sm rounded-lg cursor-pointer whitespace-nowrap">Tentar Novamente</button>
              </div>
            ) : boardMode === 'table' ? (
              <DataTable
                columns={columns}
                rows={deals}
                rowKey={(d) => d.id}
                searchKeys={(d) => [d.title, d.contact?.name || '', stageName(d.stage_id)]}
                searchPlaceholder="Buscar oportunidade ou contato..."
                initialSort={{ key: 'value', direction: 'desc' }}
                emptyMessage="Nenhuma oportunidade no funil"
                emptyHint="Crie uma oportunidade para começar a acompanhar suas vendas."
                toolbar={boardToggle}
              />
            ) : (
              <div className="space-y-4">
                <div className="flex justify-end">{boardToggle}</div>
                {kanban}
              </div>
            )}
          </div>
        }
      />

      {dealModal.open && (
        <DealFormModal
          deal={dealModal.deal}
          contacts={contacts}
          stages={sortedStages}
          defaultStageId={dealModal.defaultStage}
          onSave={handleSaveDeal}
          onClose={() => setDealModal({ open: false, deal: null })}
        />
      )}

      {stageManagerOpen && (
        <StageManager
          stages={sortedStages}
          onAdd={addStage}
          onUpdate={updateStage}
          onMove={moveStage}
          onDelete={deleteStage}
          onClose={() => setStageManagerOpen(false)}
        />
      )}

      {deleteDealId !== null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDeleteDealId(null)}></div>
          <div className="relative bg-background-50 rounded-xl w-full max-w-sm shadow-lg p-6">
            <div className="text-center">
              <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
                <i className="ri-error-warning-line text-3xl text-red-500"></i>
              </span>
              <h3 className="font-heading font-semibold text-foreground-900 mb-2">Remover Oportunidade</h3>
              <p className="text-sm text-foreground-500 mb-6">Tem certeza que deseja excluir esta oportunidade?</p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => setDeleteDealId(null)}
                  className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleDeleteDeal}
                  className="px-4 py-2.5 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Sim, Remover
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}