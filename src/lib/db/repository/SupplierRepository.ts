import { BaseRepository } from '@/lib/db/repository/BaseRepository';
import type { IDataTransport } from '@/lib/db/transport/IDataTransport';

export interface Supplier {
  id: number;
  name: string;
  country: string;
  platform: string;
  rating: number;
  logo: string;
  contact_email: string | null;
  contact_phone: string | null;
  website_url: string | null;
  notes: string | null;
  active: boolean;
  store_code?: string | null;
  source_type?: string | null;
  supplier_type?: string | null;
  tags?: string | null;
}

export interface ProductSupplier {
  id: number;
  product_id: number;
  supplier_id: number;
  cost_price: number;
  markup_percentage: number;
  currency: string;
  supplier_sku: string | null;
  supplier_url: string | null;
  min_order_quantity: number | null;
  lead_time_days: number | null;
  is_primary: boolean;
  notes: string | null;
  supplier?: Supplier;
  product?: { id: number; name: string; price: number; image?: string };
}

/**
 * SupplierRepository — encapsula fornecedores e relações produto-fornecedor.
 */
export class SupplierRepository extends BaseRepository<Supplier> {
  constructor(transport: IDataTransport) {
    super(transport, 'suppliers');
  }

  async getAllActive(storeCode?: string): Promise<Supplier[]> {
    return this.findAll({
      eq: { ...(storeCode ? { store_code: storeCode } : {}), active: true },
      order: 'rating',
      ascending: false,
    }) as Promise<Supplier[]>;
  }

  async getProductSuppliers(storeCode?: string): Promise<ProductSupplier[]> {
    const [links, suppliers, products] = await Promise.all([
      this.transport.selectAll('product_suppliers', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
        order: 'product_id',
        ascending: true,
      }),
      this.transport.selectAll('suppliers', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
      }),
      this.transport.selectAll('product_items', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
        columns: 'id,name,price,media',
      }),
    ]);

    const supplierMap = new Map<number, Supplier>();
    for (const s of suppliers as Supplier[]) {
      supplierMap.set(s.id, s);
    }

    const productMap = new Map<number, { id: number; name: string; price: number; image?: string }>();
    for (const p of products as Record<string, unknown>[]) {
      const media = (p.media as Array<{ url?: string }>) || [];
      productMap.set(p.id as number, {
        id: p.id as number,
        name: p.name as string,
        price: Number(p.price || 0),
        image: media[0]?.url,
      });
    }

    return (links as Record<string, unknown>[]).map((row) => ({
      id: row.id as number,
      product_id: row.product_id as number,
      supplier_id: row.supplier_id as number,
      cost_price: Number(row.cost_price || 0),
      markup_percentage: Number(row.markup_percentage || 0),
      currency: (row.currency as string) || 'BRL',
      supplier_sku: row.supplier_sku as string | null,
      supplier_url: row.supplier_url as string | null,
      min_order_quantity: row.min_order_quantity as number | null,
      lead_time_days: row.lead_time_days as number | null,
      is_primary: Boolean(row.is_primary),
      notes: row.notes as string | null,
      supplier: supplierMap.get(row.supplier_id as number),
      product: productMap.get(row.product_id as number),
    }));
  }
}