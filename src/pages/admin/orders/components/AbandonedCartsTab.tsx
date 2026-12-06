import { useMemo, useState } from 'react';
import { buildWhatsAppLink } from '@/utils/whatsapp';
import { formatBRL } from '@/types/crm';
import {
  RECOVERY_STATUS_LABELS,
  RECOVERY_STATUS_COLORS,
  buildRecoveryMessage,
  timeAgo,
  type RecoveryCart,
  type RecoveryStatus,
} from '@/hooks/useRecovery';

interface AbandonedCartsTabProps {
  carts: RecoveryCart[];
  loading: boolean;
  error: string | null;
  savingId: number | null;
  onRefresh: () => void;
  onUpdateStatus: (cartId: number, status: RecoveryStatus) => Promise<void>;
  onDeleteCart: (cartId: number) => Promise<void>;
}

export default function AbandonedCartsTab({
  carts,
  loading,
  error,
  savingId,
  onRefresh,
  onUpdateStatus,
  onDeleteCart,
}: AbandonedCartsTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    let result = carts;
    if (statusFilter !== 'all') {
      result = result.filter((c) => (c.recovery?.status || 'pendente') === statusFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (c) =>
          (c.profile?.name || '').toLowerCase().includes(q) ||
          (c.profile?.email || '').toLowerCase().includes(q) ||
          (c.profile?.phone || '').toLowerCase().includes(q) ||
          c.items.some((i) => i.motorcycle.name.toLowerCase().includes(q))
      );
    }
    return result;
  }, [carts, search, statusFilter]);

  const totalValue = carts.reduce((s, c) => s + c.total, 0);
  const pendingCount = carts.filter((c) => (c.recovery?.status || 'pendente') === 'pendente').length;
  const recoveredCount = carts.filter((c) => c.recovery?.status === 'recuperado').length;

  const handleCopy = async (cart: RecoveryCart) => {
    try {
      await navigator.clipboard.writeText(buildRecoveryMessage(cart));
      setCopiedId(cart.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    await onDeleteCart(deleteId);
    setDeleteId(null);
  };

  return (
    <div>
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="w-10 h-10 rounded-lg bg-accent-100 flex items-center justify-center">
              <i className="ri-shopping-cart-line text-accent-600 text-lg"></i>
            </span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900">{carts.length}</p>
          <p className="text-xs text-foreground-500">Carrinhos Abandonados</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
              <i className="ri-money-dollar-circle-line text-primary-600 text-lg"></i>
            </span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900">{formatBRL(totalValue)}</p>
          <p className="text-xs text-foreground-500">Valor em Carrinhos</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="w-10 h-10 rounded-lg bg-secondary-100 flex items-center justify-center">
              <i className="ri-customer-service-2-line text-secondary-600 text-lg"></i>
            </span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900">
            {pendingCount}
            <span className="text-sm font-medium text-foreground-400 ml-2">de {carts.length}</span>
          </p>
          <p className="text-xs text-foreground-500">
            Aguardando contato · {recoveredCount} recuperado{recoveredCount === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1 max-w-md">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
            <i className="ri-search-line text-foreground-400 text-sm"></i>
          </span>
          <input
            type="text"
            placeholder="Buscar por cliente, e-mail, telefone ou produto..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
          >
            <option value="all">Todos os status</option>
            {(Object.keys(RECOVERY_STATUS_LABELS) as RecoveryStatus[]).map((s) => (
              <option key={s} value={s}>{RECOVERY_STATUS_LABELS[s]}</option>
            ))}
          </select>
          <button
            onClick={onRefresh}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-refresh-line"></i></span>
            Atualizar
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20">
          <span className="w-10 h-10 flex items-center justify-center mx-auto mb-3">
            <i className="ri-loader-4-line text-2xl text-foreground-400 animate-spin"></i>
          </span>
          <p className="text-sm text-foreground-500">Carregando carrinhos...</p>
        </div>
      ) : error ? (
        <div className="text-center py-20">
          <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
            <i className="ri-error-warning-line text-3xl text-foreground-300"></i>
          </span>
          <p className="text-sm text-foreground-500 mb-4">{error}</p>
          <button onClick={onRefresh} className="px-4 py-2 bg-primary-500 text-background-50 text-sm rounded-lg cursor-pointer whitespace-nowrap">Tentar Novamente</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
            <i className="ri-inbox-line text-3xl text-foreground-300"></i>
          </span>
          <p className="text-sm text-foreground-500">Nenhum carrinho abandonado encontrado</p>
          <p className="text-xs text-foreground-400 mt-1">Carrinhos com itens salvos por clientes que não concluíram a compra aparecem aqui</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((cart) => {
            const isExpanded = expandedId === cart.id;
            const status = cart.recovery?.status || 'pendente';
            const waLink = cart.profile?.phone ? buildWhatsAppLink(cart.profile.phone, buildRecoveryMessage(cart)) : '';
            const mailLink = cart.profile?.email
              ? `mailto:${cart.profile.email}?subject=${encodeURIComponent('Seu carrinho na E-Moto está te esperando')}&body=${encodeURIComponent(buildRecoveryMessage(cart))}`
              : '';
            const isSaving = savingId === cart.id;

            return (
              <div key={cart.id} className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
                <div
                  onClick={() => setExpandedId(isExpanded ? null : cart.id)}
                  className="flex items-center gap-4 p-4 cursor-pointer hover:bg-background-50 transition-colors"
                >
                  <div className="w-10 h-10 rounded-lg bg-accent-100 flex items-center justify-center flex-shrink-0">
                    <i className="ri-shopping-cart-line text-accent-600 text-lg"></i>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <h3 className="font-heading font-semibold text-foreground-900 text-sm truncate">
                        {cart.profile?.name || 'Cliente não identificado'}
                      </h3>
                      <span className={`inline-flex px-1.5 py-0.5 rounded-full text-[9px] font-semibold whitespace-nowrap ${RECOVERY_STATUS_COLORS[status]}`}>
                        {RECOVERY_STATUS_LABELS[status]}
                      </span>
                      {cart.checkoutStarted && (
                        <span className="inline-flex px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-primary-100 text-primary-700 whitespace-nowrap">
                          Checkout iniciado
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-foreground-500">
                      {cart.profile?.email || cart.profile?.phone || 'Sem contato cadastrado'}
                      {' · '}
                      {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'itens'}
                      {' · '}
                      atualizado {timeAgo(cart.updated_at)}
                    </p>
                  </div>
                  <div className="hidden sm:flex items-center gap-6 text-right">
                    <div>
                      <p className="text-[10px] text-foreground-400">Total</p>
                      <p className="text-sm font-semibold text-foreground-800 whitespace-nowrap">{formatBRL(cart.total)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-foreground-400">Pedidos</p>
                      <p className="text-xs text-foreground-600 whitespace-nowrap">{cart.orderCount}</p>
                    </div>
                  </div>
                  <span className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                    <i className={`ri-arrow-down-s-line text-foreground-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}></i>
                  </span>
                </div>

                {isExpanded && (
                  <div className="border-t border-background-200/70 p-4 bg-background-100">
                    {/* Contato */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                      <div>
                        <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-2">Cliente</p>
                        {cart.profile?.name && <p className="text-xs text-foreground-700 font-medium">{cart.profile.name}</p>}
                        {cart.profile?.email && <p className="text-xs text-foreground-500">{cart.profile.email}</p>}
                        {cart.profile?.phone && <p className="text-xs text-foreground-500">{cart.profile.phone}</p>}
                        {cart.profile?.city && <p className="text-xs text-foreground-500">{cart.profile.city}{cart.profile.state ? `, ${cart.profile.state}` : ''}</p>}
                        {!cart.profile?.name && !cart.profile?.email && !cart.profile?.phone && (
                          <p className="text-xs text-foreground-400">Perfil não cadastrado (cliente antigo)</p>
                        )}
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-2">Situação</p>
                        <p className="text-xs text-foreground-600">
                          Carrinho criado em {new Date(cart.created_at).toLocaleDateString('pt-BR')}
                        </p>
                        <p className="text-xs text-foreground-600">
                          Última atividade: {new Date(cart.updated_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </p>
                        {cart.hasCompletedOrder ? (
                          <p className="text-xs text-green-700 mt-1 flex items-center gap-1">
                            <span className="w-3 h-3 flex items-center justify-center"><i className="ri-checkbox-circle-line"></i></span>
                            Já possui pedido concluído
                          </p>
                        ) : cart.checkoutStarted ? (
                          <p className="text-xs text-primary-700 mt-1">Iniciou o checkout mas não finalizou o pagamento</p>
                        ) : (
                          <p className="text-xs text-yellow-700 mt-1">Nunca finalizou a compra</p>
                        )}
                      </div>
                    </div>

                    {/* Itens */}
                    <div className="mb-4">
                      <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-2">Itens no Carrinho</p>
                      <div className="space-y-1">
                        {cart.items.map((item, idx) => (
                          <div key={`${item.motorcycle.id}-${idx}`} className="flex items-center justify-between text-xs py-1.5 px-3 bg-background-50 rounded-lg">
                            <div className="flex items-center gap-3 min-w-0">
                              {item.motorcycle.image && (
                                <div className="w-9 h-9 rounded-md overflow-hidden flex-shrink-0 bg-background-100">
                                  <img src={item.motorcycle.image} alt={item.motorcycle.name} className="w-full h-full object-cover object-top" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-foreground-900 font-medium truncate">{item.motorcycle.name}</p>
                                {item.motorcycle.brand && <p className="text-[10px] text-foreground-400">{item.motorcycle.brand}</p>}
                              </div>
                            </div>
                            <div className="flex items-center gap-4 flex-shrink-0">
                              <span className="text-foreground-500">Qtd: {item.quantity}</span>
                              <span className="text-foreground-500">{formatBRL(item.motorcycle.price)} un.</span>
                              <span className="text-foreground-800 font-medium">{formatBRL(item.motorcycle.price * item.quantity)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-end mt-2 pr-1">
                        <p className="text-xs font-semibold text-foreground-900">
                          Total: {formatBRL(cart.total)}
                        </p>
                      </div>
                    </div>

                    {/* Ações de recuperação */}
                    <div className="mt-4 pt-3 border-t border-background-200/70">
                      <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-2">Recuperar</p>
                      <div className="flex flex-wrap items-center gap-2">
                        {waLink ? (
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-whatsapp-line"></i></span>
                            WhatsApp
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-foreground-400 bg-background-50 border border-background-200/70 rounded-lg cursor-not-allowed whitespace-nowrap" title="Cliente sem telefone cadastrado">
                            <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-whatsapp-line"></i></span>
                            WhatsApp
                          </span>
                        )}
                        {mailLink ? (
                          <a
                            href={mailLink}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-mail-line"></i></span>
                            E-mail
                          </a>
                        ) : null}
                        <button
                          onClick={() => handleCopy(cart)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span className="w-3.5 h-3.5 flex items-center justify-center">
                            <i className={copiedId === cart.id ? 'ri-check-line text-green-600' : 'ri-file-copy-line'}></i>
                          </span>
                          {copiedId === cart.id ? 'Copiado!' : 'Copiar mensagem'}
                        </button>

                        <span className="w-px h-5 bg-background-200/70 hidden sm:block"></span>

                        <button
                          onClick={() => onUpdateStatus(cart.id, 'em_contato')}
                          disabled={isSaving || status === 'em_contato'}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-secondary-700 border border-secondary-300 rounded-lg hover:bg-secondary-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-chat-3-line"></i></span>
                          {status === 'em_contato' ? 'Em Contato' : 'Marcar como Em Contato'}
                        </button>
                        <button
                          onClick={() => onUpdateStatus(cart.id, 'recuperado')}
                          disabled={isSaving || status === 'recuperado'}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-check-double-line"></i></span>
                          {status === 'recuperado' ? 'Recuperado' : 'Marcar como Recuperado'}
                        </button>
                        <button
                          onClick={() => setDeleteId(cart.id)}
                          disabled={isSaving}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-delete-bin-line"></i></span>
                          Excluir carrinho
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmar exclusão */}
      {deleteId !== null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDeleteId(null)}></div>
          <div className="relative bg-background-50 rounded-xl w-full max-w-sm shadow-lg p-6">
            <div className="text-center">
              <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
                <i className="ri-error-warning-line text-3xl text-red-500"></i>
              </span>
              <h3 className="font-heading font-semibold text-foreground-900 mb-2">Excluir Carrinho</h3>
              <p className="text-sm text-foreground-500 mb-6">
                O carrinho deste cliente será removido permanentemente. Se ele voltar ao site, o carrinho aparecerá vazio. Deseja continuar?
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => setDeleteId(null)}
                  className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleDelete}
                  className="px-4 py-2.5 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Sim, Excluir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}