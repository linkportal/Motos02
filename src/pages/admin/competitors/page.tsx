import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell, { type SectionView } from '@/components/feature/SectionShell';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import ConfirmDialog from '@/components/base/ConfirmDialog';
import { useCompetitors, type Competitor, type CompetitorLink } from '@/hooks/useCompetitors';
import CompetitorDashboard from './components/CompetitorDashboard';
import CompetitorFormModal from './components/CompetitorFormModal';
import CompetitorLinkModal from './components/CompetitorLinkModal';

function fmtBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

interface CompetitorStat {
  items: number;
  avg: number;
}

export default function CompetitorsPage() {
  const {
    competitors,
    links,
    history,
    products,
    loading,
    error,
    loadAll,
    saveCompetitor,
    deleteCompetitor,
    saveLink,
    deleteLink,
    recordPrice,
  } = useCompetitors();

  const [searchParams, setSearchParams] = useSearchParams();
  const view: SectionView = searchParams.get('view') === 'grid' ? 'grid' : 'dashboard';
  const [activeTab, setActiveTab] = useState<'links' | 'stores'>('links');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modais
  const [competitorModal, setCompetitorModal] = useState<{ open: boolean; editing: Competitor | null }>({ open: false, editing: null });
  const [linkModal, setLinkModal] = useState<{ open: boolean; editing: CompetitorLink | null }>({ open: false, editing: null });
  const [quickPrice, setQuickPrice] = useState<{ link: CompetitorLink; value: number } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'link' | 'competitor'; id: number; label: string } | null>(null);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const setView = (next: SectionView) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'grid') params.set('view', 'grid');
    else params.set('view', 'dashboard');
    setSearchParams(params, { replace: true });
  };

  const statsByCompetitor = useMemo(() => {
    const map = new Map<number, CompetitorStat>();
    for (const l of links) {
      const cur = map.get(l.competitor_id) || { items: 0, avg: 0 };
      cur.items += 1;
      cur.avg += l.competitor_price;
      map.set(l.competitor_id, cur);
    }
    for (const [k, v] of map) {
      map.set(k, { items: v.items, avg: v.items > 0 ? v.avg / v.items : 0 });
    }
    return map;
  }, [links]);

  const handleSaveCompetitor = async (data: Record<string, unknown>) => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await saveCompetitor(data);
      if (!res.ok) throw new Error(res.error || 'Erro ao salvar');
      setCompetitorModal({ open: false, editing: null });
      setStatusMsg({ type: 'success', text: data.id ? 'Concorrente atualizado!' : 'Concorrente cadastrado!' });
      await loadAll();
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLink = async (data: Record<string, unknown>) => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await saveLink(data);
      if (!res.ok) throw new Error(res.error || 'Erro ao salvar');
      setLinkModal({ open: false, editing: null });
      setStatusMsg({ type: 'success', text: data.id ? 'Comparação atualizada!' : 'Comparação criada!' });
      await loadAll();
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPrice = async () => {
    if (!quickPrice) return;
    setSaving(true);
    try {
      const res = await recordPrice(quickPrice.link.id, quickPrice.value);
      if (!res.ok) throw new Error(res.error || 'Erro ao registrar');
      setStatusMsg({ type: 'success', text: 'Coleta de preço registrada!' });
      setQuickPrice(null);
      await loadAll();
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao registrar' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = deleteTarget.type === 'link' ? await deleteLink(deleteTarget.id) : await deleteCompetitor(deleteTarget.id);
      if (!res.ok) throw new Error(res.error || 'Erro ao excluir');
      setStatusMsg({ type: 'success', text: deleteTarget.type === 'link' ? 'Comparação removida.' : 'Concorrente removido.' });
      setDeleteTarget(null);
      await loadAll();
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao excluir' });
    } finally {
      setSaving(false);
    }
  };

  const linkColumns: GridColumn<CompetitorLink>[] = [
    {
      key: 'product_name',
      label: 'Meu produto',
      width: 220,
      sortable: true,
      sortValue: (r) => r.product_name || '',
      render: (r) => <span className="text-foreground-800 whitespace-nowrap">{r.product_name || r.competitor_product_name || `#${r.product_id ?? '—'}`}</span>,
    },
    {
      key: 'competitor',
      label: 'Concorrente',
      width: 170,
      sortable: true,
      sortValue: (r) => r.competitor?.name || '',
      render: (r) => (
        <>
          <p className="text-foreground-700 whitespace-nowrap">{r.competitor?.name || `#${r.competitor_id}`}</p>
          {r.competitor?.platform && <p className="text-[10px] text-foreground-400 whitespace-nowrap">{r.competitor.platform}</p>}
        </>
      ),
    },
    {
      key: 'competitor_price',
      label: 'Preço dele',
      width: 120,
      align: 'right',
      sortable: true,
      sortValue: (r) => r.competitor_price,
      render: (r) => <span className="font-semibold text-foreground-800 whitespace-nowrap">{fmtBRL(r.competitor_price)}</span>,
    },
    {
      key: 'my_price',
      label: 'Meu preço',
      width: 120,
      align: 'right',
      sortable: true,
      sortValue: (r) => r.my_price || 0,
      render: (r) => (
        <span className="text-foreground-700 whitespace-nowrap">{(r.my_price ?? 0) > 0 ? fmtBRL(r.my_price as number) : '—'}</span>
      ),
    },
    {
      key: 'diff',
      label: 'Diferença',
      width: 130,
      align: 'right',
      sortable: true,
      sortValue: (r) => ((r.my_price || 0) > 0 && r.competitor_price > 0 ? (r.my_price as number) - r.competitor_price : 0),
      render: (r) => {
        if ((r.my_price ?? 0) <= 0 || r.competitor_price <= 0) return <span className="text-foreground-400">—</span>;
        const diff = (r.my_price as number) - r.competitor_price;
        const pct = (diff / r.competitor_price) * 100;
        const cls = diff > 0 ? 'text-red-600' : diff < 0 ? 'text-green-700' : 'text-foreground-500';
        return (
          <span className={`font-bold whitespace-nowrap ${cls}`}>
            {diff > 0 ? '+' : ''}{pct.toFixed(1)}%
          </span>
        );
      },
    },
    {
      key: 'ranking_position',
      label: 'Posição',
      width: 90,
      align: 'center',
      sortable: true,
      sortValue: (r) => r.ranking_position || 0,
      render: (r) => <span className="text-foreground-600 whitespace-nowrap">{r.ranking_position ? `${r.ranking_position}º` : '—'}</span>,
    },
    {
      key: 'last_checked_at',
      label: 'Última coleta',
      width: 110,
      align: 'right',
      sortable: true,
      sortValue: (r) => r.last_checked_at || '',
      render: (r) => <span className="text-foreground-500 whitespace-nowrap">{fmtDate(r.last_checked_at)}</span>,
    },
    {
      key: 'actions',
      label: '',
      width: 110,
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => setQuickPrice({ link: r, value: r.competitor_price })}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"
            title="Registrar nova coleta de preço"
          >
            <i className="ri-refresh-line text-sm"></i>
          </button>
          <button onClick={() => setLinkModal({ open: true, editing: r })} className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer" title="Editar">
            <i className="ri-pencil-line text-sm"></i>
          </button>
          <button
            onClick={() => setDeleteTarget({ type: 'link', id: r.id, label: r.product_name || r.competitor_product_name || 'esta comparação' })}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-red-50 text-red-500 cursor-pointer"
            title="Excluir"
          >
            <i className="ri-delete-bin-line text-sm"></i>
          </button>
        </div>
      ),
    },
  ];

  const storeColumns: GridColumn<Competitor>[] = [
    {
      key: 'name',
      label: 'Concorrente',
      width: 220,
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => <span className="font-medium text-foreground-800 whitespace-nowrap">{r.name}</span>,
    },
    {
      key: 'store_url',
      label: 'Site',
      width: 240,
      render: (r) => (
        r.store_url
          ? <a href={r.store_url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-primary-600 hover:text-primary-700 whitespace-nowrap text-[11px] inline-flex items-center gap-1"><i className="ri-external-link-line"></i>{r.store_url.replace(/^https?:\/\//, '')}</a>
          : <span className="text-foreground-400">—</span>
      ),
    },
    { key: 'platform', label: 'Canal', width: 140, sortable: true, sortValue: (r) => r.platform || '', render: (r) => <span className="text-foreground-600 whitespace-nowrap">{r.platform || '—'}</span> },
    { key: 'country', label: 'País', width: 110, sortable: true, sortValue: (r) => r.country || '', render: (r) => <span className="text-foreground-600 whitespace-nowrap">{r.country || '—'}</span> },
    {
      key: 'items',
      label: 'Itens monitorados',
      width: 130,
      align: 'center',
      sortable: true,
      sortValue: (r) => statsByCompetitor.get(r.id)?.items || 0,
      render: (r) => <span className="text-foreground-700 whitespace-nowrap">{statsByCompetitor.get(r.id)?.items || 0}</span>,
    },
    {
      key: 'avg',
      label: 'Preço médio',
      width: 130,
      align: 'right',
      sortable: true,
      sortValue: (r) => statsByCompetitor.get(r.id)?.avg || 0,
      render: (r) => {
        const s = statsByCompetitor.get(r.id);
        return <span className="text-foreground-700 whitespace-nowrap">{s && s.items > 0 ? fmtBRL(s.avg) : '—'}</span>;
      },
    },
    {
      key: 'active',
      label: 'Status',
      width: 110,
      align: 'center',
      sortable: true,
      sortValue: (r) => (r.active ? 1 : 0),
      render: (r) => (
        r.active
          ? <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary-100 text-primary-700 whitespace-nowrap">Seguindo</span>
          : <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-background-200 text-foreground-500 whitespace-nowrap">Parado</span>
      ),
    },
    {
      key: 'actions',
      label: '',
      width: 90,
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => { setActiveTab('links'); setView('grid'); }}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"
            title="Ver comparações"
          >
            <i className="ri-scales-3-line text-sm"></i>
          </button>
          <button onClick={() => setCompetitorModal({ open: true, editing: r })} className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer" title="Editar">
            <i className="ri-pencil-line text-sm"></i>
          </button>
          <button
            onClick={() => setDeleteTarget({ type: 'competitor', id: r.id, label: r.name })}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-red-50 text-red-500 cursor-pointer"
            title="Excluir"
          >
            <i className="ri-delete-bin-line text-sm"></i>
          </button>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      <SectionShell
        title="Tabela de Concorrentes"
        subtitle="Acompanhe as lojas concorrentes e compare seus preços com os seus"
        view={view}
        dashboardLabel="Painel de Mercado"
        gridLabel="Tabela"
        actions={
          <>
            <button
              onClick={() => setLinkModal({ open: true, editing: null })}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
              Nova comparação
            </button>
            <button
              onClick={() => setCompetitorModal({ open: true, editing: null })}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-secondary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-secondary-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-store-2-line"></i></span>
              Novo concorrente
            </button>
          </>
        }
        dashboard={<CompetitorDashboard competitors={competitors} links={links} loading={loading} onOpenLink={(l) => setLinkModal({ open: true, editing: l })} />}
        grid={
          <>
            <div className="mb-4 inline-flex items-center gap-1 flex-wrap bg-background-100 rounded-full p-1 w-fit">
              {([
                { key: 'links', label: 'Comparação por Produto', icon: 'ri-scales-3-line' },
                { key: 'stores', label: 'Concorrentes', icon: 'ri-store-2-line' },
              ] as { key: 'links' | 'stores'; label: string; icon: string }[]).map((t) => (
                <button key={t.key} type="button" onClick={() => setActiveTab(t.key)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${activeTab === t.key ? 'bg-background-50 text-primary-700' : 'text-foreground-500 hover:text-foreground-700'}`}>
                  <span className="w-4 h-4 flex items-center justify-center"><i className={t.icon}></i></span>
                  {t.label}
                </button>
              ))}
            </div>
            {statusMsg && (
              <div className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
                statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
              }`}>
                <span className="w-4 h-4 flex items-center justify-center"><i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i></span>
                {statusMsg.text}
                <button onClick={() => setStatusMsg(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer"><i className="ri-close-line"></i></button>
              </div>
            )}

            {error && (
              <div className="mb-4 px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
                <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
                {error}
                <button onClick={loadAll} className="ml-auto px-3 py-1 bg-red-600 text-white text-xs rounded-md cursor-pointer whitespace-nowrap">Tentar Novamente</button>
              </div>
            )}

            {activeTab === 'links' ? (
              <Grid
                columns={linkColumns}
                rows={links}
                rowKey={(r) => r.id}
                density="compact"
                loading={loading}
                searchable
                searchPlaceholder="Buscar produto ou concorrente..."
                searchKeys={(r) => [r.product_name || '', r.competitor_product_name || '', r.competitor?.name || '', r.competitor_sku || '']}
                initialSort={{ key: 'diff', direction: 'desc' }}
                emptyMessage="Nenhuma comparação cadastrada"
                emptyHint="Use o botão «Nova comparação» para acompanhar o preço de um concorrente."
              />
            ) : (
              <Grid
                columns={storeColumns}
                rows={competitors}
                rowKey={(r) => r.id}
                density="compact"
                loading={loading}
                searchable
                searchPlaceholder="Buscar concorrente..."
                searchKeys={(r) => [r.name, r.platform || '', r.country || '']}
                initialSort={{ key: 'name', direction: 'asc' }}
                emptyMessage="Nenhum concorrente cadastrado"
                emptyHint="Cadastre os concorrentes que você acompanha."
              />
            )}
          </>
        }
      />

      {competitorModal.open && (
        <CompetitorFormModal
          editing={competitorModal.editing}
          saving={saving}
          onClose={() => setCompetitorModal({ open: false, editing: null })}
          onSave={handleSaveCompetitor}
        />
      )}

      {linkModal.open && (
        <CompetitorLinkModal
          editing={linkModal.editing}
          competitors={competitors}
          products={products}
          history={history}
          saving={saving}
          onClose={() => setLinkModal({ open: false, editing: null })}
          onSave={handleSaveLink}
        />
      )}

      {quickPrice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setQuickPrice(null)}>
          <div className="bg-background-50 rounded-xl w-full max-w-sm shadow-lg border border-background-200/70" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-background-200/70">
              <h3 className="font-heading font-semibold text-foreground-900 text-sm flex items-center gap-2">
                <span className="w-7 h-7 flex items-center justify-center rounded-lg bg-accent-100 text-accent-600"><i className="ri-refresh-line text-xs"></i></span>
                Registrar nova coleta de preço
              </h3>
            </div>
            <div className="px-5 py-4 space-y-3">
              <p className="text-[11px] text-foreground-500">
                {quickPrice.link.product_name || quickPrice.link.competitor_product_name} · {quickPrice.link.competitor?.name}
              </p>
              <div>
                <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Preço coletado (concorrente)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={quickPrice.value}
                  onChange={(e) => setQuickPrice({ ...quickPrice, value: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900"
                />
              </div>
              <p className="text-[10px] text-foreground-400">O valor entra no histórico de preço automaticamente.</p>
            </div>
            <div className="px-5 py-4 border-t border-background-200/70 flex items-center justify-end gap-3">
              <button onClick={() => setQuickPrice(null)} className="px-4 py-2 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">Cancelar</button>
              <button onClick={handleQuickPrice} disabled={saving} className="px-5 py-2 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
                {saving ? 'Registrando...' : 'Registrar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={deleteTarget.type === 'link' ? 'Excluir comparação' : 'Excluir concorrente'}
          message={
            deleteTarget.type === 'link'
              ? `Remover a comparação de preço de "${deleteTarget.label}"? O histórico desse item também será removido.`
              : `Remover o concorrente "${deleteTarget.label}"? Todas as comparações e o histórico dele serão removidos.`
          }
          confirmLabel="Excluir"
          busy={saving}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </AdminLayout>
  );
}