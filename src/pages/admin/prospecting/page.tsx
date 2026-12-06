import { useEffect, useMemo, useState } from 'react';
import AdminLayout from '@/components/feature/AdminLayout';
import DataTable, { type Column } from '@/components/feature/DataTable';
import { refColumn } from '@/components/feature/RefColumn';
import ConfirmDialog from '@/components/base/ConfirmDialog';
import { useProspecting, type SupplierListing, type ProspectSupplier } from '@/hooks/useProspecting';
import ListingFormModal from './components/ListingFormModal';
import LinkProductModal from './components/LinkProductModal';
import LinkToComparatorModal from './components/LinkToComparatorModal';
import CreatePurchaseOrderModal from './components/CreatePurchaseOrderModal';

const SOURCE_META: Record<string, { label: string; chip: string; icon: string }> = {
  china_direto: { label: 'China (direto)', chip: 'bg-red-100 text-red-700', icon: 'ri-flight-takeoff-line' },
  brasil: { label: 'Brasil', chip: 'bg-green-100 text-green-700', icon: 'ri-map-pin-2-line' },
  revenda: { label: 'Revenda', chip: 'bg-secondary-100 text-secondary-700', icon: 'ri-store-2-line' },
};

const STATUS_META: Record<string, { label: string; chip: string }> = {
  novo: { label: 'Novo', chip: 'bg-background-200 text-foreground-600' },
  avaliando: { label: 'Avaliando', chip: 'bg-amber-100 text-amber-700' },
  vinculado: { label: 'Vinculado', chip: 'bg-green-100 text-green-700' },
  descartado: { label: 'Descartado', chip: 'bg-red-100 text-red-600' },
};

function fmt(value: number | null, currency: string): string {
  const n = Number(value || 0);
  const code = currency === 'BRL' ? 'BRL' : currency === 'USD' ? 'USD' : currency === 'CNY' ? 'CNY' : 'EUR';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: code });
}

