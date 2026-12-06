import { useMemo, useState } from 'react';
import DataTable, { type Column } from '@/components/feature/DataTable';
import PlatformBadge, { platformLabel } from '@/components/feature/PlatformBadge';
import PlatformFilter from '@/components/feature/PlatformFilter';
import { SALES_CHANNEL_META } from '@/config/salesChannels';
import { buildWhatsAppLink } from '@/utils/whatsapp';
import OrderDetailPanel from './OrderDetailPanel';

function normalizeKey(raw?: string | null): string {
  return (raw || '').trim().toLowerCase().replace(/[\s._-]+/g, '');
}

/** Canal conhecido do sistema (catálogo), a partir de um texto de origem. */
function knownChannel(raw?: string | null) {
  const key = normalizeKey(raw);
  if (!key) return null;
  return (
    SALES_CHANNEL_META.find((c) => c.key === key) ||
    SALES_CHANNEL_META.find((c) => normalizeKey(c.name) === key) ||
    null
  );
}

/**
 * Canal de origem do pedido, resolvido a partir dos dados de origem.
 * Ordem: origem externa → forma de pagamento da plataforma → site próprio.
 */
export function resolveOrderChannel(order: {
  external_source?: string | null;
  payment_provider?: string | null;
  store_code?: string | null;
}): { key: string; name: string; icon: string } | null {
  const fromSource = knownChannel(order.external_source);
  if (fromSource) return { key: fromSource.key, name: fromSource.name, icon: fromSource.icon };

  const fromProvider = knownChannel(order.payment_provider);
  if (fromProvider) return { key: fromProvider.key, name: fromProvider.name, icon: fromProvider.icon };

  const rawSource = (order.external_source || '').trim();
  if (rawSource && normalizeKey(rawSource) !== 'site') {
    return { key: normalizeKey(rawSource), name: rawSource, icon: 'ri-plug-line' };
  }

  if (rawSource || order.payment_provider || order.store_code) {
    return { key: 'site', name: 'Site próprio', icon: 'ri-global-line' };
  }

  return null;
}

export interface OrderHeader {
  id: number;
  customer_id: string | null;
  status: string;
  currency: string;
  subtotal_items: number | null;
  shipping_total: number | null;
  tax_total: number | null;
  discount_price: number | null;
  payment_provider: string;
  checkout_session_id: string | null;
  recipient: Record<string, string> | null;
  customer_notes: string | null;
  admin_notes: string | null;
  tracking_number: string | null;
  store_code?: string | null;
  /** Canal de origem do pedido (wix, nuvemshop, mercadolivre, shopee...). */
  external_source?: string | null;
  external_id?: string | null;
  created_at: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: string;
  product_name: string;
  sku_id: string | null;
  sku_label: string | null;
  quantity: number;
  unit_price: number;
  final_price: number | null;
  subtotal: number | null;
}

export const STATUS_OPTIONS = [
  'pending_payment',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
] as const;

export const STATUS_LABELS: Record<string, string> = {
  pending_payment: 'Pagamento Pendente',
  paid: 'Pago',
  processing: 'Em Processamento',
  shipped: 'Enviado',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
  refunded: 'Reembolsado',
};

export const STATUS_COLORS: Record<string, string> = {
  pending_payment: 'bg-yellow-100 text-yellow-700',
  paid: 'bg-blue-100 text-blue-700',
  processing: 'bg-purple-100 text-purple-700',
  shipped: 'bg-indigo-100 text-indigo-700',
  delivered: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
  refunded: 'bg-gray-100 text-gray-700',
};

export const PAYMENT_LABELS: Record<string, string> = {
  stripe: 'Stripe',
  pix: 'PIX à vista',
  boleto: 'Boleto',
  manual: 'Manual',
};

export function calcTotal(order: OrderHeader): number {
  return (order.subtotal_items || 0) + (order.shipping_total || 0) + (order.tax_total || 0) - (order.discount_price || 0);
}

export function formatCurrency(value: number, currency: string): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: currency || 'BRL' });
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/**
 * Canal de onde o pedido veio, a partir de order_headers.external_source.
 * Pedido feito direto no site fica sem canal.
 */
export function orderChannel(source?: string | null): { name: string; icon: string } | null {
  const meta = knownChannel(source);
  if (meta) return { name: meta.name, icon: meta.icon };
  const raw = (source || '').trim();
  if (!raw) return null;
  return { name: raw, icon: 'ri-plug-line' };
}

const ORDER_STATUS_KEYS = new Set<string>(STATUS_OPTIONS as unknown as string[]);

const ORDER_STATUS_BY_LABEL: Record<string, string> = {
  'pagamento pendente': 'pending_payment',
  pago: 'paid',
  'em processamento': 'processing',
  enviado: 'shipped',
  entregue: 'delivered',
  cancelado: 'cancelled',
  reembolsado: 'refunded',
};

