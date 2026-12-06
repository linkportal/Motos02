import type { MotorcycleProduct, ProductCategory } from '@/types/product';

interface CatalogProduct {
  id: number;
  name: string;
  category_id: number | null;
  status: string;
  description: string | null;
  price: number | string | null;
  stock: number | null;
  discount_enabled: boolean;
  discount_price: number | string | null;
  media: Array<{ url?: string }>;
  weight_kg: number | string | null;
  length_cm: number | string | null;
  width_cm: number | string | null;
  height_cm: number | string | null;
  bom: MotorcycleProduct['bom'];
}

interface CatalogCustomField {
  id: number;
  name: string;
}

interface CatalogCustomValue {
  product_id: number;
  field_id: number;
  value: string;
}

/**
 * Mapper OOP — Abstração da transformação de dados do banco → modelo de domínio.
 * Encapsula toda a lógica de mapeamento de produtos e categorias.
 */
export class ProductMapper {
  static buildCategoryMap(categories: ProductCategory[]): Map<number, string> {
    const map = new Map<number, string>();
    for (const c of categories) {
      map.set(c.id, c.name);
    }
    return map;
  }

  static buildCustomValueMap(
    customFields: CatalogCustomField[],
    customValues: CatalogCustomValue[]
  ): Map<number, Map<string, string>> {
    const fieldMap = new Map<number, string>();
    for (const f of customFields) {
      fieldMap.set(f.id, f.name);
    }

    const cvMap = new Map<number, Map<string, string>>();
    for (const v of customValues) {
      const fname = fieldMap.get(v.field_id);
      if (!fname) continue;
      if (!cvMap.has(v.product_id)) cvMap.set(v.product_id, new Map());
      cvMap.get(v.product_id)!.set(fname, String(v.value || ''));
    }
    return cvMap;
  }

  static mapProduct(
    item: Record<string, unknown>,
    customValuesMap: Map<number, Map<string, string>>,
    categoryMap: Map<number, string>
  ): MotorcycleProduct {
    const cv = customValuesMap.get(item.id as number) || new Map();
    const getValue = (key: string, def = '') => cv.get(key) || def;

    const price = Number(item.price || 0);
    const discountEnabled = Boolean(item.discount_enabled);
    const discountPrice = discountEnabled && item.discount_price ? Number(item.discount_price) : null;
    const media = (item.media as Array<{ url?: string }>) || [];
    const categoryId = item.category_id as number | null;
    const stock = Number(item.stock || 0);

    const images = media
      .map((m) => (m && typeof m.url === 'string' ? m.url : ''))
      .filter((url) => Boolean(url));

    return {
      id: item.id as number,
      name: item.name as string,
      brand: getValue('brand'),
      price,
      originalPrice: discountPrice,
      category: categoryId != null ? (categoryMap.get(categoryId) || '') : '',
      categoryId: categoryId ?? 0,
      autonomy: Number(getValue('autonomy', '0')),
      topSpeed: getValue('top_speed'),
      motorPower: getValue('motor_power'),
      batteryCapacity: getValue('battery_capacity'),
      chargingTime: getValue('charging_time'),
      image: media[0]?.url || '',
      images,
      badge: getValue('badge'),
      rating: Number(getValue('rating', '0')),
      reviews: Number(getValue('reviews', '0')),
      inStock: stock > 0,
      stock,
      description: (item.description as string) || '',
      status: (item.status as string) || '',
      weightKg: item.weight_kg != null ? Number(item.weight_kg) : null,
      lengthCm: item.length_cm != null ? Number(item.length_cm) : null,
      widthCm: item.width_cm != null ? Number(item.width_cm) : null,
      heightCm: item.height_cm != null ? Number(item.height_cm) : null,
      bom: Array.isArray(item.bom) ? (item.bom as MotorcycleProduct['bom']) : [],
    };
  }

  static mapAll(
    products: Record<string, unknown>[],
    categories: ProductCategory[],
    customFields: CatalogCustomField[],
    customValues: CatalogCustomValue[]
  ): MotorcycleProduct[] {
    const categoryMap = this.buildCategoryMap(categories);
    const cvMap = this.buildCustomValueMap(customFields, customValues);
    return products.map((p) => this.mapProduct(p, cvMap, categoryMap));
  }
}