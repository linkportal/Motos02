import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell, { type SectionView } from '@/components/feature/SectionShell';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import { useAdminContent } from '@/hooks/useAdminContent';

interface BlogPost {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_image: string;
  author: string;
  category: string;
  tags: string[];
  status: string;
  published_at: string | null;
  created_at: string;
}

const CATEGORIES = ['Lançamentos', 'Dicas', 'Manutenção', 'Mercado', 'Segurança', 'Acessórios'];

const emptyForm = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  cover_image: '',
  author: '',
  category: '',
  tags: '',
  status: 'draft',
  published_at: '',
};

type StatusView = 'all' | 'published' | 'draft';

export default function AdminBlog() {
  const { rows, loading, error, list, save, remove } = useAdminContent<BlogPost>('blog_posts');
  const [searchParams, setSearchParams] = useSearchParams();
  const view: SectionView = searchParams.get('view') === 'grid' ? 'grid' : 'dashboard';
  const setView = (v: SectionView) => setSearchParams(v === 'grid' ? { view: 'grid' } : {});

  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<BlogPost | null>(null);
  const [statusView, setStatusView] = useState<StatusView>('all');

  const [form, setForm] = useState(emptyForm);

  const fetchData = useCallback(() => list(undefined, 'published_at', false), [list]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const showStatus = (type: 'success' | 'error', text: string) => setStatusMsg({ type, text });

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm, author: 'Equipe E-MotoStore', published_at: new Date().toISOString().slice(0, 16), status: 'draft' });
    setFormOpen(true);
  };

  const openEdit = (p: BlogPost) => {
    setEditing(p);
    setForm({
      title: p.title || '',
      slug: p.slug || '',
      excerpt: p.excerpt || '',
      content: p.content || '',
      cover_image: p.cover_image || '',
      author: p.author || '',
      category: p.category || '',
      tags: Array.isArray(p.tags) ? p.tags.join(', ') : '',
      status: p.status || 'draft',
      published_at: p.published_at ? p.published_at.slice(0, 16) : new Date().toISOString().slice(0, 16),
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (busy) return;
    if (!form.title.trim()) return showStatus('error', 'Informe o título do post.');
    setBusy(true);
    setStatusMsg(null);
    try {
      const slug = form.slug.trim() || form.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const res = await save({
        ...(editing ? { id: editing.id } : {}),
        title: form.title,
        slug,
        excerpt: form.excerpt,
        content: form.content,
        cover_image: form.cover_image,
        author: form.author,
        category: form.category,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
        status: form.status,
        published_at: form.published_at ? new Date(form.published_at).toISOString() : new Date().toISOString(),
      });
      if (!res.ok) throw new Error(res.error || 'Erro ao salvar post.');
      showStatus('success', editing ? 'Post atualizado!' : 'Post criado com sucesso!');
      setFormOpen(false);
      await fetchData();
    } catch (e) {
      showStatus('error', e instanceof Error ? e.message : 'Erro ao salvar post.');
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
      showStatus('success', 'Post excluído.');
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
    () => rows.filter((p) => (statusView === 'all' ? true : p.status === statusView)),
    [rows, statusView]
  );

  const stats = useMemo(() => ({
    total: rows.length,
    published: rows.filter((p) => p.status === 'published').length,
    draft: rows.filter((p) => p.status === 'draft').length,
    noCover: rows.filter((p) => !p.cover_image).length,
  }), [rows]);

  const lembretes = useMemo(
    () => rows.filter((p) => p.status === 'draft' || !p.cover_image || !p.excerpt),
    [rows]
  );

  const columns: GridColumn<BlogPost>[] = [
    { key: 'title', label: 'Post', width: 280, sortable: true, sortValue: (p) => p.title, render: (p) => (
      <div className="flex items-center gap-2.5">
        <span className="w-10 h-8 rounded-md overflow-hidden bg-background-100 flex items-center justify-center flex-shrink-0">
          {p.cover_image ? <img src={p.cover_image} alt={p.title} className="w-full h-full object-cover" /> : <i className="ri-image-line text-foreground-300"></i>}
        </span>
        <span className="font-medium text-foreground-900 line-clamp-1">{p.title}</span>
      </div>
    ) },
    { key: 'category', label: 'Categoria', width: 140, sortable: true, sortValue: (p) => p.category, render: (p) => (
      p.category ? <span className="inline-flex px-2 py-0.5 rounded-full bg-secondary-100 text-secondary-900 text-[10px] font-semibold whitespace-nowrap">{p.category}</span> : <span className="text-foreground-400">—</span>
    ) },
    { key: 'author', label: 'Autor', width: 160, sortable: true, sortValue: (p) => p.author, render: (p) => (
      <span className="text-foreground-600 whitespace-nowrap">{p.author || '—'}</span>
    ) },
    { key: 'tags', label: 'Tags', width: 180, render: (p) => (
      <span className="text-foreground-500 whitespace-nowrap">{(Array.isArray(p.tags) && p.tags.length > 0) ? p.tags.join(', ') : '—'}</span>
    ) },
    { key: 'published_at', label: 'Data', width: 100, sortable: true, sortValue: (p) => (p.published_at ? new Date(p.published_at).getTime() : 0), render: (p) => (
      <span className="text-foreground-600 whitespace-nowrap">{p.published_at ? new Date(p.published_at).toLocaleDateString('pt-BR') : '—'}</span>
    ) },
    { key: 'status', label: 'Status', width: 100, align: 'center', sortable: true, sortValue: (p) => p.status, render: (p) => (
      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${p.status === 'published' ? 'bg-green-100 text-green-700' : 'bg-secondary-100 text-secondary-900'}`}>
        {p.status === 'published' ? 'Publicado' : 'Rascunho'}
      </span>
    ) },
    { key: 'actions', label: '', width: 80, align: 'right', render: (p) => (
      <div className="flex items-center justify-end gap-1">
        <button onClick={(e) => { e.stopPropagation(); openEdit(p); }} className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer" title="Editar">
          <i className="ri-pencil-line text-sm"></i>
        </button>
        <button onClick={(e) => { e.stopPropagation(); setDeleting(p); }} className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-accent-500 hover:bg-accent-50 transition-colors cursor-pointer" title="Excluir">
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
    { label: 'Publicados', value: stats.published, icon: 'ri-send-plane-line', accent: 'bg-primary-100 text-primary-700' },
    { label: 'Rascunhos', value: stats.draft, icon: 'ri-draft-line', accent: 'bg-secondary-100 text-secondary-700' },
    { label: 'Sem capa', value: stats.noCover, icon: 'ri-image-line', accent: 'bg-accent-100 text-accent-700' },
    { label: 'Total', value: stats.total, icon: 'ri-article-line', accent: 'bg-background-200 text-foreground-700' },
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
          <h2 className="font-heading font-semibold text-foreground-900 text-sm">Lembretes de conteúdo</h2>
        </div>
        {lembretes.length === 0 ? (
          <p className="text-sm text-foreground-500 py-6 text-center">Tudo em dia — todos os posts estão publicados e completos.</p>
        ) : (
          <div className="space-y-2">
            {lembretes.slice(0, 8).map((p) => (
              <button key={p.id} onClick={() => openEdit(p)} className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-background-100 text-left cursor-pointer">
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${p.status === 'draft' ? 'bg-secondary-100 text-secondary-700' : 'bg-accent-100 text-accent-700'}`}>
                  <i className={p.status === 'draft' ? 'ri-draft-line' : 'ri-image-line'}></i>
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-foreground-800 truncate">{p.title}</span>
                  <span className="block text-[11px] text-foreground-400">
                    {p.status === 'draft' ? 'Em rascunho — não publicado' : !p.cover_image ? 'Publicado sem imagem de capa' : 'Publicado sem resumo'}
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
        title="Blog"
        subtitle="Crie e publique postagens com SEO para atrair clientes — resumo nos lembretes, dados na grelha"
        dashboardLabel="Lembretes"
        gridLabel="Tabela"
        view={view}
        onViewChange={setView}
        actions={
          <button onClick={openNew} className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
            Novo Post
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
              searchPlaceholder="Buscar post..."
              searchKeys={(p) => [p.title, p.excerpt, p.category, p.author, ...(Array.isArray(p.tags) ? p.tags : [])]}
              initialSort={{ key: 'published_at', direction: 'desc' }}
              emptyMessage="Nenhum post encontrado"
              filters={statusOrelhas}
            />
          </>
        }
      />

      {/* Modal form */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-background-50 w-full max-w-2xl rounded-xl p-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-heading font-semibold text-foreground-900">{editing ? 'Editar post' : 'Novo post'}</h3>
              <button onClick={() => setFormOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"><i className="ri-close-line"></i></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Título *</span>
                <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Título do post" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">URL (slug)</span>
                <input type="text" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="Deixe em branco para gerar automático" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Resumo</span>
                <textarea value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} rows={2} maxLength={500} placeholder="Resumo curto exibido na listagem" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 resize-none" />
              </label>
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Imagem de capa (URL)</span>
                <input type="text" value={form.cover_image} onChange={(e) => setForm({ ...form, cover_image: e.target.value })} placeholder="https://..." className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
                {form.cover_image && (
                  <span className="mt-2 w-40 h-24 rounded-lg overflow-hidden bg-background-100 flex items-center justify-center">
                    <img src={form.cover_image} alt="Capa" className="w-full h-full object-cover" />
                  </span>
                )}
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Autor</span>
                <input type="text" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Categoria</span>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900">
                  <option value="">Sem categoria</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Tags (separadas por vírgula)</span>
                <input type="text" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="motos, elétricas, dicas" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Data de publicação</span>
                <input type="datetime-local" value={form.published_at} onChange={(e) => setForm({ ...form, published_at: e.target.value })} className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Status</span>
                <div className="grid grid-cols-2 gap-2 max-w-xs">
                  {[{ value: 'draft', label: 'Rascunho' }, { value: 'published', label: 'Publicar' }].map((s) => (
                    <button key={s.value} onClick={() => setForm({ ...form, status: s.value })} className={`px-3 py-2.5 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${form.status === s.value ? 'bg-primary-500 text-background-50 border-primary-500' : 'bg-background-50 border-background-200/70 text-foreground-600 hover:bg-background-100'}`}>{s.label}</button>
                  ))}
                </div>
              </label>
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Conteúdo</span>
                <textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} rows={8} placeholder="Escreva o conteúdo do post..." className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 resize-y" />
              </label>
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setFormOpen(false)} className="flex-1 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">Cancelar</button>
              <button onClick={handleSave} disabled={busy} className="flex-1 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap">{busy ? 'Salvando...' : editing ? 'Salvar alterações' : 'Criar post'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-background-50 w-full max-w-sm rounded-xl p-5">
            <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4 rounded-full bg-accent-50"><i className="ri-delete-bin-6-line text-accent-600 text-xl"></i></span>
            <h3 className="text-center font-heading font-semibold text-foreground-900 mb-1">Excluir post?</h3>
            <p className="text-center text-xs text-foreground-500 mb-5">O post <strong className="text-foreground-800">{deleting.title}</strong> será removido permanentemente.</p>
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