export function normalizeOrderStatus(v: string): string {
  const s = (v || '').trim().toLowerCase();
  if (ORDER_STATUS_KEYS.has(s)) return s;
  return ORDER_STATUS_BY_LABEL[s] || 'paid';
}

interface OrdersListSectionProps {
  orders: OrderHeader[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  selectedId: number | null;
  onSelect: (orderId: number) => void;
  orderItems: Record<number, OrderItem[]>;
  itemsLoading: Record<number, boolean>;
  updatingStatus: number | null;
  onStatusUpdate: (orderId: number, newStatus: string) => void;
  onEdit: (order: OrderHeader) => void;
  onDelete: (order: OrderHeader) => void;
}

export default function OrdersListSection({
  orders,
  loading,
  error,
  onRetry,
  statusFilter,
  onStatusFilterChange,
  selectedId,
  onSelect,
  orderItems,
  itemsLoading,
  updatingStatus,
  onStatusUpdate,
  onEdit,
  onDelete,
}: OrdersListSectionProps) {
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');

  const channelOptions = useMemo(() => {
    const map = new Map<string, string>();
    orders.forEach((o) => {
      const ch = resolveOrderChannel(o);
      if (ch) map.set(ch.key, ch.name);
    });
    return Array.from(map.entries())
      .map(([key, name]) => ({ key, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [orders]);

  const filtered = useMemo(() => {
    let result = statusFilter === 'all' ? orders : orders.filter((o) => o.status === statusFilter);
    if (platformFilter !== 'all') {
      result = result.filter((o) => (o.store_code || '') === platformFilter);
    }
    if (channelFilter !== 'all') {
      result = result.filter((o) => (resolveOrderChannel(o)?.key || 'none') === channelFilter);
    }
    return result;
  }, [orders, statusFilter, platformFilter, channelFilter]);

  const columns: Column<OrderHeader>[] = [
    {
      key: 'id',
      label: 'Pedido',
      sortable: true,
      sortValue: (o) => o.id,
      render: (o) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-background-100 flex items-center justify-center flex-shrink-0">
            <i className="ri-shopping-bag-line text-foreground-500 text-sm"></i>
          </div>
          <span className="text-sm font-semibold text-foreground-800 whitespace-nowrap">#{o.id}</span>
        </div>
      ),
    },
    {
      key: 'customer',
      label: 'Cliente',
      sortable: true,
      sortValue: (o) => o.recipient?.name || '',
      render: (o) => (
        <p className="text-sm font-medium text-foreground-800 whitespace-nowrap max-w-[200px] truncate" title={o.recipient?.name || ''}>
          {o.recipient?.name || 'Cliente não identificado'}
        </p>
      ),
    },
    {
      key: 'contact',
      label: 'Contato',
      sortable: true,
      sortValue: (o) => o.recipient?.email || o.recipient?.phone || '',
      render: (o) => (
        <p className="text-xs text-foreground-500 whitespace-nowrap max-w-[200px] truncate" title={o.recipient?.email || o.recipient?.phone || ''}>
          {o.recipient?.email || o.recipient?.phone || '—'}
        </p>
      ),
    },
    {
      key: 'platform',
      label: 'Departamento',
      sortable: true,
      sortValue: (o) => platformLabel(o.store_code),
      render: (o) => <PlatformBadge code={o.store_code} />,
    },
    {
      key: 'channel',
      label: 'Canal',
      sortable: true,
      sortValue: (o) => resolveOrderChannel(o)?.name || 'Sem canal',
      render: (o) => {
        const channel = resolveOrderChannel(o);
        if (!channel) {
          return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-background-100 text-foreground-500 whitespace-nowrap">
              <span className="w-3 h-3 flex items-center justify-center"><i className="ri-question-line"></i></span>
              Sem canal
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-secondary-100 text-secondary-800 whitespace-nowrap">
            <span className="w-3 h-3 flex items-center justify-center"><i className={channel.icon}></i></span>
            {channel.name}
          </span>
        );
      },
    },
    {
      key: 'created_at',
      label: 'Data',
      sortable: true,
      sortValue: (o) => new Date(o.created_at).getTime(),
      render: (o) => (
        <p className="text-xs text-foreground-600 whitespace-nowrap">{formatDate(o.created_at)}</p>
      ),
    },
    {
      key: 'total',
      label: 'Total',
      sortable: true,
      sortValue: (o) => calcTotal(o),
      align: 'right',
      render: (o) => (
        <p className="text-sm font-semibold text-foreground-800 whitespace-nowrap">{formatCurrency(calcTotal(o), o.currency)}</p>
      ),
    },
    {
      key: 'payment_provider',
      label: 'Pagamento',
      sortable: true,
      sortValue: (o) => PAYMENT_LABELS[o.payment_provider] || o.payment_provider,
      render: (o) => (
        <p className="text-xs text-foreground-600 whitespace-nowrap">{PAYMENT_LABELS[o.payment_provider] || o.payment_provider}</p>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      sortValue: (o) => STATUS_LABELS[o.status] || o.status,
      render: (o) => (
        <span className={`inline-flex px-2 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap ${STATUS_COLORS[o.status] || 'bg-gray-100 text-gray-600'}`}>
          {STATUS_LABELS[o.status] || o.status}
        </span>
      ),
    },
    {
      key: 'actions',
      label: '',
      align: 'right',
      sticky: true,
      render: (o) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={(e) => {
              e.stopPropagation();
              const phone = o.recipient?.phone;
              if (!phone) return;
              const msg = `Olá ${o.recipient?.name || ''}, aqui é da nossa loja. Sobre o seu pedido #${o.id} (${STATUS_LABELS[o.status] || o.status}) no valor de ${formatCurrency(calcTotal(o), o.currency)} — está tudo certo? Qualquer dúvida, é só responder por aqui.`;
              window.open(buildWhatsAppLink(phone, msg), '_blank', 'noopener');
            }}
            disabled={!o.recipient?.phone}
            title={o.recipient?.phone ? 'Enviar WhatsApp sobre este pedido' : 'Pedido sem telefone do cliente'}
            className="w-8 h-8 rounded-lg hover:bg-green-50 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <i className="ri-whatsapp-line text-green-600 text-sm"></i>
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onEdit(o); }}
            className="w-8 h-8 rounded-lg hover:bg-background-200 flex items-center justify-center transition-colors cursor-pointer"
            title="Editar pedido"
          >
            <i className="ri-pencil-line text-foreground-500 text-sm"></i>
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(o); }}
            className="w-8 h-8 rounded-lg hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
            title="Excluir pedido"
          >
            <i className="ri-delete-bin-line text-red-500 text-sm"></i>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="w-full">
      {error ? (
        <div className="text-center py-20">
          <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
            <i className="ri-error-warning-line text-3xl text-foreground-300"></i>
          </span>
          <p className="text-sm text-foreground-500 mb-4">{error}</p>
          <button onClick={onRetry} className="px-4 py-2 bg-primary-500 text-background-50 text-sm rounded-lg cursor-pointer whitespace-nowrap">Tentar Novamente</button>
        </div>
      ) : (
        <div>
          <div className="mb-4 inline-flex items-center gap-1 flex-wrap bg-background-100 rounded-full p-1 w-fit">
            {([
              { key: 'all', label: 'Todos', badge: orders.length },
              ...STATUS_OPTIONS.map((s) => ({
                key: s,
                label: STATUS_LABELS[s],
                badge: orders.filter((o) => o.status === s).length,
              })),
            ] as { key: string; label: string; badge: number }[]).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => onStatusFilterChange(t.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === t.key ? 'bg-background-50 text-primary-700' : 'text-foreground-500 hover:text-foreground-700'
                }`}
              >
                {t.label}
                <span className={`px-1.5 rounded-full text-[10px] font-semibold ${statusFilter === t.key ? 'bg-primary-100 text-primary-700' : 'bg-background-200/70 text-foreground-500'}`}>{t.badge}</span>
              </button>
            ))}
          </div>
          <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(o) => o.id}
          variant="detail"
          name="Detalhes do Pedido"
          selectedKey={selectedId}
          onSelectRow={(o) => onSelect(o.id)}
          detailContent={(o) => (
            <OrderDetailPanel
              order={o}
              items={orderItems[o.id] || []}
              isLoadingItems={!!itemsLoading[o.id]}
              updatingStatus={updatingStatus}
              onStatusUpdate={onStatusUpdate}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          )}
          searchKeys={(o) => [
            String(o.id),
            o.recipient?.name || '',
            o.recipient?.email || '',
            o.recipient?.phone || '',
            o.customer_notes || '',
            o.tracking_number || '',
          ]}
          searchPlaceholder="Buscar por ID, cliente, e-mail, telefone..."
          loading={loading}
          initialSort={{ key: 'created_at', direction: 'desc' }}
          emptyMessage="Nenhum pedido encontrado"
          emptyHint="Os pedidos aparecerão aqui quando clientes finalizarem compras"
          toolbar={
            <div className="flex items-center gap-2 flex-wrap">
              <PlatformFilter value={platformFilter} onChange={setPlatformFilter} />
              <span className="w-px h-5 bg-background-200/70 mx-1"></span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-foreground-500">
                <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-store-2-line"></i></span>
                Canal
              </span>
              {[
                { key: 'all', name: 'Todos' },
                ...channelOptions,
              ].map((ch) => (
                <button
                  key={ch.key}
                  type="button"
                  onClick={() => setChannelFilter(ch.key)}
                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    channelFilter === ch.key
                      ? 'bg-primary-500 text-background-50'
                      : 'bg-background-100 text-foreground-600 hover:bg-background-200/70'
                  }`}
                >
                  {ch.name}
                </button>
              ))}
            </div>
          }
        />
        </div>
      )}
    </div>
  );
}