export interface MotorcycleProduct {
  id: number;
  name: string;
  brand: string;
  price: number;
  originalPrice: number | null;
  category: string;
  categoryId: number;
  autonomy: number;
  topSpeed: string;
  motorPower: string;
  batteryCapacity: string;
  chargingTime: string;
  image: string;
  /** Todas as imagens do anúncio (galeria completa) */
  images: string[];
  badge: string;
  rating: number;
  reviews: number;
  inStock: boolean;
  stock: number;
  description: string;
  status: string;
  weightKg: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  bom: Array<{
    name: string;
    reference: string;
    quantity: number;
    unit_cost: number | null;
    notes: string;
  }>;
}

export interface ProductCategory {
  id: number;
  name: string;
  sort_order: number;
  brand?: string;
  store_code?: string;
}