import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell, { type SectionView } from '@/components/feature/SectionShell';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import { useAdminContent } from '@/hooks/useAdminContent';

interface Video {
  id: number;
  title: string;
  description: string;
  thumbnail: string;
  video_url: string;
  duration: string;
  status: string;
  sort_order: number;
  created_at: string;
}

const emptyForm = {
  title: '',
  description: '',
  thumbnail: '',
  video_url: '',
  duration: '',
  status: 'published',
  sort_order: '0',
};

type StatusView = 'all' | 'published' | 'draft';

export default function AdminVideos() {
  const { rows, loading, error, list, save, remove } = useAdminContent<Video>('videos');
  const [searchParams, setSearchParams] = useSearchParams();
  const view: SectionView = searchParams.get('view') === 'grid' ? 'grid' : 'dashboard';
  const setView = (v: SectionView) => setSearchParams(v === 'grid' ? { view: 'grid' } : {});

  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Video | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Video | null>(null);
  const [statusView, setStatusView] = useState<StatusView>('all');
  const [form, setForm] = useState(emptyForm);

  const fetchData = useCallback(() => list(undefined, 'sort_order', true), [list]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const showStatus = (type: 'success' | 'error', text: string) => setStatusMsg({ type, text });

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm, sort_order: String(rows.length + 1) });
    setFormOpen(true);
  };

  const openEdit = (v: Video) => {
    setEditing(v);
    setForm({
      title: v.title || '',
      description: v.description || '',
      thumbnail: v.thumbnail || '',
      video_url: v.video_url || '',
      duration: v.duration || '',
      status: v.status || 'published',
      sort_order: String(v.sort_order ?? 0),
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (busy) return;
    if (!form.title.trim()) return showStatus('error', 'Informe o título do vídeo.');
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await save({
        ...(editing ? { id: editing.id } : {}),
        title: form.title,
        description: form.description,
        thumbnail: form.thumbnail,
        video_url: form.video_url,
        duration: form.duration,
        status: form.status,
        sort_order: Number(form.sort_order) || 0,
      });
      if (!res.ok) throw new Error(res.error || 'Erro ao salvar vídeo.');
      showStatus('success', editing ? 'Vídeo atualizado!' : 'Vídeo adicionado com sucesso!');
      setFormOpen(false);
      await fetchData();
    } catch (e) {
      showStatus('error', e instanceof Error ? e.message : 'Erro ao salvar vídeo.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      const res = await remove(deleting.id);
      if (!res.ok) throw new Error(res.error || 'Erro ao excluir.');
      showStatus('success', 'Vídeo excluído.');
      setDeleting(null);
      await fetchData();
    } catch (e) {
      showStatus('error', e instanceof Error ? e.message : 'Erro ao excluir.');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(
    () => rows.filter((v) => (statusView === 'all' ? true : v.status === statusView)),
    [rows, statusView]
  );

  const stats = useMemo(() => ({
    total: rows.length,
    published: rows.filter((v) => v.status === 'published').length,
    draft: rows.filter((v) => v.status === 'draft').length,
    noThumb: rows.filter((v) => !v.thumbnail).length,
  }), [rows]);

  const lembretes = useMemo(
    () => rows.filter((v) => v.status === 'draft' || !v.thumbnail || !v.video_url),
    [rows]
  );

  const columns: GridColumn<Video>[] = [
    { key: 'title', label: 'Vídeo', width: 300, sortable: true, sortValue: (v) => v.title, render: (v) => (
      <div className="flex items-center gap-2.5">
        <span className="w-12 h-8 rounded-md overflow-hidden bg-background-100 flex items-center justify-center flex-shrink-0">
          {v.thumbnail ? <img src={v.thumbnail} alt={v.title} className="w-full h-full object-cover" /> : <i className="ri-vidicon-line text-foreground-300"></i>}
        </span>
        <span className="font-medium text-foreground-900 line-clamp-1">{v.title}</span>
      </div>
    ) },
    { key: 'duration', label: 'Duração', width: 100, align: 'center', sortable: true, sortValue: (v) => v.duration || '', render: (v) => (
      <span className="tabular-nums text-foreground-600 whitespace-nowrap">{v.duration || '—'}</span>
    ) },
    { key: 'description', label: 'Descrição', width: 260, render: (v) => (
      <span className="text-foreground-500 line-clamp-1">{v.description || '—'}</span>
    ) },
    { key: 'video_url', label: 'Link', width: 160, render: (v) => (
      v.video_url ? <a href={v.video_url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-primary-600 hover:underline whitespace-nowrap">Abrir link</a> : <span className="text-foreground-400">—</span>
    ) },
    { key: 'sort_order', label: 'Ordem', width: 80, align: 'center', sortable: true, sortValue: (v) => v.sort_order ?? 0, render: (v) => (
      <span className="tabular-nums text-foreground-600">{v.sort_order}</span>
    ) },
    { key: 'status', label: 'Status', width: 100, align: 'center', sortable: true, sortValue: (v) => v.status, render: (v) => (
      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${v.status === 'published' ? 'bg-green-100 text-green-700' : 'bg-secondary-100 text-secondary-900'}`}>
        {v.status === 'published' ? 'Publicado' : 'Rascunho'}
      </span>
    ) },
    { key: 'actions', label: '', width: 80, align: 'right', render: (v) => (
      <div className="flex items-center justify-end gap-1">
        <button onClick={(e) => { e.stopPropagation(); openEdit(v); }} className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer" title="Editar">
          <i className="ri-pencil-line text-sm"></i>
        </button>
        <button onClick={(e) => { e.stopPropagation(); setDeleting(v); }} className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-accent-500 hover:bg-accent-50 transition-colors cursor-pointer" title="Excluir">
          <i className="ri-delete-bin-line text-sm"></i>
        </button>
      </div>
    ) },
  ];

  const banners = (
    <>
      {error && (
        <div className="mb-4 bg-accent-50 border border-accent-200 rounded-lg p-3 flex items-start gap-3">
          <span className="w-4 h-4 flex items-center justify-center mt-0.5 flex-shrink-0"><i className="ri-error-warning-line text-accent-600"></i></span>
          <p className="flex-1 text-xs text-accent-700">{error}</p>
          <button onClick={fetchData} className="text-xs font-medium text-accent-600 hover:text-accent-800 cursor-pointer whitespace-nowrap">Tentar de novo</button>
        </div>
      )}
      {statusMsg && (
        <div className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          <span className="w-4 h-4 flex items-center justify-center"><i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i></span>
          {statusMsg.text}
          <button onClick={() => setStatusMsg(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer"><i className="ri-close-line"></i></button>
        </div>
      )}
    </>
  );

  const kpiCards = [
    { label: 'Publicados', value: stats.published, icon: 'ri-play-circle-line', accent: 'bg-primary-100 text-primary-700' },
    { label: 'Rascunhos', value: stats.draft, icon: 'ri-draft-line', accent: 'bg-secondary-100 text-secondary-700' },
    { label: 'Sem thumbnail', value: stats.noThumb, icon: 'ri-image-line', accent: 'bg-accent-100 text-accent-700' },
    { label: 'Total', value: stats.total, icon: 'ri-vidicon-line', accent: 'bg-background-200 text-foreground-700' },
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
            </span>
          </div>
        ))}
      </div>

      <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-7 h-7 rounded-lg bg-accent-100 text-accent-700 flex items-center justify-center"><i className="ri-alarm-line text-sm"></i></span>
          <h2 className="font-heading font-semibold text-foreground-900 text-sm">Lembretes de vídeos</h2>
        </div>
        {lembretes.length === 0 ? (
          <p className="text-sm text-foreground-500 py-6 text-center">Tudo em ordem — todos os vídeos estão publicados e completos.</p>
        ) : (
          <div className="space-y-2">
            {lembretes.slice(0, 8).map((v) => (
              <button key={v.id} onClick={() => openEdit(v)} className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-background-100 text-left cursor-pointer">
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${v.status === 'draft' ? 'bg-secondary-100 text-secondary-700' : 'bg-accent-100 text-accent-700'}`}>
                  <i className={v.status === 'draft' ? 'ri-draft-line' : 'ri-image-line'}></i>
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-foreground-800 truncate">{v.title}</span>
                  <span className="block text-[11px] text-foreground-400">
                    {v.status === 'draft' ? 'Em rascunho — não publicado' : !v.thumbnail ? 'Sem thumbnail' : 'Sem link do vídeo'}
                  </span>
                </span>
                <span className="text-[11px] text-primary-600 font-semibold whitespace-nowrap">Abrir →</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const statusOrelhas = (
    <div className="inline-flex items-center bg-background-100 rounded-full p-1">
      {([
        { value: 'all', label: `Todos (${stats.total})` },
        { value: 'published', label: `Publicados (${stats.published})` },
        { value: 'draft', label: `Rascunhos (${stats.draft})` },
      ] as { value: StatusView; label: string }[]).map((t) => (
        <button key={t.value} onClick={() => setStatusView(t.value)} className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${statusView === t.value ? 'bg-background-50 text-primary-700' : 'text-foreground-500 hover:text-foreground-700'}`}>
          {t.label}
        </button>
      ))}
    </div>
  );

  return (
    <AdminLayout>
      <SectionShell
        title="Acervo de Vídeos"
        subtitle="Vídeos de produtos, tutoriais e apresentações — resumo nos lembretes, dados na grelha"
        dashboardLabel="Lembretes"
        gridLabel="Tabela"
        view={view}
        onViewChange={setView}
        actions={
          <button onClick={openNew} className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
            Adicionar Vídeo
          </button>
        }
        dashboard={dashboard}
        grid={
          <>
            {banners}
            <Grid
              columns={columns}
              rows={filtered}
              rowKey={(v) => v.id}
              density="ultra"
              loading={loading}
              searchable
              searchPlaceholder="Buscar vídeo..."
              searchKeys={(v) => [v.title, v.description]}
              initialSort={{ key: 'sort_order', direction: 'asc' }}
              emptyMessage="Nenhum vídeo no acervo"
              emptyHint="Adicione um vídeo para começar."
              filters={statusOrelhas}
            />
          </>
        }
      />

      {/* Modal form */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-background-50 w-full max-w-lg rounded-xl p-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-heading font-semibold text-foreground-900">{editing ? 'Editar vídeo' : 'Adicionar vídeo'}</h3>
              <button onClick={() => setFormOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"><i className="ri-close-line"></i></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Título *</span>
                <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Título do vídeo" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Descrição</span>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} maxLength={500} placeholder="Breve descrição" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 resize-none" />
              </label>
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">URL do vídeo</span>
                <input type="text" value={form.video_url} onChange={(e) => setForm({ ...form, video_url: e.target.value })} placeholder="https://youtube.com/watch?v=..." className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Thumbnail (URL)</span>
                <input type="text" value={form.thumbnail} onChange={(e) => setForm({ ...form, thumbnail: e.target.value })} placeholder="https://..." className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
                {form.thumbnail && (
                  <span className="mt-2 w-44 h-24 rounded-lg overflow-hidden bg-background-100 flex items-center justify-center">
                    <img src={form.thumbnail} alt="Thumbnail" className="w-full h-full object-cover" />
                  </span>
                )}
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Duração</span>
                <input type="text" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="Ex.: 5:32" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Ordem</span>
                <input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Status</span>
                <div className="grid grid-cols-2 gap-2 max-w-xs">
                  {[{ value: 'draft', label: 'Rascunho' }, { value: 'published', label: 'Publicado' }].map((s) => (
                    <button key={s.value} onClick={() => setForm({ ...form, status: s.value })} className={`px-3 py-2.5 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${form.status === s.value ? 'bg-primary-500 text-background-50 border-primary-500' : 'bg-background-50 border-background-200/70 text-foreground-600 hover:bg-background-100'}`}>{s.label}</button>
                  ))}
                </div>
              </label>
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setFormOpen(false)} className="flex-1 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">Cancelar</button>
              <button onClick={handleSave} disabled={busy} className="flex-1 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap">{busy ? 'Salvando...' : editing ? 'Salvar alterações' : 'Adicionar vídeo'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-background-50 w-full max-w-sm rounded-xl p-5">
            <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4 rounded-full bg-accent-50"><i className="ri-delete-bin-6-line text-accent-600 text-xl"></i></span>
            <h3 className="text-center font-heading font-semibold text-foreground-900 mb-1">Excluir vídeo?</h3>
            <p className="text-center text-xs text-foreground-500 mb-5">O vídeo <strong className="text-foreground-800">{deleting.title}</strong> será removido permanentemente.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleting(null)} className="flex-1 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">Cancelar</button>
              <button onClick={handleDelete} disabled={busy} className="flex-1 px-4 py-2.5 bg-accent-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-accent-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap">{busy ? 'Excluindo...' : 'Excluir'}</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}