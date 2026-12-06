import type { PurchaseOrder } from '@/hooks/usePurchaseOrders';
import { STATUS_LABELS, STATUS_COLORS, formatCurrency } from '@/hooks/usePurchaseOrders';
import { supplierDisplayName } from '@/lib/draftSupplier';
import {
  ActionButton,
  DetailCard,
  DetailGrid,
  DetailLabel,
  DetailRow,
  DetailSummary,
  PanelFooter,
} from '@/components/feature/DetailPanel';

interface PODetailPanelProps {
  order: PurchaseOrder;
  onNavigate: (order: PurchaseOrder) => void;
}

function fmtDate(d: string | null): string {
  if (!d) return '—';
  return new Date(d + 'T00:00:00').toLocaleDateString('pt-BR');
}

export default function PODetailPanel({ order, onNavigate }: PODetailPanelProps) {
  return (
    <div>
      <DetailSummary
        icon="ri-file-settings-line"
        title={order.order_number || `OC #${order.id}`}
        badge={
          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${STATUS_COLORS[order.status] || 'bg-foreground-100 text-foreground-600'}`}>
            {STATUS_LABELS[order.status] || order.status}
          </span>
        }
        valueHint={`${order.items?.length || 0} item(ns) na ordem`}
        value={formatCurrency(order.total_amount, order.currency)}
      />

      <DetailGrid>
        <DetailCard>
          <DetailLabel icon="ri-building-2-line">Fornecedor</DetailLabel>
          <p className="text-xs font-medium text-foreground-800">{supplierDisplayName(order.supplier, order.supplier_id ? `#${order.supplier_id}` : null)}</p>
          {order.supplier?.country && (
            <p className="text-xs text-foreground-500 mt-0.5">{order.supplier.country}{order.supplier.platform ? ` · ${order.supplier.platform}` : ''}</p>
          )}
        </DetailCard>

        <DetailCard>
          <DetailLabel icon="ri-calendar-line">Datas</DetailLabel>
          <DetailRow label="Pedido" value={fmtDate(order.order_date)} />
          <DetailRow label="Previsão" value={fmtDate(order.expected_delivery_date)} />
        </DetailCard>

        <DetailCard>
          <DetailLabel icon="ri-bank-card-line">Condições</DetailLabel>
          {order.payment_terms ? (
            <DetailRow label="Pagamento" value={order.payment_terms} />
          ) : null}
          {order.shipping_method ? (
            <DetailRow label="Envio" value={order.shipping_method} />
          ) : null}
          {!order.payment_terms && !order.shipping_method && (
            <p className="text-xs text-foreground-400">Não informado</p>
          )}
        </DetailCard>

        <DetailCard>
          <DetailLabel icon="ri-price-tag-3-line">Resumo</DetailLabel>
          <DetailRow label="Itens" value={order.items?.length || 0} />
          <DetailRow label="Total" value={formatCurrency(order.total_amount, order.currency)} strong />
        </DetailCard>
      </DetailGrid>

      {order.notes && (
        <div className="mb-4 bg-accent-100/60 rounded-lg p-3">
          <p className="text-[10px] text-accent-900 mb-0.5 flex items-center gap-1">
            <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-sticky-note-line"></i></span>
            Observações
          </p>
          <p className="text-xs text-accent-900 leading-relaxed">{order.notes}</p>
        </div>
      )}

      <div className="bg-background-100 rounded-lg p-3.5">
        <DetailLabel icon="ri-list-check-2">Itens da OC ({order.items?.length || 0})</DetailLabel>
        {order.items && order.items.length > 0 ? (
          <div className="space-y-1.5">
            {order.items.map((item, idx) => (
              <div key={`${item.product_name}-${idx}`} className="flex items-center justify-between gap-3 text-xs py-2 px-3 bg-background-50 rounded-lg border border-background-200/50">
                <span className="text-foreground-900 font-medium truncate">{item.product_name}</span>
                <div className="flex items-center gap-4 flex-shrink-0">
                  <span className="inline-flex items-center gap-1 text-foreground-500 whitespace-nowrap">
                    <i className="ri-stack-line text-foreground-400"></i>
                    {item.quantity}
                  </span>
                  <span className="text-foreground-500 whitespace-nowrap">{formatCurrency(item.unit_price, order.currency)} un.</span>
                  <span className="font-semibold text-foreground-900 whitespace-nowrap">
                    {formatCurrency((item.unit_price || 0) * item.quantity, order.currency)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-foreground-400">Nenhum item nesta OC.</p>
        )}
      </div>

      <PanelFooter>
        <ActionButton icon="ri-external-link-line" onClick={() => onNavigate(order)}>Ver página completa</ActionButton>
      </PanelFooter>
    </div>
  );
}