export interface BomItem {
  key: string;
  name: string;
  reference: string;
  quantity: number;
  unit_cost: number | null;
  notes: string;
}

export interface AdminMediaItem {
  url: string;
  type: string;
}

export interface AdminCustomField {
  id: number;
  name: string;
  field_type: string;
  options: string[];
  required: boolean;
  sort_order: number;
}

export interface AdminVariant {
  key: string;
  name: string;
  options: string[];
}

export interface AdminSku {
  key: string;
  label: string;
  options: string[];
  price: string;
  stock: string;
}

export interface AdminProduct {
  id: number;
  name: string;
  reference: string;
  category_id: number | null;
  status: string;
  description: string;
  currency: string;
  price: number;
  stock: number | null;
  operation_model: string;
  replenish_min_stock: number | null;
  tax_profile_id: number | null;
  cost_price: number | null;
  discount_enabled: boolean;
  discount_price: number | null;
  weight_kg: number | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  store_code: string;
  auto_sync: boolean;
  external_source: string;
  external_id: string;
  bom: BomItem[];
  media: AdminMediaItem[];
  custom_values: Record<number, string>;
  variants: AdminVariant[];
  skus: AdminSku[];
  product_categories?: { id: number; name: string; sort_order: number } | null;
}