export default function AdminProspecting() {
  const { listings, products, suppliers, loading, error, loadListings, loadOptions, saveListing, deleteListing, linkListing, linkToComparador, createPurchaseOrder, saveSupplierSource } = useProspecting();

  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | string>('all');
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // modals
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierListing | null>(null);
  const [linkTarget, setLinkTarget] = useState<SupplierListing | null>(null);
  const [comparatorTarget, setComparatorTarget] = useState<SupplierListing | null>(null);
  const [orderTarget, setOrderTarget] = useState<SupplierListing | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SupplierListing | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    loadListings();
    loadOptions();
  }, [loadListings, loadOptions]);

  const productMap = useMemo(() => {
    const m = new Map<number, { id: number; name: string; price: number }>();
    for (const p of products) m.set(p.id, p);
    return m;
  }, [products]);

  const supplierMap = useMemo(() => {
    const m = new Map<number, ProspectSupplier>();
    for (const s of suppliers) m.set(s.id, s);
    return m;
  }, [suppliers]);

  const filtered = useMemo(() => {
    let rows = listings;
    if (sourceFilter !== 'all') rows = rows.filter((l) => l.source_type === sourceFilter);
    if (statusFilter !== 'all') rows = rows.filter((l) => l.status === statusFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((l) =>
        l.product_name.toLowerCase().includes(q) ||
        (l.sku || '').toLowerCase().includes(q) ||
        (l.supplier?.name || '').toLowerCase().includes(q) ||
        l.platform.toLowerCase().includes(q)
      );
    }
    return rows;
  }, [listings, sourceFilter, statusFilter, search]);

  const stats = useMemo(() => {
    const total = listings.length;
    const bySource = {
      china_direto: listings.filter((l) => l.source_type === 'china_direto').length,
      brasil: listings.filter((l) => l.source_type === 'brasil').length,
      revenda: listings.filter((l) => l.source_type === 'revenda').length,
    };
    const linked = listings.filter((l) => l.status === 'vinculado' && l.product_id).length;
    const avaliando = listings.filter((l) => l.status === 'avaliando').length;
    const potential = listings.reduce((sum, l) => {
      if (!l.product_id || !l.product) return sum;
      const p = productMap.get(l.product_id);
      if (!p) return sum;
      const saving = (p.price || 0) - (l.price || 0);
      return sum + (saving > 0 ? saving : 0);
    }, 0);
    return { total, bySource, linked, avaliando, potential };
  }, [listings, productMap]);

  const columns: Column<SupplierListing>[] = [
    refColumn<SupplierListing>((r) => r.id),
    {
      key: 'product_name',
      label: 'Item Garimpado',
      sortable: true,
      sortValue: (r) => r.product_name,
      render: (r) => (
        <div className="min-w-0">
          <p className="text-sm text-foreground-800 truncate">{r.product_name}</p>
          <p className="text-[10px] text-foreground-400 flex items-center gap-1">
            <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-price-tag-3-line"></i></span>
            {r.sku || 'sem SKU'} · {r.platform}
          </p>
        </div>
      ),
    },
    {
      key: 'supplier',
      label: 'Fornecedor',
      sortable: true,
      sortValue: (r) => r.supplier?.name || '',
      render: (r) => (
        <>
          <p className="text-sm text-foreground-700 whitespace-nowrap">{r.supplier?.name || '—'}</p>
          <p className="text-[10px] text-foreground-400">{r.supplier?.country || ''}</p>
        </>
      ),
    },
    {
      key: 'source_type',
      label: 'Origem',
      sortable: true,
      sortValue: (r) => SOURCE_META[r.source_type]?.label || '',
      render: (r) => {
        const meta = SOURCE_META[r.source_type] || SOURCE_META.revenda;
        return (
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${meta.chip}`}>
            <span className="w-3 h-3 flex items-center justify-center"><i className={meta.icon}></i></span>
            {meta.label}
          </span>
        );
      },
    },
    {
      key: 'price',
      label: 'Preço',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.price || 0,
      render: (r) => <p className="text-sm font-semibold text-foreground-800 whitespace-nowrap">{fmt(r.price, r.currency)}</p>,
    },
    {
      key: 'product',
      label: 'Produto do Catálogo',
      sortable: true,
      sortValue: (r) => productMap.get(r.product_id || 0)?.name || '',
      render: (r) => {
        const p = productMap.get(r.product_id || 0);
        return p ? (
          <p className="text-xs text-foreground-700 whitespace-nowrap">{p.name}</p>
        ) : (
          <span className="text-xs text-foreground-400">—</span>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      sortValue: (r) => STATUS_META[r.status]?.label || r.status,
      render: (r) => (
        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${STATUS_META[r.status]?.chip || 'bg-background-200 text-foreground-600'}`}>
          {STATUS_META[r.status]?.label || r.status}
        </span>
      ),
    },
    {
      key: 'lead_time_days',
      label: 'Prazo',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.lead_time_days || 0,
      render: (r) => <p className="text-xs text-foreground-600 whitespace-nowrap">{r.lead_time_days ? `${r.lead_time_days}d` : '—'}</p>,
    },
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => { setLinkTarget(r); }} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-primary-100 text-primary-600 cursor-pointer" title="Vincular / alterar produto do catálogo">
            <i className="ri-link text-sm"></i>
          </button>
          <button
            onClick={() => setComparatorTarget(r)}
            disabled={!r.product_id}
            className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-accent-100 text-accent-600 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
            title={r.product_id ? 'Criar ligação no Comparador' : 'Vincule a um produto primeiro'}
          >
            <i className="ri-exchange-funds-line text-sm"></i>
          </button>
          <button
            onClick={() => setOrderTarget(r)}
            disabled={!r.supplier_id}
            className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-green-100 text-green-600 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
            title={r.supplier_id ? 'Gerar Ordem de Compra' : 'Sem fornecedor vinculado'}
          >
            <i className="ri-shopping-basket-2-line text-sm"></i>
          </button>
          <button onClick={() => { setEditing(r); setFormOpen(true); }} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer" title="Editar">
            <i className="ri-pencil-line text-sm"></i>
          </button>
          <button onClick={() => setDeleteTarget(r)} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-red-50 text-red-500 cursor-pointer" title="Excluir">
            <i className="ri-delete-bin-line text-sm"></i>
          </button>
        </div>
      ),
    },
  ];

  const handleSave = async (data: Record<string, unknown>) => {
    const res = await saveListing(data);
    if (res.ok) {
      setStatusMsg({ type: 'success', text: editing ? 'Item atualizado!' : 'Item garimpado adicionado!' });
      await loadListings();
    }
    return res;
  };

  const handleLink = async (productId: number | null) => {
    if (!linkTarget) return { ok: false, error: 'Item inválido.' };
    const res = await linkListing(linkTarget.id, productId);
    if (res.ok) {
      setStatusMsg({ type: 'success', text: productId ? 'Item vinculado ao produto do catálogo!' : 'Vínculo removido.' });
      await loadListings();
    }
    return res;
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    const res = await deleteListing(deleteTarget.id);
    setSaving(false);
    if (res.ok) {
      setStatusMsg({ type: 'success', text: 'Item removido.' });
      setDeleteTarget(null);
      await loadListings();
    } else {
      setStatusMsg({ type: 'error', text: res.error || 'Erro ao excluir.' });
      setDeleteTarget(null);
    }
  };

  const handleLinkToComparator = async (productId: number, markup: number) => {
    if (!comparatorTarget) return { ok: false, error: 'Item inválido.' };
    const res = await linkToComparador(comparatorTarget.id, productId, markup);
    if (res.ok) {
      setStatusMsg({ type: 'success', text: 'Ligação criada no Comparador de Fornecedores!' });
      await loadListings();
    }
    return res;
  };

  const handleCreateOrder = async (quantity: number) => {
    if (!orderTarget) return { ok: false, error: 'Item inválido.' };
    const res = await createPurchaseOrder(orderTarget.id, quantity);
    if (res.ok) {
      setStatusMsg({ type: 'success', text: `Ordem de Compra gerada (OC-${orderTarget.id})! Item marcado como vinculado.` });
      await loadListings();
    }
    return res;
  };

  const handleSupplierSource = async (supplier: ProspectSupplier, sourceType: string) => {
    const res = await saveSupplierSource(supplier.id, sourceType);
    if (res.ok) {
      setStatusMsg({ type: 'success', text: `Fornecedor "${supplier.name}" classificado como ${SOURCE_META[sourceType]?.label || sourceType}.` });
      await loadOptions();
      await loadListings();
    } else {
      setStatusMsg({ type: 'error', text: res.error || 'Erro ao classificar fornecedor.' });
    }
  };

  const sourceTabs = [
    { value: 'all', label: 'Todos', count: listings.length },
    { value: 'china_direto', label: 'China direto', count: stats.bySource.china_direto },
    { value: 'brasil', label: 'Brasil', count: stats.bySource.brasil },
    { value: 'revenda', label: 'Revendas', count: stats.bySource.revenda },
  ];

  return (
    <AdminLayout>
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">Garimpo de Fornecedores</h1>
            <p className="text-sm text-foreground-500">Ache itens similares de outros fornecedores, compare preços e vincule ao catálogo</p>
          </div>
          <button
            onClick={() => { setEditing(null); setFormOpen(true); }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
            Novo Item
          </button>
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

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] uppercase tracking-wide text-foreground-400">Itens Garimpados</p>
              <span className="w-7 h-7 rounded-lg bg-primary-100 flex items-center justify-center text-primary-700">
                <i className="ri-search-eye-line text-sm"></i>
              </span>
            </div>
            <p className="font-heading font-bold text-2xl text-foreground-900">{stats.total}</p>
            <p className="text-[11px] text-foreground-500 mt-1">{stats.avaliando} em avaliação</p>
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] uppercase tracking-wide text-foreground-400">Vinculados</p>
              <span className="w-7 h-7 rounded-lg bg-green-100 flex items-center justify-center text-green-700">
                <i className="ri-link text-sm"></i>
              </span>
            </div>
            <p className="font-heading font-bold text-2xl text-foreground-900">{stats.linked}</p>
            <p className="text-[11px] text-foreground-500 mt-1">ligados a produtos do catálogo</p>
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] uppercase tracking-wide text-foreground-400">Economia Potencial</p>
              <span className="w-7 h-7 rounded-lg bg-accent-100 flex items-center justify-center text-accent-700">
                <i className="ri-money-dollar-circle-line text-sm"></i>
              </span>
            </div>
            <p className="font-heading font-bold text-2xl text-foreground-900 whitespace-nowrap">{fmt(stats.potential, 'BRL')}</p>
            <p className="text-[11px] text-foreground-500 mt-1">diferença vs. preço do catálogo</p>
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] uppercase tracking-wide text-foreground-400">Fornecedores</p>
              <span className="w-7 h-7 rounded-lg bg-secondary-100 flex items-center justify-center text-secondary-700">
                <i className="ri-team-line text-sm"></i>
              </span>
            </div>
            <p className="font-heading font-bold text-2xl text-foreground-900">{suppliers.length}</p>
            <p className="text-[11px] text-foreground-500 mt-1">ativos cadastrados</p>
          </div>
        </div>

        {/* Classificação de fornecedores por origem */}
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h2 className="font-heading font-semibold text-foreground-900 text-sm">Classificar Fornecedores por Origem</h2>
              <p className="text-xs text-foreground-500 mt-0.5">Direto da China, do Brasil ou revendas (Mercado Livre, AliExpress, Shopee)</p>
            </div>
          </div>
          {suppliers.length === 0 ? (
            <p className="text-sm text-foreground-500 py-4 text-center">Nenhum fornecedor ativo cadastrado.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {suppliers.map((s) => (
                <div key={s.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-background-200/70 bg-background-50">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground-800 truncate">{s.name}</p>
                    <p className="text-[10px] text-foreground-400">{s.country} · {s.platform}</p>
                  </div>
                  <select
                    value={s.source_type || 'brasil'}
                    onChange={(e) => handleSupplierSource(s, e.target.value)}
                    className="px-2 py-1.5 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-800 cursor-pointer"
                  >
                    <option value="china_direto">China direto</option>
                    <option value="brasil">Brasil</option>
                    <option value="revenda">Revenda</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Filtros */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
          <div className="relative flex-1 max-w-md">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
              <i className="ri-search-line text-foreground-400 text-sm"></i>
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar item, SKU, fornecedor ou canal..."
              className="w-full pl-9 pr-4 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-800 cursor-pointer"
            >
              <option value="all">Todos os status</option>
              <option value="novo">Novo</option>
              <option value="avaliando">Avaliando</option>
              <option value="vinculado">Vinculado</option>
              <option value="descartado">Descartado</option>
            </select>
            <button
              onClick={loadListings}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-refresh-line"></i></span>
              Atualizar
            </button>
          </div>
        </div>

        {/* Abas de origem */}
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          {sourceTabs.map((t) => (
            <button
              key={t.value}
              onClick={() => setSourceFilter(t.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                sourceFilter === t.value
                  ? 'bg-primary-500 text-background-50'
                  : 'bg-background-100 text-foreground-600 hover:bg-background-200'
              }`}
            >
              {t.label} <span className="opacity-70">({t.count})</span>
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
            {error}
            <button onClick={loadListings} className="ml-auto px-3 py-1 bg-red-600 text-white text-xs rounded-md cursor-pointer whitespace-nowrap">Tentar Novamente</button>
          </div>
        )}

        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(r) => r.id}
          loading={loading}
          emptyMessage="Nenhum item garimpado"
          emptyHint="Clique em 'Novo Item' para registrar um item achado em outro fornecedor."
          searchPlaceholder=""
          initialSort={{ key: 'created_at', direction: 'desc' }}
          variant="detail"
          name="Detalhes do item"
          selectedKey={selectedId}
          onSelectRow={(r) => setSelectedId((prev) => (prev === r.id ? null : r.id))}
          detailContent={(r) => {
            const linkedProduct = productMap.get(r.product_id || 0);
            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1.5">Item</p>
                  <p className="text-sm text-foreground-800">{r.product_name}</p>
                  {r.sku && <p className="text-xs text-foreground-500 mt-0.5">SKU: {r.sku}</p>}
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1.5">Fornecedor</p>
                  <p className="text-sm text-foreground-700">{r.supplier?.name || '—'}</p>
                  <p className="text-xs text-foreground-500 mt-0.5">{r.supplier?.country || ''} · {r.platform}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1.5">Condições</p>
                  <p className="text-sm text-foreground-700 whitespace-nowrap">{fmt(r.price, r.currency)}</p>
                  <p className="text-xs text-foreground-500 mt-0.5">
                    {r.min_order_qty ? `Mín. ${r.min_order_qty} un` : 'Mín. —'} · {r.lead_time_days ? `Prazo ${r.lead_time_days}d` : 'Prazo —'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1.5">Produto do Catálogo</p>
                  {linkedProduct ? (
                    <>
                      <p className="text-sm text-foreground-700">{linkedProduct.name}</p>
                      {linkedProduct.price != null && (
                        <p className="text-xs text-foreground-500 mt-0.5">
                          Catálogo: {linkedProduct.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-foreground-400">Não vinculado</p>
                  )}
                  <button
                    onClick={(e) => { e.stopPropagation(); setLinkTarget(r); }}
                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-primary-500 text-background-50 hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="w-3.5 h-3.5 flex items-center justify-center"><i className={linkedProduct ? 'ri-edit-line' : 'ri-link'}></i></span>
                    {linkedProduct ? 'Alterar vínculo' : 'Vincular produto'}
                  </button>
                </div>
                {r.notes && (
                  <div className="sm:col-span-2 lg:col-span-4">
                    <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1.5">Observações</p>
                    <p className="text-sm text-foreground-600">{r.notes}</p>
                  </div>
                )}
                {r.url && (
                  <div className="sm:col-span-2 lg:col-span-4">
                    <a
                      href={r.url}
                      target="_blank"
                      rel="nofollow noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:underline cursor-pointer"
                    >
                      <span className="w-4 h-4 flex items-center justify-center"><i className="ri-external-link-line"></i></span>
                      Ver anúncio original
                    </a>
                  </div>
                )}
              </div>
            );
          }}
        />
      </div>

      {formOpen && (
        <ListingFormModal
          suppliers={suppliers}
          initial={editing}
          onSave={handleSave}
          onClose={() => setFormOpen(false)}
        />
      )}

      {linkTarget && (
        <LinkProductModal
          products={products}
          currentProductId={linkTarget.product_id}
          itemName={linkTarget.product_name}
          onLink={handleLink}
          onClose={() => setLinkTarget(null)}
        />
      )}

      {comparatorTarget && (
        <LinkToComparatorModal
          item={comparatorTarget}
          productName={productMap.get(comparatorTarget.product_id || 0)?.name || null}
          productPrice={productMap.get(comparatorTarget.product_id || 0)?.price ?? null}
          onSave={handleLinkToComparator}
          onClose={() => setComparatorTarget(null)}
        />
      )}

      {orderTarget && (
        <CreatePurchaseOrderModal
          item={orderTarget}
          onCreate={handleCreateOrder}
          onClose={() => setOrderTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Excluir item garimpado"
          message={`Remover "${deleteTarget.product_name}" da lista de garimpagem? Essa ação não pode ser desfeita.`}
          confirmLabel="Excluir"
          busy={saving}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </AdminLayout>
  );
}