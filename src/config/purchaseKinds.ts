import { purchaseBadge } from '@/config/purchaseColors';

/**
 * Tipos de compra.
 *
 * Os quatro tipos abaixo são o padrão do sistema, mas podem ser criados,
 * renomeados, recoloridos, reordenados e excluídos em
 * Configurações → Tipos de Compras (ver `usePurchaseKinds`).
 */
export interface PurchaseKindOption {
  value: string;
  label: string;
  icon: string;
  color: string;
}

export interface PurchaseKindDisplay extends PurchaseKindOption {
  badge: string;
}

export const PURCHASE_KIND_ICONS = [
  { value: 'ri-shopping-bag-line', label: 'Sacola' },
  { value: 'ri-ship-2-line', label: 'Navio' },
  { value: 'ri-truck-line', label: 'Caminhão' },
  { value: 'ri-tools-line', label: 'Ferramentas' },
  { value: 'ri-box-3-line', label: 'Caixa' },
  { value: 'ri-building-2-line', label: 'Fábrica' },
  { value: 'ri-store-2-line', label: 'Loja' },
  { value: 'ri-file-list-3-line', label: 'Documento' },
];

export const DEFAULT_PURCHASE_KINDS: PurchaseKindOption[] = [
  { value: 'compra', label: 'Compra', icon: 'ri-shopping-bag-line', color: 'primary' },
  { value: 'importacao', label: 'Importação', icon: 'ri-ship-2-line', color: 'secondary' },
  { value: 'dropshipping', label: 'Dropshipping', icon: 'ri-truck-line', color: 'accent' },
  { value: 'fabricacao', label: 'Fabricação', icon: 'ri-tools-line', color: 'foreground' },
];

/** Compatibilidade: lista padrão. */
export const PURCHASE_KINDS = DEFAULT_PURCHASE_KINDS;

export const PURCHASE_KIND_VALUES: string[] = DEFAULT_PURCHASE_KINDS.map((k) => k.value);

export function withBadge(kind: PurchaseKindOption): PurchaseKindDisplay {
  return { ...kind, badge: purchaseBadge(kind.color) };
}

export function purchaseKindOf(
  value: string | null | undefined,
  list: PurchaseKindOption[] = DEFAULT_PURCHASE_KINDS
): PurchaseKindDisplay {
  const found = list.find((k) => k.value === value) || list.find((k) => k.value === value?.toLowerCase()) || list[0];
  return withBadge(found || DEFAULT_PURCHASE_KINDS[0]);
}