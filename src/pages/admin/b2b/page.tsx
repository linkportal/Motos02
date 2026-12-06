import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell, { type SectionView } from '@/components/feature/SectionShell';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import ConfirmDialog from '@/components/base/ConfirmDialog';
import { useB2B, type B2BCustomer, type B2BPriceItem } from '@/hooks/useB2B';
import B2BDashboard from './components/B2BDashboard';
import CustomerFormModal from './components/CustomerFormModal';
import PriceItemModal from './components/PriceItemModal';

function fmtBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  active: { label: 'Ativo', cls: 'bg-primary-100 text-primary-700' },
  pending: { label: 'Aguardando', cls: 'bg-accent-100 text-accent-700' },
  inactive: { label: 'Inativo', cls: 'bg-background-200 text-foreground-500' },
};

export default function B2BPage() {
  const {
    customers,
    priceItems,
    products,
    loading,
    error,
    loadAll,
    saveCustomer,
    deleteCustomer,
    savePriceItem,
    deletePriceItem,
  } = useB2B();

  const [searchParams, setSearchParams] = useSearchParams();
  const view: SectionView = searchParams.get('view') === 'grid' ? 'grid' : 'dashboard';
  const [activeTab, setActiveTab] = useState<'customers' | 'prices'>('customers');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [customerModal, setCustomerModal] = useState<{ open: boolean; editing: B2BCustomer | null }>({ open: false, editing: null });
  const [priceModal, setPriceModal] = useState<{ open: boolean; editing: B2BPriceItem | null; customerId?: number }>({ open: false, editing: null });
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'customer' | 'price'; id: number; label: string } | null>(null);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const setView = (next: SectionView) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'grid') params.set('view', 'grid');
    else params.set('view', 'dashboard');
    setSearchParams(params, { replace: true });
  };

  const itemsByCustomer = useMemo(() => {
    const map = new Map<number, number>();
    for (const p of priceItems) map.set(p.customer_id, (map.get(p.customer_id) || 0) + 1);
    return map;
  }, [priceItems]);

  const handleSaveCustomer = async (data: Record<string, unknown>) => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await saveCustomer(data);
      if (!res.ok) throw new Error(res.error || 'Erro ao salvar');
      setCustomerModal({ open: false, editing: null });
      setStatusMsg({ type: 'success', text: data.id ? 'Cliente atualizado!' : 'Cliente cadastrado!' });
      await loadAll();
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrice = async (data: Record<string, unknown>) => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await savePriceItem(data);
      if (!res.ok) throw new Error(res.error || 'Erro ao salvar');
      setPriceModal({ open: false, editing: null });
      setStatusMsg({ type: 'success', text: data.id ? 'Tabela de preço atualizada!' : 'Tabela de preço criada!' });
      await loadAll();
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = deleteTarget.type === 'customer' ? await deleteCustomer(deleteTarget.id) : await deletePriceItem(deleteTarget.id);
      if (!res.ok) throw new Error(res.error || 'Erro ao excluir');
      setStatusMsg({ type: 'success', text: deleteTarget.type === 'customer' ? 'Cliente removido.' : 'Item de preço removido.' });
      setDeleteTarget(null);
      await loadAll();
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao excluir' });
    } finally {
      setSaving(false);
    }
  };

  const customerColumns: GridColumn<B2BCustomer>[] = [
    {
      key: 'name',
      label: 'Cliente',
      width: 230,
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => <span className="font-medium text-foreground-800 whitespace-nowrap">{r.name}</span>,
    },
    { key: 'document', label: 'CNPJ/CPF', width: 150, sortable: true, sortValue: (r) => r.document || '', render: (r) => <span className="text-foreground-600 whitespace-nowrap">{r.document || '—'}</span> },
    { key: 'contact_name', label: 'Contato', width: 140, sortable: true, sortValue: (r) => r.contact_name || '', render: (r) => <span className="text-foreground-600 whitespace-nowrap">{r.contact_name || '—'}</span> },
    { key: 'email', label: 'E-mail', width: 200, sortable: true, sortValue: (r) => r.email || '', render: (r) => <span className="text-foreground-600 whitespace-nowrap">{r.email || '—'}</span> },
    { key: 'phone', label: 'Telefone', width: 160, sortable: true, sortValue: (r) => r.phone || '', render: (r) => <span className="text-foreground-600 whitespace-nowrap">{r.phone || '—'}</span> },
    { key: 'city', label: 'Cidade', width: 130, sortable: true, sortValue: (r) => r.city || '', render: (r) => <span className="text-foreground-600 whitespace-nowrap">{r.city || '—'}</span> },
    { key: 'state', label: 'UF', width: 70, align: 'center', sortable: true, sortValue: (r) => r.state || '', render: (r) => <span className="text-foreground-600 whitespace-nowrap">{r.state || '—'}</span> },
    { key: 'payment_terms', label: 'Pagamento', width: 140, sortable: true, sortValue: (r) => r.payment_terms || '', render: (r) => <span className="text-foreground-600 whitespace-nowrap">{r.payment_terms || '—'}</span> },
    {
      key: 'min_order_value',
      label: 'Pedido mín.',
      width: 120,
      align: 'right',
      sortable: true,
      sortValue: (r) => r.min_order_value,
      render: (r) => <span className="text-foreground-700 whitespace-nowrap">{r.min_order_value > 0 ? fmtBRL(r.min_order_value) : '—'}</span>,
    },
    {
      key: 'items',
      label: 'Itens',
      width: 80,
      align: 'center',
      sortable: true,
      sortValue: (r) => itemsByCustomer.get(r.id) || 0,
      render: (r) => <span className="text-foreground-700 whitespace-nowrap">{itemsByCustomer.get(r.id) || 0}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      width: 120,
      align: 'center',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => {
        const meta = STATUS_META[r.status] || STATUS_META.active;
        return <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${meta.cls}`}>{meta.label}</span>;
      },
    },
    {
      key: 'actions',
      label: '',
      width: 120,
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button onClick={() => { setActiveTab('prices'); setView('grid'); setPriceModal({ open: true, editing: null, customerId: r.id }); }} className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer" title="Adicionar preço negociado">
            <i className="ri-price-tag-3-line text-sm"></i>
          </button>
          <button onClick={() => setCustomerModal({ open: true, editing: r })} className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer" title="Editar">
            <i className="ri-pencil-line text-sm"></i>
          </button>
          <button onClick={() => setDeleteTarget({ type: 'customer', id: r.id, label: r.name })} className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-red-50 text-red-500 cursor-pointer" title="Excluir">
            <i className="ri-delete-bin-line text-sm"></i>
          </button>
        </div>
      ),
    },
  ];

  const priceColumns: GridColumn<B2BPriceItem>[] = [
    {
      key: 'customer',
      label: 'Cliente',
      width: 220,
      sortable: true,
      sortValue: (r) => r.customer?.name || '',
      render: (r) => <span className="text-foreground-800 whitespace-nowrap">{r.customer?.name || `#${r.customer_id}`}</span>,
    },
    {
      key: 'product_name',
      label: 'Produto',
      width: 240,
      sortable: true,
      sortValue: (r) => r.product_name || '',
      render: (r) => <span className="text-foreground-700 whitespace-nowrap">{r.product_name || `#${r.product_id ?? '—'}`}</span>,
    },
    { key: 'sku', label: 'SKU', width: 110, sortable: true, sortValue: (r) => r.sku || '', render: (r) => <span className="text-foreground-500 whitespace-nowrap">{r.sku || '—'}</span> },
    {
      key: 'list_price',
      label: 'Preço de tabela',
      width: 130,
      align: 'right',
      sortable: true,
      sortValue: (r) => r.list_price || 0,
      render: (r) => <span className="text-foreground-600 whitespace-nowrap">{(r.list_price ?? 0) > 0 ? fmtBRL(r.list_price as number) : '—'}</span>,
    },
    {
      key: 'discount_percentage',
      label: 'Desconto',
      width: 100,
      align: 'center',
      sortable: true,
      sortValue: (r) => r.discount_percentage,
      render: (r) => <span className="font-semibold text-accent-700 whitespace-nowrap">{r.discount_percentage.toFixed(1)}%</span>,
    },
    {
      key: 'unit_price',
      label: 'Preço negociado',
      width: 140,
      align: 'right',
      sortable: true,
      sortValue: (r) => r.unit_price,
      render: (r) => <span className="font-bold text-primary-700 whitespace-nowrap">{fmtBRL(r.unit_price)}</span>,
    },
    {
      key: 'min_quantity',
      label: 'Qtd. mín.',
      width: 90,
      align: 'center',
      sortable: true,
      sortValue: (r) => r.min_quantity,
      render: (r) => <span className="text-foreground-600 whitespace-nowrap">{r.min_quantity > 0 ? r.min_quantity : '—'}</span>,
    },
    {
      key: 'min_value',
      label: 'Valor mín.',
      width: 120,
      align: 'right',
      sortable: true,
      sortValue: (r) => r.min_value,
      render: (r) => <span className="text-foreground-600 whitespace-nowrap">{r.min_value > 0 ? fmtBRL(r.min_value) : '—'}</span>,
    },
    {
      key: 'active',
      label: 'Status',
      width: 100,
      align: 'center',
      sortable: true,
      sortValue: (r) => (r.active ? 1 : 0),
      render: (r) => (
        r.active
          ? <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary-100 text-primary-700 whitespace-nowrap">Ativa</span>
          : <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-background-200 text-foreground-500 whitespace-nowrap">Inativa</span>
      ),
    },
    {
      key: 'actions',
      label: '',
      width: 90,
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button onClick={() => setPriceModal({ open: true, editing: r })} className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer" title="Editar">
            <i className="ri-pencil-line text-sm"></i>
          </button>
          <button onClick={() => setDeleteTarget({ type: 'price', id: r.id, label: r.product_name || 'este item' })} className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-red-50 text-red-500 cursor-pointer" title="Excluir">
            <i className="ri-delete-bin-line text-sm"></i>
          </button>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      <SectionShell
        title="B2B / Atacado"
        subtitle="Clientes atacadistas e suas tabelas de preço negociadas (desconto, quantidade e valor mínimos)"
        view={view}
        dashboardLabel="Painel B2B"
        gridLabel="Tabela"
        actions={
          <>
            <button
              onClick={() => setPriceModal({ open: true, editing: null })}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-secondary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-secondary-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-price-tag-3-line"></i></span>
              Nova tabela de preço
            </button>
            <button
              onClick={() => setCustomerModal({ open: true, editing: null })}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
              Novo cliente
            </button>
          </>
        }
        dashboard={<B2BDashboard customers={customers} priceItems={priceItems} loading={loading} onOpenCustomer={(c) => setCustomerModal({ open: true, editing: c })} />}
        grid={
          <>
            <div className="mb-4 inline-flex items-center gap-1 flex-wrap bg-background-100 rounded-full p-1 w-fit">
              {([
                { key: 'customers', label: 'Clientes Atacadistas', icon: 'ri-building-2-line' },
                { key: 'prices', label: 'Tabelas de Preço', icon: 'ri-price-tag-3-line' },
              ] as { key: 'customers' | 'prices'; label: string; icon: string }[]).map((t) => (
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

            {activeTab === 'customers' ? (
              <Grid
                columns={customerColumns}
                rows={customers}
                rowKey={(r) => r.id}
                density="compact"
                loading={loading}
                searchable
                searchPlaceholder="Buscar cliente, contato ou cidade..."
                searchKeys={(r) => [r.name, r.document || '', r.contact_name || '', r.email || '', r.city || '']}
                initialSort={{ key: 'name', direction: 'asc' }}
                emptyMessage="Nenhum cliente atacadista cadastrado"
                emptyHint="Use o botão «Novo cliente» para cadastrar quem compra em volume."
              />
            ) : (
              <Grid
                columns={priceColumns}
                rows={priceItems}
                rowKey={(r) => r.id}
                density="compact"
                loading={loading}
                searchable
                searchPlaceholder="Buscar cliente ou produto..."
                searchKeys={(r) => [r.customer?.name || '', r.product_name || '', r.sku || '']}
                initialSort={{ key: 'customer', direction: 'asc' }}
                emptyMessage="Nenhuma tabela de preço cadastrada"
                emptyHint="Crie condições negociadas por cliente (desconto, quantidade e valor mínimos)."
              />
            )}
          </>
        }
      />

      {customerModal.open && (
        <CustomerFormModal
          editing={customerModal.editing}
          saving={saving}
          onClose={() => setCustomerModal({ open: false, editing: null })}
          onSave={handleSaveCustomer}
        />
      )}

      {priceModal.open && (
        <PriceItemModal
          editing={priceModal.editing}
          customers={customers}
          products={products}
          defaultCustomerId={priceModal.customerId}
          saving={saving}
          onClose={() => setPriceModal({ open: false, editing: null })}
          onSave={handleSavePrice}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={deleteTarget.type === 'customer' ? 'Excluir cliente atacadista' : 'Excluir item de preço'}
          message={
            deleteTarget.type === 'customer'
              ? `Remover o cliente "${deleteTarget.label}"? Todas as tabelas de preço dele serão removidas.`
              : `Remover a condição de preço de "${deleteTarget.label}"?`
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