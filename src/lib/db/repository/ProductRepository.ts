import { BaseRepository } from '@/lib/db/repository/BaseRepository';
import { ProductMapper } from '@/lib/db/mapper/ProductMapper';
import type { IDataTransport } from '@/lib/db/transport/IDataTransport';
import type { MotorcycleProduct, ProductCategory } from '@/types/product';

interface CatalogResult {
  products: Record<string, unknown>[];
  categories: ProductCategory[];
  custom_fields: Array<{ id: number; name: string }>;
  custom_values: Array<{ product_id: number; field_id: number; value: string }>;
}

/**
 * ProductRepository — concreto que herda BaseRepository.
 * Encapsula toda a lógica de catálogo de produtos.
 */
export class ProductRepository extends BaseRepository<MotorcycleProduct> {
  constructor(transport: IDataTransport) {
    super(transport, 'product_items');
  }

  async fetchCatalog(opts?: {
    productId?: number;
    onlyActive?: boolean;
    storeCode?: string;
  }): Promise<CatalogResult> {
    const onlyActive = opts?.onlyActive !== false;
    const productId = opts?.productId ? Number(opts.productId) : null;
    const storeCode = opts?.storeCode;

    // Busca produtos
    const products = await this.transport.selectAll('product_items', {
      eq: {
        ...(onlyActive ? { status: 'active' } : {}),
        ...(storeCode ? { store_code: storeCode } : {}),
        ...(productId ? { id: productId } : {}),
      },
      order: 'id',
      ascending: true,
      ...(productId ? { limit: 1 } : {}),
    });

    // Busca categorias
    const categories = (await this.transport.selectAll('product_categories', {
      ...(storeCode ? { eq: { store_code: storeCode } } : {}),
      order: 'sort_order',
      ascending: true,
    })) as ProductCategory[];

    // Busca campos customizados
    const customFields = (await this.transport.selectAll('product_custom_fields', {
      columns: 'id,name',
      order: 'sort_order',
      ascending: true,
    })) as Array<{ id: number; name: string }>;

    // Busca valores customizados
    const productIds = (products || []).map((p) => (p as { id: number }).id);
    let customValues: Array<{ product_id: number; field_id: number; value: string }> = [];
    if (productIds.length > 0) {
      if (productId) {
        customValues = (await this.transport.selectAll('product_custom_values', {
          columns: 'product_id,field_id,value',
          eq: { product_id: productId },
        })) as Array<{ product_id: number; field_id: number; value: string }>;
      } else {
        const ids = productIds.slice(0, 100);
        customValues = (await this.transport.selectAll('product_custom_values', {
          columns: 'product_id,field_id,value',
          in: { column: 'product_id', values: ids },
        })) as Array<{ product_id: number; field_id: number; value: string }>;
      }
    }

    return {
      products: (products as Record<string, unknown>[]) || [],
      categories,
      custom_fields: customFields,
      custom_values: customValues,
    };
  }

  async getAllActive(storeCode?: string): Promise<MotorcycleProduct[]> {
    const catalog = await this.fetchCatalog({ onlyActive: true, storeCode });
    return ProductMapper.mapAll(catalog.products, catalog.categories, catalog.custom_fields, catalog.custom_values);
  }

  async getById(id: number): Promise<MotorcycleProduct | null> {
    const catalog = await this.fetchCatalog({ productId: id, onlyActive: true });
    const mapped = ProductMapper.mapAll(catalog.products, catalog.categories, catalog.custom_fields, catalog.custom_values);
    return mapped.find((p) => p.id === id) || null;
  }

  async getCategories(storeCode?: string): Promise<ProductCategory[]> {
    return (await this.transport.selectAll('product_categories', {
      ...(storeCode ? { eq: { store_code: storeCode } } : {}),
      order: 'sort_order',
      ascending: true,
    })) as ProductCategory[];
  }
}