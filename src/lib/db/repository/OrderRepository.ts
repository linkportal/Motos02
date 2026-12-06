import { BaseRepository } from '@/lib/db/repository/BaseRepository';
import type { IDataTransport } from '@/lib/db/transport/IDataTransport';

export interface PurchaseOrderItem {
  id: number;
  purchase_order_id: number;
  product_id: number | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  received_quantity: number;
  notes: string | null;
}

export interface ImportTracking {
  id: number;
  purchase_order_id: number;
  status: string;
  event_date: string;
  location: string | null;
  description: string | null;
  customs_status: string | null;
  di_number: string | null;
  estimated_arrival: string | null;
  actual_arrival: string | null;
  notes: string | null;
}

export interface PurchaseOrder {
  id: number;
  supplier_id: number;
  order_number: string | null;
  kind: string;
  status: string;
  order_date: string;
  expected_delivery_date: string | null;
  currency: string;
  subtotal: number;
  shipping_cost: number;
  customs_cost: number;
  insurance_cost: number;
  other_costs: number;
  total_amount: number;
  is_import: boolean;
  source_country: string | null;
  ii_amount: number;
  ipi_amount: number;
  icms_amount: number;
  afrmm_amount: number;
  taxes_total: number;
  payment_terms: string | null;
  shipping_method: string | null;
  tracking_number: string | null;
  notes: string | null;
  supplier?: {
    id: number;
    name: string;
    country: string | null;
    platform: string | null;
    contact_email: string | null;
  } | null;
  items?: PurchaseOrderItem[];
  trackings?: ImportTracking[];
}

export const STATUS_LABELS: Record<string, string> = {
  rascunho: 'Rascunho',
  enviada: 'Enviada ao Fornecedor',
  confirmada: 'Confirmada',
  em_producao: 'Em Produção',
  em_transito: 'Em Trânsito',
  chegou_porto: 'Chegou no Porto',
  na_alfandega: 'Na Alfândega',
  liberada: 'Liberada',
  transporte_nacional: 'Em Transporte Nacional',
  entregue: 'Entregue',
  cancelada: 'Cancelada',
};

export const STATUS_COLORS: Record<string, string> = {
  rascunho: 'bg-foreground-100 text-foreground-600',
  enviada: 'bg-secondary-100 text-secondary-700',
  confirmada: 'bg-primary-100 text-primary-700',
  em_producao: 'bg-accent-100 text-accent-700',
  em_transito: 'bg-secondary-100 text-secondary-700',
  chegou_porto: 'bg-accent-100 text-accent-700',
  na_alfandega: 'bg-yellow-100 text-yellow-700',
  liberada: 'bg-primary-100 text-primary-700',
  transporte_nacional: 'bg-secondary-100 text-secondary-700',
  entregue: 'bg-green-100 text-green-700',
  cancelada: 'bg-red-100 text-red-700',
};

export function formatCurrency(value: number, currency: string): string {
  if (currency === 'BRL') {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

/**
 * OrderRepository — concreto que herda BaseRepository.
 * Encapsula ordens de compra, itens e rastreamento.
 */
export class OrderRepository extends BaseRepository<PurchaseOrder> {
  constructor(transport: IDataTransport) {
    super(transport, 'purchase_orders');
  }

  async getAllWithDetails(storeCode?: string): Promise<PurchaseOrder[]> {
    const [orders, items, trackings] = await Promise.all([
      this.transport.selectAll('purchase_orders', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
        order: 'created_at',
        ascending: false,
      }),
      this.transport.selectAll('purchase_order_items', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
      }),
      this.transport.selectAll('import_trackings', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
        order: 'event_date',
        ascending: false,
      }),
    ]);

    const itemsByOrder = new Map<number, PurchaseOrderItem[]>();
    for (const item of (items as PurchaseOrderItem[])) {
      if (!itemsByOrder.has(item.purchase_order_id)) itemsByOrder.set(item.purchase_order_id, []);
      itemsByOrder.get(item.purchase_order_id)!.push(item);
    }

    const trackingsByOrder = new Map<number, ImportTracking[]>();
    for (const t of (trackings as ImportTracking[])) {
      if (!trackingsByOrder.has(t.purchase_order_id)) trackingsByOrder.set(t.purchase_order_id, []);
      trackingsByOrder.get(t.purchase_order_id)!.push(t);
    }

    return (orders as Record<string, unknown>[]).map((row) => {
      const orderId = row.id as number;
      return {
        id: orderId,
        supplier_id: row.supplier_id as number,
        order_number: row.order_number as string | null,
        kind: (row.kind as string) || 'compra',
        status: row.status as string,
        order_date: row.order_date as string,
        expected_delivery_date: row.expected_delivery_date as string | null,
        currency: (row.currency as string) || 'USD',
        subtotal: Number(row.subtotal || 0),
        shipping_cost: Number(row.shipping_cost || 0),
        customs_cost: Number(row.customs_cost || 0),
        insurance_cost: Number(row.insurance_cost || 0),
        other_costs: Number(row.other_costs || 0),
        total_amount: Number(row.total_amount || 0),
        is_import: Boolean(row.is_import),
        source_country: (row.source_country as string) || null,
        ii_amount: Number(row.ii_amount || 0),
        ipi_amount: Number(row.ipi_amount || 0),
        icms_amount: Number(row.icms_amount || 0),
        afrmm_amount: Number(row.afrmm_amount || 0),
        taxes_total: Number(row.taxes_total || 0),
        payment_terms: row.payment_terms as string | null,
        shipping_method: row.shipping_method as string | null,
        tracking_number: row.tracking_number as string | null,
        notes: row.notes as string | null,
        items: itemsByOrder.get(orderId) || [],
        trackings: trackingsByOrder.get(orderId) || [],
      };
    });
  }

  async addTracking(tracking: {
    purchase_order_id: number;
    status: string;
    event_date?: string;
    location?: string;
    description?: string;
    customs_status?: string;
    di_number?: string;
    estimated_arrival?: string;
    actual_arrival?: string;
    notes?: string;
    store_code?: string;
  }): Promise<unknown> {
    return this.transport.insert('import_trackings', {
      purchase_order_id: tracking.purchase_order_id,
      status: tracking.status,
      event_date: tracking.event_date || new Date().toISOString(),
      location: tracking.location || null,
      description: tracking.description || null,
      customs_status: tracking.customs_status || null,
      di_number: tracking.di_number || null,
      estimated_arrival: tracking.estimated_arrival || null,
      actual_arrival: tracking.actual_arrival || null,
      notes: tracking.notes || null,
      store_code: tracking.store_code || null,
    });
  }
}