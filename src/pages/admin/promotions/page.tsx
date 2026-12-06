import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell, { type SectionView } from '@/components/feature/SectionShell';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import { useAdminContent } from '@/hooks/useAdminContent';
import { useBrand } from '@/hooks/useBrand';
import { FallbackTransport } from '@/lib/db/transport/FallbackTransport';
import PlatformBadge, { platformLabel } from '@/components/feature/PlatformBadge';
import PlatformFilter from '@/components/feature/PlatformFilter';

interface Promotion {
  id: number;
  name: string;
  description: string;
  discount_type: string;
  discount_value: number;
  applies_to: string;
  category_id: number | null;
  product_ids: number[];
  min_subtotal: number | null;
  valid_from: string | null;
  valid_until: string | null;
  active: boolean;
  store_code?: string | null;
  created_at: string;
}

interface Category { id: number; name: string }
interface Product { id: number; name: string }

const formatBRL = (v: number | null | undefined) =>
  v == null ? '—' : `R$ ${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const oneWeek = 7 * 86400000;

export default function AdminPromotions() {
  const { rows, loading, error, list, save, toggle, remove } = useAdminContent<Promotion>('promotions');
  const { brand } = useBrand();
  const [searchParams, setSearchParams] = useSearchParams();
  const view: SectionView = searchParams.get('view') === 'grid' ? 'grid' : 'dashboard';
  const setView = (v: SectionView) => setSearchParams(v === 'grid' ? { view: 'grid' } : {});

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Promotion | null>(null);
  const [platformFilter, setPlatformFilter] = useState<string>('all');

  const [form, setForm] = useState({
    name: '',
    description: '',
    discount_type: 'percentage',
    discount_value: '',
    applies_to: 'all',
    category_id: '',
    product_ids: [] as number[],
    min_subtotal: '',
    valid_from: '',
    valid_until: '',
    active: true,
  });

  const fetchData = useCallback(() => list(undefined, 'created_at', false), [list]);

  const fetchCatalog = useCallback(async () => {
    const transport = new FallbackTransport();
    try {
      const [cats, prods] = await Promise.all([
        transport.selectAll('product_categories', { order: 'sort_order', ascending: true }),
        transport.selectAll('product_items', { columns: 'id,name,status', order: 'name', ascending: true }),
      ]);
      setCategories((cats as Category[]) || []);
      setProducts((prods as Product[])?.filter((p) => p.status !== 'inactive') || []);
    } catch {
      // sem catálogo é ok, campos ficam livres
    }
  }, []);

  useEffect(() => {
    fetchData();
    fetchCatalog();
  }, [fetchData, fetchCatalog]);

  const showStatus = (type: 'success' | 'error', text: string) => setStatusMsg({ type, text });

  const isExpired = useCallback((p: Promotion) => (p.valid_until ? new Date(p.valid_until) < new Date() : false), []);

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', description: '', discount_type: 'percentage', discount_value: '', applies_to: 'all', category_id: '', product_ids: [], min_subtotal: '', valid_from: '', valid_until: '', active: true });
    setFormOpen(true);
  };

  const openEdit = (p: Promotion) => {
    setEditing(p);
    setForm({
      name: p.name || '',
      description: p.description || '',
      discount_type: p.discount_type || 'percentage',
      discount_value: String(p.discount_value ?? ''),
      applies_to: p.applies_to || 'all',
      category_id: p.category_id != null ? String(p.category_id) : '',
      product_ids: Array.isArray(p.product_ids) ? p.product_ids : [],
      min_subtotal: p.min_subtotal != null ? String(p.min_subtotal) : '',
      valid_from: p.valid_from ? p.valid_from.slice(0, 16) : '',
      valid_until: p.valid_until ? p.valid_until.slice(0, 16) : '',
      active: p.active,
    });
    setFormOpen(true);
  };

  const toggleProduct = (id: number) => {
    setForm((f) => ({ ...f, product_ids: f.product_ids.includes(id) ? f.product_ids.filter((x) => x !== id) : [...f.product_ids, id] }));
  };

  const handleSave = async () => {
    if (busy) return;
    if (!form.name.trim()) return showStatus('error', 'Informe um nome para a promoção.');
    if (form.discount_value === '' || Number(form.discount_value) <= 0) return showStatus('error', 'Informe um valor de desconto maior que zero.');
    if (form.applies_to === 'category' && !form.category_id) return showStatus('error', 'Selecione a categoria.');
    if (form.applies_to === 'products' && form.product_ids.length === 0) return showStatus('error', 'Selecione pelo menos um produto.');

    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await save({
        store_code: brand,
        ...(editing ? { id: editing.id } : {}),
        name: form.name,
        description: form.description,
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value),
        applies_to: form.applies_to,
        category_id: form.applies_to === 'category' && form.category_id ? Number(form.category_id) : null,
        product_ids: form.applies_to === 'products' ? form.product_ids : [],
        min_subtotal: form.min_subtotal ? Number(form.min_subtotal) : null,
        valid_from: form.valid_from ? new Date(form.valid_from).toISOString() : null,
        valid_until: form.valid_until ? new Date(form.valid_until).toISOString() : null,
        active: form.active,
      });
      if (!res.ok) throw new Error(res.error || 'Erro ao salvar promoção.');
      showStatus('success', editing ? 'Promoção atualizada!' : 'Promoção criada com sucesso!');
      setFormOpen(false);
      await fetchData();
    } catch (e) {
      showStatus('error', e instanceof Error ? e.message : 'Erro ao salvar promoção.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (p: Promotion) => {
    const res = await toggle(p.id, !p.active);
    if (res.ok) await fetchData();
  };

  const handleDelete = async () => {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      const res = await remove(deleting.id);
      if (!res.ok) throw new Error(res.error || 'Erro ao excluir.');
      showStatus('success', 'Promoção excluída.');
      setDeleting(null);
      await fetchData();
    } catch (e) {
      showStatus('error', e instanceof Error ? e.message : 'Erro ao excluir.');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const scopeLabel = (p: Promotion) => {
    if (p.applies_to === 'category') return `Categoria: ${categories.find((c) => c.id === p.category_id)?.name || `#${p.category_id}`}`;
    if (p.applies_to === 'products') return `${(p.product_ids || []).length} produto(s)`;
    return 'Todos os produtos';
  };

  const filteredByPlatform = useMemo(
    () => (platformFilter === 'all' ? rows : rows.filter((p) => (p.store_code || '') === platformFilter)),
    [rows, platformFilter]
  );

  const stats = useMemo(() => {
    const active = rows.filter((p) => p.active && !isExpired(p)).length;
    const expired = rows.filter((p) => isExpired(p)).length;
    const inactive = rows.filter((p) => !p.active).length;
    const percentage = rows.filter((p) => p.discount_type === 'percentage').length;
    return { active, expired, inactive, percentage, total: rows.length };
  }, [rows, isExpired]);

  const lembretes = useMemo(() => {
    const expiring = rows
      .filter((p) => p.active && p.valid_until && !isExpired(p) && new Date(p.valid_until).getTime() - Date.now() <= oneWeek)
      .map((p) => ({ kind: 'expiring' as const, promo: p }));
    const expired = rows.filter((p) => isExpired(p)).map((p) => ({ kind: 'expired' as const, promo: p }));
    const drafts = rows.filter((p) => !p.active && !p.valid_until).map((p) => ({ kind: 'draft' as const, promo: p }));
    return [...expiring, ...expired, ...drafts];
  }, [rows, isExpired]);

  const columns: GridColumn<Promotion>[] = [
    { key: 'name', label: 'Promoção', width: 240, sortable: true, sortValue: (p) => p.name, render: (p) => (
      <span className="font-medium text-foreground-900 whitespace-nowrap">{p.name || `Promoção #${p.id}`}</span>
    ) },
    { key: 'discount', label: 'Desconto', width: 130, sortable: true, sortValue: (p) => Number(p.discount_value), render: (p) => (
      <span className="font-semibold text-primary-700 whitespace-nowrap">
        {p.discount_type === 'percentage' ? `${Number(p.discount_value)}% OFF` : `${formatBRL(p.discount_value)} OFF`}
      </span>
    ) },
    { key: 'min_subtotal', label: 'Pedido mín.', width: 110, align: 'right', sortable: true, sortValue: (p) => p.min_subtotal ?? 0, render: (p) => (
      <span className="tabular-nums text-foreground-600 whitespace-nowrap">{p.min_subtotal != null && p.min_subtotal > 0 ? formatBRL(p.min_subtotal) : '—'}</span>
    ) },
    { key: 'applies_to', label: 'Aplica-se a', width: 180, sortable: true, sortValue: (p) => scopeLabel(p), render: (p) => (
      <span className="text-foreground-600 whitespace-nowrap">{scopeLabel(p)}</span>
    ) },
    { key: 'valid_from', label: 'Início', width: 100, sortable: true, sortValue: (p) => p.valid_from || '', render: (p) => (
      <span className="text-foreground-600 whitespace-nowrap">{p.valid_from ? new Date(p.valid_from).toLocaleDateString('pt-BR') : '—'}</span>
    ) },
    { key: 'valid_until', label: 'Fim', width: 100, sortable: true, sortValue: (p) => p.valid_until || '', render: (p) => (
      <span className="text-foreground-600 whitespace-nowrap">{p.valid_until ? new Date(p.valid_until).toLocaleDateString('pt-BR') : '—'}</span>
    ) },
    { key: 'platform', label: 'Departamento', width: 130, sortable: true, sortValue: (p) => platformLabel(p.store_code), render: (p) => <PlatformBadge code={p.store_code} /> },
    { key: 'status', label: 'Status', width: 90, align: 'center', sortable: true, sortValue: (p) => (isExpired(p) ? 'expirada' : p.active ? 'ativa' : 'inativa'), render: (p) => {
      const expired = isExpired(p);
      return (
        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${expired ? 'bg-foreground-100 text-foreground-400' : p.active ? 'bg-green-100 text-green-700' : 'bg-foreground-100 text-foreground-400'}`}>
          {expired ? 'Expirada' : p.active ? 'Ativa' : 'Inativa'}
        </span>
      );
    } },
    { key: 'actions', label: '', width: 110, align: 'right', render: (p) => {
      const expired = isExpired(p);
      return (
        <div className="flex items-center justify-end gap-1">
          <button onClick={(e) => { e.stopPropagation(); handleToggle(p); }} disabled={expired} className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-primary-50 disabled:opacity-30 transition-colors cursor-pointer" title={p.active ? 'Desativar' : 'Ativar'}>
            <i className={`${p.active ? 'ri-toggle-line' : 'ri-toggle-fill'} text-sm`}></i>
          </button>
          <button onClick={(e) => { e.stopPropagation(); openEdit(p); }} className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer" title="Editar">
            <i className="ri-pencil-line text-sm"></i>
          </button>
          <button onClick={(e) => { e.stopPropagation(); setDeleting(p); }} className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-accent-500 hover:bg-accent-50 transition-colors cursor-pointer" title="Excluir">
            <i className="ri-delete-bin-line text-sm"></i>
          </button>
        </div>
      );
    } },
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
    { label: 'Ativas', value: stats.active, icon: 'ri-checkbox-circle-line', accent: 'bg-primary-100 text-primary-700' },
    { label: 'Expiradas', value: stats.expired, icon: 'ri-timer-line', accent: 'bg-accent-100 text-accent-700' },
    { label: 'Inativas', value: stats.inactive, icon: 'ri-toggle-line', accent: 'bg-secondary-100 text-secondary-700' },
    { label: 'Total', value: stats.total, icon: 'ri-price-tag-3-line', accent: 'bg-background-200 text-foreground-700' },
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
          <h2 className="font-heading font-semibold text-foreground-900 text-sm">Lembretes de promoções</h2>
        </div>
        {lembretes.length === 0 ? (
          <p className="text-sm text-foreground-500 py-6 text-center">Nada pendente — suas promoções estão em ordem.</p>
        ) : (
          <div className="space-y-2">
            {lembretes.slice(0, 8).map(({ kind, promo }) => (
              <button key={`${kind}-${promo.id}`} onClick={() => openEdit(promo)} className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-background-100 text-left cursor-pointer">
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${kind === 'expired' ? 'bg-accent-100 text-accent-700' : kind === 'expiring' ? 'bg-primary-100 text-primary-700' : 'bg-secondary-100 text-secondary-700'}`}>
                  <i className={kind === 'expired' ? 'ri-error-warning-line' : kind === 'expiring' ? 'ri-timer-line' : 'ri-draft-line'}></i>
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-foreground-800 truncate">{promo.name}</span>
                  <span className="block text-[11px] text-foreground-400">
                    {kind === 'expired' ? 'Promoção expirada — revise ou desative' : kind === 'expiring' ? `Expira em ${new Date(promo.valid_until!).toLocaleDateString('pt-BR')}` : 'Inativa — pronta para ativar'}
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

  return (
    <AdminLayout>
      <SectionShell
        title="Descontos & Promoções"
        subtitle="Ofertas por categoria, produto ou na loja inteira — resumo nos lembretes, dados na grelha"
        dashboardLabel="Lembretes"
        gridLabel="Tabela"
        view={view}
        onViewChange={setView}
        actions={
          <button onClick={openNew} className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
            Nova Promoção
          </button>
        }
        dashboard={dashboard}
        grid={
          <>
            {banners}
            <Grid
              columns={columns}
              rows={filteredByPlatform}
              rowKey={(p) => p.id}
              density="ultra"
              loading={loading}
              searchable
              searchPlaceholder="Buscar promoção..."
              searchKeys={(p) => [p.name, p.description, scopeLabel(p), platformLabel(p.store_code)]}
              initialSort={{ key: 'name', direction: 'asc' }}
              emptyMessage="Nenhuma promoção cadastrada"
              emptyHint="Crie uma promoção para começar."
              filters={<PlatformFilter value={platformFilter} onChange={setPlatformFilter} />}
            />
          </>
        }
      />

      {/* Modal form */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-background-50 w-full max-w-lg rounded-xl p-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-heading font-semibold text-foreground-900">{editing ? 'Editar promoção' : 'Nova promoção'}</h3>
              <button onClick={() => setFormOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"><i className="ri-close-line"></i></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Nome da promoção *</span>
                <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Desconto de verão" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Descrição</span>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} maxLength={500} placeholder="Breve descrição da oferta" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 resize-none" />
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Tipo de desconto</span>
                <div className="flex gap-2">
                  {[{ value: 'percentage', label: '%' }, { value: 'fixed', label: 'R$' }].map((t) => (
                    <button key={t.value} onClick={() => setForm({ ...form, discount_type: t.value })} className={`flex-1 px-3 py-2.5 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${form.discount_type === t.value ? 'bg-primary-500 text-background-50 border-primary-500' : 'bg-background-50 border-background-200/70 text-foreground-600 hover:bg-background-100'}`}>{t.label}</button>
                  ))}
                </div>
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Valor do desconto *</span>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-foreground-400">{form.discount_type === 'percentage' ? '%' : 'R$'}</span>
                  <input type="number" value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: e.target.value })} placeholder="10" className="w-full pl-8 pr-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
                </div>
              </label>
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Aplicar a</span>
                <div className="grid grid-cols-3 gap-2">
                  {[{ value: 'all', label: 'Toda a loja', icon: 'ri-store-2-line' }, { value: 'category', label: 'Categoria', icon: 'ri-price-tag-3-line' }, { value: 'products', label: 'Produtos', icon: 'ri-shopping-bag-line' }].map((o) => (
                    <button key={o.value} onClick={() => setForm({ ...form, applies_to: o.value })} className={`flex flex-col items-center gap-1 px-2 py-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${form.applies_to === o.value ? 'bg-primary-500 text-background-50 border-primary-500' : 'bg-background-50 border-background-200/70 text-foreground-600 hover:bg-background-100'}`}>
                      <span className="w-4 h-4 flex items-center justify-center"><i className={o.icon}></i></span>
                      {o.label}
                    </button>
                  ))}
                </div>
              </label>

              {form.applies_to === 'category' && (
                <label className="sm:col-span-2">
                  <span className="block text-xs font-medium text-foreground-600 mb-1.5">Categoria *</span>
                  <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900">
                    <option value="">Selecione...</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
              )}

              {form.applies_to === 'products' && (
                <div className="sm:col-span-2">
                  <span className="block text-xs font-medium text-foreground-600 mb-1.5">Produtos * ({form.product_ids.length} selecionados)</span>
                  <div className="max-h-44 overflow-y-auto border border-background-200/70 rounded-lg divide-y divide-background-100">
                    {products.length === 0 && <p className="px-3 py-4 text-xs text-foreground-400">Nenhum produto ativo encontrado.</p>}
                    {products.map((p) => (
                      <button key={p.id} onClick={() => toggleProduct(p.id)} className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors cursor-pointer ${form.product_ids.includes(p.id) ? 'bg-primary-50 text-primary-700' : 'text-foreground-600 hover:bg-background-100'}`}>
                        <span className={`w-4 h-4 flex items-center justify-center rounded border ${form.product_ids.includes(p.id) ? 'bg-primary-500 border-primary-500 text-background-50' : 'border-background-300'}`}>
                          {form.product_ids.includes(p.id) && <i className="ri-check-line text-[10px]"></i>}
                        </span>
                        <span className="truncate">{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Pedido mínimo (R$)</span>
                <input type="number" value={form.min_subtotal} onChange={(e) => setForm({ ...form, min_subtotal: e.target.value })} placeholder="0" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Início</span>
                <input type="datetime-local" value={form.valid_from} onChange={(e) => setForm({ ...form, valid_from: e.target.value })} className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Fim</span>
                <input type="datetime-local" value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label className="sm:col-span-2 flex items-center gap-2.5">
                <button onClick={() => setForm({ ...form, active: !form.active })} className={`relative w-10 h-6 rounded-full transition-colors cursor-pointer ${form.active ? 'bg-primary-500' : 'bg-background-200'}`}>
                  <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-background-50 transition-transform ${form.active ? 'translate-x-5' : 'translate-x-0.5'}`}></span>
                </button>
                <span className="text-sm text-foreground-700">Promoção ativa</span>
              </label>
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setFormOpen(false)} className="flex-1 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">Cancelar</button>
              <button onClick={handleSave} disabled={busy} className="flex-1 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap">{busy ? 'Salvando...' : editing ? 'Salvar alterações' : 'Criar promoção'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-background-50 w-full max-w-sm rounded-xl p-5">
            <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4 rounded-full bg-accent-50"><i className="ri-delete-bin-6-line text-accent-600 text-xl"></i></span>
            <h3 className="text-center font-heading font-semibold text-foreground-900 mb-1">Excluir promoção?</h3>
            <p className="text-center text-xs text-foreground-500 mb-5">A promoção <strong className="text-foreground-800">{deleting.name}</strong> será removida permanentemente.</p>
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