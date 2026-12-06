import type { OrderHeader, OrderItem } from './OrdersListSection';
import { STATUS_OPTIONS, STATUS_LABELS, STATUS_COLORS, PAYMENT_LABELS, calcTotal, formatCurrency, formatDate } from './OrdersListSection';
import DropshippingCard from './DropshippingCard';
import {
  ActionButton,
  DetailCard,
  DetailGrid,
  DetailLabel,
  DetailRow,
  DetailSummary,
  PanelFooter,
} from '@/components/feature/DetailPanel';

interface OrderDetailPanelProps {
  order: OrderHeader;
  items: OrderItem[];
  isLoadingItems: boolean;
  updatingStatus: number | null;
  onStatusUpdate: (orderId: number, newStatus: string) => void;
  onEdit: (order: OrderHeader) => void;
  onDelete: (order: OrderHeader) => void;
}

export default function OrderDetailPanel({
  order,
  items,
  isLoadingItems,
  updatingStatus,
  onStatusUpdate,
  onEdit,
  onDelete,
}: OrderDetailPanelProps) {
  const r = order.recipient || {};
  return (
    <div>
      <DetailSummary
        icon="ri-shopping-bag-3-line"
        title={`Pedido #${order.id}`}
        badge={
          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${STATUS_COLORS[order.status] || 'bg-foreground-100 text-foreground-600'}`}>
            {STATUS_LABELS[order.status] || order.status}
          </span>
        }
        valueHint={`${PAYMENT_LABELS[order.payment_provider] || order.payment_provider} · ${formatDate(order.created_at)}`}
        value={formatCurrency(calcTotal(order), order.currency)}
      />

      <DetailGrid>
        <DetailCard>
          <DetailLabel icon="ri-user-line">Cliente</DetailLabel>
          {r.name ? <p className="text-xs font-medium text-foreground-800">{r.name}</p> : <p className="text-xs text-foreground-400">Não informado</p>}
          {r.email && <p className="text-xs text-foreground-500 mt-0.5 break-all">{r.email}</p>}
          {r.phone && <p className="text-xs text-foreground-500">{r.phone}</p>}
        </DetailCard>

        <DetailCard>
          <DetailLabel icon="ri-map-pin-line">Endereço</DetailLabel>
          {r.city ? (
            <>
              <p className="text-xs text-foreground-700">{r.address || '—'}</p>
              <p className="text-xs text-foreground-500 mt-0.5">{r.city}{r.state ? `, ${r.state}` : ''}</p>
              <p className="text-xs text-foreground-500">{r.zip ? `${r.zip} ` : ''}{r.country || ''}</p>
            </>
          ) : (
            <p className="text-xs text-foreground-400">Não informado</p>
          )}
        </DetailCard>

        <DetailCard>
          <DetailLabel icon="ri-money-dollar-circle-line">Financeiro</DetailLabel>
          <DetailRow label="Subtotal" value={formatCurrency(order.subtotal_items || 0, order.currency)} />
          <DetailRow label="Frete" value={formatCurrency(order.shipping_total || 0, order.currency)} />
          <DetailRow label="Impostos" value={formatCurrency(order.tax_total || 0, order.currency)} />
          {order.discount_price ? (
            <DetailRow label="Desconto" value={`-${formatCurrency(order.discount_price, order.currency)}`} />
          ) : null}
          <p className="text-xs font-semibold text-foreground-900 mt-1.5 border-t border-background-200/70 pt-1.5">
            Total: {formatCurrency(calcTotal(order), order.currency)}
          </p>
        </DetailCard>

        <DetailCard>
          <DetailLabel icon="ri-tools-line">Status</DetailLabel>
          <select
            value={order.status}
            onChange={(e) => onStatusUpdate(order.id, e.target.value)}
            disabled={updatingStatus === order.id}
            className="w-full px-2 py-1.5 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
          {order.tracking_number && (
            <p className="text-xs text-foreground-600 mt-2 flex items-center gap-1.5">
              <span className="w-3 h-3 flex items-center justify-center"><i className="ri-truck-line text-foreground-400"></i></span>
              <span className="truncate">{order.tracking_number}</span>
            </p>
          )}
          {order.customer_notes && (
            <div className="mt-2 bg-foreground-100/70 rounded-md p-2">
              <p className="text-[10px] text-foreground-500 mb-0.5">Obs. Cliente</p>
              <p className="text-xs text-foreground-700 leading-relaxed">{order.customer_notes}</p>
            </div>
          )}
        </DetailCard>

        <DropshippingCard orderId={order.id} />
      </DetailGrid>

      {/* Itens do pedido */}
      <div className="bg-background-100 rounded-lg p-3.5">
        <DetailLabel icon="ri-list-check-2">Itens do Pedido ({items.length})</DetailLabel>
        {isLoadingItems ? (
          <p className="text-xs text-foreground-400 flex items-center gap-2">
            <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-loader-4-line animate-spin"></i></span>
            Carregando itens...
          </p>
        ) : items.length > 0 ? (
          <div className="space-y-1.5">
            {items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 text-xs py-2 px-3 bg-background-50 rounded-lg border border-background-200/50">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-foreground-900 font-medium truncate">{item.product_name}</span>
                  {item.sku_label && (
                    <span className="text-foreground-500 bg-background-100 px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap">{item.sku_label}</span>
                  )}
                </div>
                <div className="flex items-center gap-4 flex-shrink-0">
                  <span className="inline-flex items-center gap-1 text-foreground-500 whitespace-nowrap">
                    <i className="ri-stack-line text-foreground-400"></i>
                    {item.quantity}
                  </span>
                  <span className="text-foreground-500 whitespace-nowrap">{formatCurrency(item.unit_price, order.currency)} un.</span>
                  <span className="font-semibold text-foreground-900 whitespace-nowrap">
                    {formatCurrency(item.subtotal || (item.final_price || item.unit_price) * item.quantity, order.currency)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-foreground-400">Nenhum item encontrado</p>
        )}
      </div>

      <PanelFooter>
        <ActionButton icon="ri-pencil-line" onClick={() => onEdit(order)}>Editar</ActionButton>
        <ActionButton icon="ri-delete-bin-line" tone="danger" onClick={() => onDelete(order)}>Excluir</ActionButton>
      </PanelFooter>
    </div>
  );
}