import { useState } from 'react';
import AdminLayout from '@/components/feature/AdminLayout';
import { useAutomation } from '@/hooks/useAutomation';
import ReplenishmentTab from './components/ReplenishmentTab';
import ProductCreationTab from './components/ProductCreationTab';
import PaymentSyncTab from './components/PaymentSyncTab';

const TABS = [
  { id: 'config', label: 'Visão Geral', icon: 'ri-settings-4-line' },
  { id: 'replenishment', label: 'Reposição de Estoque', icon: 'ri-refresh-line' },
  { id: 'product', label: 'Cadastro 1 Clique', icon: 'ri-magic-line' },
  { id: 'payments', label: 'Pagamentos Sincronizados', icon: 'ri-exchange-funds-line' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function AdminAutomations() {
  const {
    state, loading, error, saving, refetch,
    saveConfig, setProductMinStock, createReplenishmentOrders, createProductFromListing, applyPaymentSync,
  } = useAutomation();

  const [tab, setTab] = useState<TabId>('config');
  const [generating, setGenerating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const toggleReplenishment = (v: boolean) => {
    saveConfig({ replenishment_enabled: v });
    setStatusMsg({ type: 'success', text: v ? 'Reposição automática ativada!' : 'Reposição automática desativada.' });
  };

  const handleDefaultMin = (v: number) => {
    saveConfig({ default_min_stock: v });
  };

  const handleAutoCreate = (v: boolean) => {
    saveConfig({ auto_create_orders: v });
    setStatusMsg({ type: 'success', text: v ? 'As OCs serão geradas automaticamente.' : 'As OCs serão apenas sugeridas.' });
  };

  const handleTogglePayments = (v: boolean) => {
    saveConfig({ payment_sync_enabled: v });
    setStatusMsg({ type: 'success', text: v ? 'Sincronização de pagamentos ativada!' : 'Sincronização de pagamentos desativada.' });
  };

  const handlePercent = (v: number) => {
    saveConfig({ payment_allocation_percent: v });
  };

  const handleSourceAccount = (id: number | null) => {
    saveConfig({ payment_source_account_id: id });
  };

  const handleSetMinStock = async (id: number, min: number | null) => {
    await setProductMinStock(id, min);
    await refetch();
    setStatusMsg({ type: 'success', text: 'Estoque mínimo atualizado.' });
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setStatusMsg(null);
    try {
      // Agrupa por fornecedor usando o custo do vínculo primário
      const grouped = new Map<number, { supplier_id: number; items: { product_id: number; product_name: string; quantity: number; unit_price: number }[] }>();
      for (const p of state.replenishment.needs_order) {
        const supplierId = p.supplier?.supplier_id != null ? Number(p.supplier.supplier_id) : null;
        if (!supplierId) continue;
        if (!grouped.has(supplierId)) grouped.set(supplierId, { supplier_id: supplierId, items: [] });
        const unit = p.supplier?.cost_price != null ? Number(p.supplier.cost_price) : p.price;
        grouped.get(supplierId)!.items.push({
          product_id: p.id,
          product_name: p.name,
          quantity: p.suggested_quantity,
          unit_price: unit,
        });
      }
      const orders = [...grouped.values()].filter((o) => o.items.length > 0);
      if (orders.length === 0) {
        setStatusMsg({ type: 'error', text: 'Nenhum produto abaixo do mínimo com fornecedor vinculado.' });
        return;
      }
      const created = await createReplenishmentOrders(orders);
      setStatusMsg({ type: 'success', text: `${created.length} OC(s) de reposição criada(s)! Revise em Ordens de Compra.` });
      await refetch();
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao gerar OCs.' });
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateListing = async (listingId: number, categoryId: number | null, markup: number) => {
    const res = await createProductFromListing(listingId, categoryId, markup);
    return res;
  };

  const handleCreateMany = async (listings: { id: number }[], categoryId: number | null, markup: number) => {
    const last = listings[listings.length - 1];
    const res = await createProductFromListing(last.id, categoryId, markup);
    return res;
  };

  const handleApplyPayments = async (accountId: number) => {
    setApplying(true);
    try {
      const payments = state.plan.map((p) => ({ installment_id: p.installment_id, amount: p.amount }));
      if (payments.length === 0) return;
      await applyPaymentSync(payments, accountId);
      await refetch();
    } finally {
      setApplying(false);
    }
  };

  const counts = {
    replenishment: state.replenishment.needs_order.length,
    product: state.unlinked.length,
    payments: state.pendingPayables.length,
  };

  return (
    <AdminLayout>
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">Central de Automações</h1>
            <p className="text-sm text-foreground-500">
              Reposição de estoque, cadastro de produtos e pagamentos de fornecedores — no automático.
            </p>
          </div>
          <button
            onClick={refetch}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-refresh-line"></i></span>
            Atualizar
          </button>
        </div>

        {statusMsg && (
          <div className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
            <span className="w-4 h-4 flex items-center justify-center"><i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i></span>
            {statusMsg.text}
            <button onClick={() => setStatusMsg(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer"><i className="ri-close-line"></i></button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex items-center gap-2 mb-6 flex-wrap">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === t.id ? 'bg-primary-500 text-background-50' : 'bg-background-100 text-foreground-600 hover:bg-background-200'
              }`}
            >
              <span className="w-3.5 h-3.5 flex items-center justify-center"><i className={t.icon}></i></span>
              {t.label}
              {t.id !== 'config' && counts[t.id as 'replenishment' | 'product' | 'payments'] > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-[9px] ${tab === t.id ? 'bg-background-50/20' : 'bg-accent-100 text-accent-700'}`}>
                  {counts[t.id as 'replenishment' | 'product' | 'payments']}
                </span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-20">
            <span className="w-10 h-10 flex items-center justify-center mx-auto mb-3">
              <i className="ri-loader-4-line text-2xl text-foreground-400 animate-spin"></i>
            </span>
            <p className="text-sm text-foreground-500">Carregando automações...</p>
          </div>
        ) : error ? (
          <div className="text-center py-20">
            <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
              <i className="ri-error-warning-line text-3xl text-foreground-300"></i>
            </span>
            <p className="text-sm text-foreground-500 mb-4">{error}</p>
            <button onClick={refetch} className="px-4 py-2 bg-primary-500 text-background-50 text-sm font-medium rounded-lg cursor-pointer whitespace-nowrap">Tentar Novamente</button>
          </div>
        ) : tab === 'config' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <button onClick={() => setTab('replenishment')} className="text-left bg-background-50 border border-background-200/70 rounded-lg p-5 hover:border-primary-300 transition-colors cursor-pointer">
              <span className="w-10 h-10 rounded-lg bg-accent-100 flex items-center justify-center text-accent-700 mb-3">
                <i className="ri-refresh-line text-lg"></i>
              </span>
              <h3 className="font-heading font-semibold text-foreground-900 mb-1">Reposição automática de estoque</h3>
              <p className="text-xs text-foreground-500 leading-relaxed">
                Gera Ordens de Compra quando o estoque cai abaixo do mínimo. {counts.replenishment > 0 ? `Atualmente ${counts.replenishment} produto(s) precisam de reposição.` : 'Estoque em dia no momento.'}
              </p>
              <span className="inline-flex items-center gap-1 mt-3 text-xs font-semibold text-primary-600 whitespace-nowrap">
                Configurar <i className="ri-arrow-right-line"></i>
              </span>
            </button>

            <button onClick={() => setTab('product')} className="text-left bg-background-50 border border-background-200/70 rounded-lg p-5 hover:border-primary-300 transition-colors cursor-pointer">
              <span className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center text-primary-700 mb-3">
                <i className="ri-magic-line text-lg"></i>
              </span>
              <h3 className="font-heading font-semibold text-foreground-900 mb-1">Cadastro em 1 clique</h3>
              <p className="text-xs text-foreground-500 leading-relaxed">
                Cria produto no catálogo a partir de um calçado encontrado no fornecedor. {counts.product > 0 ? `${counts.product} item(ns) garimpado(s) aguardando.` : 'Nenhum item pendente.'}
              </p>
              <span className="inline-flex items-center gap-1 mt-3 text-xs font-semibold text-primary-600 whitespace-nowrap">
                Ver itens <i className="ri-arrow-right-line"></i>
              </span>
            </button>

            <button onClick={() => setTab('payments')} className="text-left bg-background-50 border border-background-200/70 rounded-lg p-5 hover:border-green-300 transition-colors cursor-pointer">
              <span className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center text-green-700 mb-3">
                <i className="ri-exchange-funds-line text-lg"></i>
              </span>
              <h3 className="font-heading font-semibold text-foreground-900 mb-1">Pagamentos sincronizados</h3>
              <p className="text-xs text-foreground-500 leading-relaxed">
                Do dinheiro que entra da loja, destina uma parte para pagar fornecedores automaticamente. {counts.payments > 0 ? `${counts.payments} parcela(s) a pagar.` : 'Contas a pagar em dia.'}
              </p>
              <span className="inline-flex items-center gap-1 mt-3 text-xs font-semibold text-green-600 whitespace-nowrap">
                Configurar <i className="ri-arrow-right-line"></i>
              </span>
            </button>

            <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
              <span className="w-10 h-10 rounded-lg bg-secondary-100 flex items-center justify-center text-secondary-700 mb-3">
                <i className="ri-information-line text-lg"></i>
              </span>
              <h3 className="font-heading font-semibold text-foreground-900 mb-1">O que não é automático</h3>
              <p className="text-xs text-foreground-500 leading-relaxed">
                O fechamento do pedido na Shopee e a transferência bancária real dependem de você (logar na plataforma e no banco).
                A Central monta tudo, controla e registra — o clique final é seu.
              </p>
            </div>
          </div>
        ) : tab === 'replenishment' ? (
          <ReplenishmentTab
            config={state.config}
            products={state.replenishment.products}
            needsOrder={state.replenishment.needs_order}
            saving={saving}
            onToggleEnabled={toggleReplenishment}
            onDefaultMin={handleDefaultMin}
            onAutoCreate={handleAutoCreate}
            onSetMinStock={handleSetMinStock}
            onGenerate={handleGenerate}
            generating={generating}
          />
        ) : tab === 'product' ? (
          <ProductCreationTab
            unlinked={state.unlinked}
            categories={state.categories}
            onCreate={handleCreateListing}
            onCreateMany={handleCreateMany}
            onRefresh={refetch}
          />
        ) : (
          <PaymentSyncTab
            config={state.config}
            receipts={state.receipts}
            pending={state.pendingPayables}
            accounts={state.accounts}
            totals={state.totals}
            onToggleEnabled={handleTogglePayments}
            onPercent={handlePercent}
            onSourceAccount={handleSourceAccount}
            onApply={handleApplyPayments}
            applying={applying}
          />
        )}
      </div>
    </AdminLayout>
  );
}