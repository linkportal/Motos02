import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell, { type SectionView } from '@/components/feature/SectionShell';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import ConfirmDialog from '@/components/base/ConfirmDialog';
import { useMarketingPosts, STATUS_LABELS, STATUS_COLORS, CHANNELS, channelMeta, type MarketingPost, type PostStatus } from '@/hooks/useMarketingPosts';
import PostFormModal from './components/PostFormModal';

function fmtDateTime(d: string | null): string {
  if (!d) return '—';
  const dt = new Date(d);
  return `${dt.toLocaleDateString('pt-BR')} ${dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

export default function AdminPosts() {
  const { posts, settings, loading, error, saving, refetch, saveSettings, savePost, setStatus, deletePost } = useMarketingPosts();
  const [searchParams, setSearchParams] = useSearchParams();
  const view: SectionView = searchParams.get('view') === 'grid' ? 'grid' : 'dashboard';
  const setView = (v: SectionView) => setSearchParams(v === 'grid' ? { view: 'grid' } : {});

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MarketingPost | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [filter, setFilter] = useState<'all' | PostStatus>('all');

  // Settings form state
  const [sChannel, setSChannel] = useState(settings.posts_default_channel || 'facebook');
  const [sFb, setSFb] = useState(settings.posts_fb_page || '');
  const [sIg, setSIg] = useState(settings.posts_ig_account || '');
  const [sTt, setSTt] = useState(settings.posts_tt_account || '');
  const [sLi, setSLi] = useState(settings.posts_linkedin_page || '');
  const [sTags, setSTags] = useState(settings.posts_default_hashtags || '');

  const stats = useMemo(() => {
    const scheduled = posts.filter((p) => p.status === 'scheduled').length;
    const published = posts.filter((p) => p.status === 'published').length;
    const drafts = posts.filter((p) => p.status === 'draft').length;
    const upcoming = posts.filter((p) => p.status === 'scheduled' && p.scheduled_at && new Date(p.scheduled_at).getTime() >= Date.now()).length;
    const upcomingList = posts
      .filter((p) => p.status === 'scheduled' && p.scheduled_at && new Date(p.scheduled_at).getTime() >= Date.now())
      .sort((a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime());
    return { scheduled, published, drafts, upcoming, upcomingList, total: posts.length };
  }, [posts]);

  const filtered = filter === 'all' ? posts : posts.filter((p) => p.status === filter);

  const handleSaveSettings = async () => {
    const ok = await saveSettings({
      posts_default_channel: sChannel,
      posts_fb_page: sFb,
      posts_ig_account: sIg,
      posts_tt_account: sTt,
      posts_linkedin_page: sLi,
      posts_default_hashtags: sTags,
    });
    setStatusMsg(ok ? { type: 'success', text: 'Configurações de postagens salvas com sucesso!' } : { type: 'error', text: 'Erro ao salvar configurações.' });
  };

  const handleSavePost = async (post: Partial<MarketingPost>) => {
    await savePost(post);
    setStatusMsg({ type: 'success', text: editing ? 'Postagem atualizada com sucesso!' : 'Postagem criada com sucesso!' });
  };

  const handleSetStatus = async (id: number, status: PostStatus) => {
    try {
      await setStatus(id, status);
      setStatusMsg({ type: 'success', text: 'Status atualizado com sucesso!' });
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao atualizar status.' });
    }
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    try {
      await deletePost(deleteId);
      setStatusMsg({ type: 'success', text: 'Postagem removida com sucesso!' });
      setDeleteId(null);
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao remover postagem.' });
    }
  };

  const columns: GridColumn<MarketingPost>[] = [
    {
      key: 'title',
      label: 'Postagem',
      width: 260,
      sortable: true,
      sortValue: (p) => p.title,
      render: (p) => (
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-md overflow-hidden bg-background-100 flex items-center justify-center flex-shrink-0">
            {p.image_url ? <img src={p.image_url} alt={p.title} className="w-full h-full object-cover" /> : <i className="ri-image-line text-foreground-300 text-sm"></i>}
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-foreground-900 truncate max-w-[200px]">{p.title}</p>
            <p className="text-[9px] text-foreground-400 truncate max-w-[200px]">{p.content}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'channel',
      label: 'Canal',
      width: 130,
      sortable: true,
      sortValue: (p) => channelMeta(p.channel).label,
      render: (p) => {
        const meta = channelMeta(p.channel);
        return (
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap ${meta.color}`}>
            <span className="w-3.5 h-3.5 flex items-center justify-center"><i className={meta.icon}></i></span>
            {meta.label}
          </span>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      width: 130,
      sortable: true,
      sortValue: (p) => STATUS_LABELS[p.status] || p.status,
      render: (p) => (
        <select
          value={p.status}
          onChange={(e) => handleSetStatus(p.id, e.target.value as PostStatus)}
          onClick={(e) => e.stopPropagation()}
          className={`px-2 py-1 rounded-full text-[10px] font-semibold border-0 focus:outline-none focus:ring-2 focus:ring-primary-300 cursor-pointer ${STATUS_COLORS[p.status] || 'bg-foreground-100 text-foreground-600'}`}
        >
          {(Object.keys(STATUS_LABELS) as PostStatus[]).map((s) => (
            <option key={s} value={s} className="bg-background-50 text-foreground-900">{STATUS_LABELS[s]}</option>
          ))}
        </select>
      ),
    },
    {
      key: 'scheduled_at',
      label: 'Agendamento',
      width: 140,
      sortable: true,
      sortValue: (p) => (p.scheduled_at ? new Date(p.scheduled_at).getTime() : 0),
      render: (p) => (
        <span className="text-foreground-600 whitespace-nowrap">
          {p.status === 'published' ? `Pub. ${fmtDateTime(p.published_at)}` : p.status === 'scheduled' ? fmtDateTime(p.scheduled_at) : '—'}
        </span>
      ),
    },
    {
      key: 'hashtags',
      label: 'Hashtags',
      width: 180,
      sortable: false,
      render: (p) => (
        <div className="flex items-center gap-1 max-w-[170px] overflow-hidden">
          {p.hashtags?.slice(0, 2).map((h) => (
            <span key={h} className="px-1.5 py-0.5 rounded bg-secondary-100 text-secondary-800 text-[9px] font-medium whitespace-nowrap">#{h.replace(/^#/, '')}</span>
          ))}
          {(p.hashtags?.length || 0) > 2 && <span className="text-[9px] text-foreground-400">+{(p.hashtags?.length || 0) - 2}</span>}
        </div>
      ),
    },
    {
      key: 'created_at',
      label: 'Criada em',
      width: 130,
      sortable: true,
      sortValue: (p) => p.created_at,
      render: (p) => <span className="text-foreground-500 whitespace-nowrap">{fmtDateTime(p.created_at)}</span>,
    },
    {
      key: 'actions',
      label: '',
      width: 80,
      align: 'right',
      render: (p) => (
        <div className="flex items-center justify-end gap-1">
          <button onClick={(e) => { e.stopPropagation(); setEditing(p); setModalOpen(true); }} className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer" title="Editar">
            <i className="ri-pencil-line text-sm"></i>
          </button>
          <button onClick={(e) => { e.stopPropagation(); setDeleteId(p.id); }} className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-accent-500 hover:bg-accent-50 transition-colors cursor-pointer" title="Remover">
            <i className="ri-delete-bin-line text-sm"></i>
          </button>
        </div>
      ),
    },
  ];

  const inputCls = 'w-full px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900';
  const labelCls = 'block text-[10px] uppercase tracking-wide text-foreground-400 mb-1.5';

  const banners = (
    <>
      {error && (
        <div className="mb-4 px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
          <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
          {error}
          <button onClick={refetch} className="ml-auto px-3 py-1 bg-red-600 text-white text-xs rounded-md cursor-pointer whitespace-nowrap">Tentar Novamente</button>
        </div>
      )}
      {statusMsg && (
        <div className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
          statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
        }`}>
          <span className="w-4 h-4 flex items-center justify-center"><i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i></span>
          {statusMsg.text}
          <button onClick={() => setStatusMsg(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer"><i className="ri-close-line"></i></button>
        </div>
      )}
    </>
  );

  const kpiCards = [
    { label: 'Postagens', value: stats.total, hint: 'total criadas', icon: 'ri-megaphone-line', accent: 'bg-primary-100 text-primary-700' },
    { label: 'Agendadas', value: stats.scheduled, hint: `${stats.upcoming} para os próximos dias`, icon: 'ri-calendar-event-line', accent: 'bg-accent-100 text-accent-700' },
    { label: 'Publicadas', value: stats.published, hint: `${stats.drafts} em rascunho`, icon: 'ri-check-double-line', accent: 'bg-green-100 text-green-700' },
    { label: 'Canais em uso', value: new Set(posts.map((p) => p.channel)).size, hint: `de ${CHANNELS.length} disponíveis`, icon: 'ri-share-forward-line', accent: 'bg-secondary-100 text-secondary-700' },
  ];

  const dashboard = (
    <div className="space-y-6">
      {banners}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((k) => (
          <div key={k.label} className="bg-background-50 border border-background-200/70 rounded-lg p-4 flex items-center gap-3">
            <span className={`w-11 h-11 rounded-lg flex items-center justify-center ${k.accent}`}><i className={k.icon}></i></span>
            <span className="min-w-0">
              <span className="block text-xs text-foreground-500">{k.label}</span>
              <span className="block font-heading font-bold text-lg text-foreground-900">{k.value}</span>
              <span className="block text-[10px] text-foreground-400 truncate">{k.hint}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-7 h-7 rounded-lg bg-accent-100 text-accent-700 flex items-center justify-center"><i className="ri-alarm-line text-sm"></i></span>
          <h2 className="font-heading font-semibold text-foreground-900 text-sm">Lembretes de postagens</h2>
        </div>
        {stats.upcomingList.length === 0 && stats.drafts === 0 ? (
          <p className="text-sm text-foreground-500 py-6 text-center">Nada pendente — nenhuma postagem agendada ou em rascunho.</p>
        ) : (
          <div className="space-y-2">
            {stats.upcomingList.slice(0, 6).map((p) => (
              <button key={`s-${p.id}`} onClick={() => { setEditing(p); setModalOpen(true); }} className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-background-100 text-left cursor-pointer">
                <span className="w-8 h-8 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center flex-shrink-0"><i className="ri-calendar-event-line"></i></span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-foreground-800 truncate">{p.title}</span>
                  <span className="block text-[11px] text-foreground-400">Agendada para {fmtDateTime(p.scheduled_at)}</span>
                </span>
                <span className="text-[11px] text-primary-600 font-semibold whitespace-nowrap">Abrir →</span>
              </button>
            ))}
            {stats.upcomingList.length === 0 && (
              <p className="text-xs text-foreground-400 py-2">Nenhuma postagem agendada no momento.</p>
            )}
          </div>
        )}
      </div>

      <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
        <h2 className="font-heading font-semibold text-foreground-900 text-sm mb-4 flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-secondary-100 flex items-center justify-center text-secondary-700"><i className="ri-settings-3-line text-sm"></i></span>
          Configurações de Publicação
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
          <div>
            <label className={labelCls}>Canal padrão</label>
            <select className={inputCls} value={sChannel} onChange={(e) => setSChannel(e.target.value)}>
              {CHANNELS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Página no Facebook</label>
            <input className={inputCls} placeholder="Ex.: E-MotoStore" value={sFb} onChange={(e) => setSFb(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Conta no Instagram</label>
            <input className={inputCls} placeholder="Ex.: @emotostore" value={sIg} onChange={(e) => setSIg(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Conta no TikTok</label>
            <input className={inputCls} placeholder="Ex.: @emotostore" value={sTt} onChange={(e) => setSTt(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Página no LinkedIn</label>
            <input className={inputCls} placeholder="Ex.: E-MotoStore" value={sLi} onChange={(e) => setSLi(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Hashtags padrão</label>
            <input className={inputCls} placeholder="emoto, motoeletrica" value={sTags} onChange={(e) => setSTags(e.target.value)} />
          </div>
        </div>
        <div className="flex items-center justify-end">
          <button
            onClick={handleSaveSettings}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center">
              {saving ? <i className="ri-loader-4-line animate-spin"></i> : <i className="ri-save-3-line"></i>}
            </span>
            {saving ? 'Salvando...' : 'Salvar Configurações'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <AdminLayout>
      <SectionShell
        title="Criar Postagens"
        subtitle="Crie, agende e publique postagens — resumo nos lembretes, dados na grelha"
        dashboardLabel="Lembretes"
        gridLabel="Tabela"
        view={view}
        onViewChange={setView}
        actions={
          <button
            onClick={() => { setEditing(null); setModalOpen(true); }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
            Nova Postagem
          </button>
        }
        dashboard={dashboard}
        grid={
          <>
            {banners}
            <Grid
              columns={columns}
              rows={filtered}
              rowKey={(p) => p.id}
              density="ultra"
              loading={loading}
              searchable
              searchPlaceholder="Buscar por título, conteúdo, canal, hashtag..."
              searchKeys={(p) => [p.title, p.content, channelMeta(p.channel).label, p.author || '', ...(p.hashtags || []), p.link || '']}
              initialSort={{ key: 'created_at', direction: 'desc' }}
              emptyMessage="Nenhuma postagem encontrada"
              emptyHint="Clique em Nova Postagem para criar a primeira"
              filters={
                <div className="inline-flex items-center gap-1 flex-wrap bg-background-100 rounded-full p-1 w-fit">
                  {([
                    { key: 'all', label: `Todas (${posts.length})` },
                    { key: 'draft', label: `Rascunhos (${stats.drafts})` },
                    { key: 'scheduled', label: `Agendadas (${stats.scheduled})` },
                    { key: 'published', label: `Publicadas (${stats.published})` },
                  ] as { key: 'all' | PostStatus; label: string }[]).map((t) => (
                    <button key={t.key} type="button" onClick={() => setFilter(t.key)} className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${filter === t.key ? 'bg-background-50 text-primary-700' : 'text-foreground-500 hover:text-foreground-700'}`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              }
            />
          </>
        }
      />

      {modalOpen && (
        <PostFormModal
          post={editing}
          defaultChannel={settings.posts_default_channel || 'facebook'}
          onSave={handleSavePost}
          onClose={() => { setModalOpen(false); setEditing(null); }}
        />
      )}

      {deleteId !== null && (
        <ConfirmDialog
          title="Remover Postagem"
          message="Esta ação remove a postagem permanentemente. Deseja continuar?"
          confirmLabel="Sim, Remover"
          onConfirm={handleDelete}
          onClose={() => setDeleteId(null)}
        />
      )}
    </AdminLayout>
  );
}