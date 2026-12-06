/**
 * Listas configuráveis de Compras (moeda, método de envio e condições de
 * pagamento). Ficam em Configurações → Compras e são gravadas na tabela
 * `settings` como JSON — mesmo modelo dos status e tipos de compra.
 */
export interface PurchaseOption {
  value: string;
  label: string;
}

export type PurchaseOptionListKey =
  | 'purchase_currencies'
  | 'purchase_shipping_methods'
  | 'purchase_payment_terms'
  | 'purchase_supplier_names'
  | 'purchase_supplier_types';

export const DEFAULT_PURCHASE_CURRENCIES: PurchaseOption[] = [
  { value: 'USD', label: 'USD - Dólar Americano' },
  { value: 'BRL', label: 'BRL - Real Brasileiro' },
  { value: 'CNY', label: 'CNY - Yuan Chinês' },
  { value: 'EUR', label: 'EUR - Euro' },
];

export const DEFAULT_PURCHASE_SHIPPING_METHODS: PurchaseOption[] = [
  { value: 'Marítimo (FCL)', label: 'Marítimo (FCL - Container Fechado)' },
  { value: 'Marítimo (LCL)', label: 'Marítimo (LCL - Carga Consolidada)' },
  { value: 'Aéreo', label: 'Aéreo' },
  { value: 'Transportadora Nacional', label: 'Transportadora Nacional' },
  { value: 'Correios / Sedex', label: 'Correios / Sedex' },
  { value: 'Mercado Envios', label: 'Mercado Envios' },
];

export const DEFAULT_PURCHASE_PAYMENT_TERMS: PurchaseOption[] = [
  { value: 'À vista', label: 'À vista' },
  { value: '30 dias', label: '30 dias' },
  { value: '30% adiantado / 70% no embarque', label: '30% adiantado / 70% no embarque' },
  { value: '50% adiantado / 50% na entrega', label: '50% adiantado / 50% na entrega' },
  { value: '30/60/90 dias', label: '30/60/90 dias' },
];

export const DEFAULT_PURCHASE_SUPPLIER_NAMES: PurchaseOption[] = [
  { value: 'GreenPower Shenzhen', label: 'GreenPower Shenzhen' },
  { value: 'Fábrica Direta', label: 'Fábrica Direta' },
  { value: 'Distribuidor Nacional', label: 'Distribuidor Nacional' },
];

export const DEFAULT_PURCHASE_SUPPLIER_TYPES: PurchaseOption[] = [
  { value: 'Fabricante', label: 'Fabricante' },
  { value: 'Distribuidor', label: 'Distribuidor' },
  { value: 'Importador', label: 'Importador' },
  { value: 'Atacadista', label: 'Atacadista' },
  { value: 'Representante', label: 'Representante' },
  { value: 'Serviço', label: 'Serviço' },
];

export const PURCHASE_OPTION_LISTS: Record<
  PurchaseOptionListKey,
  { title: string; description: string; defaults: PurchaseOption[]; icon: string; color: string }
> = {
  purchase_currencies: {
    title: 'Moedas',
    description: 'Moedas disponíveis ao cadastrar e editar compras',
    defaults: DEFAULT_PURCHASE_CURRENCIES,
    icon: 'ri-money-dollar-circle-line',
    color: 'primary',
  },
  purchase_shipping_methods: {
    title: 'Métodos de Envio',
    description: 'Frete marítimo, aéreo, transportadora e outros',
    defaults: DEFAULT_PURCHASE_SHIPPING_METHODS,
    icon: 'ri-ship-2-line',
    color: 'accent',
  },
  purchase_payment_terms: {
    title: 'Condições de Pagamento',
    description: 'À vista, 30 dias, sinal + saldo no embarque...',
    defaults: DEFAULT_PURCHASE_PAYMENT_TERMS,
    icon: 'ri-hand-coin-line',
    color: 'secondary',
  },
  purchase_supplier_names: {
    title: 'Fornecedores',
    description: 'Lista rápida de nomes usada na hora de escolher o fornecedor da compra',
    defaults: DEFAULT_PURCHASE_SUPPLIER_NAMES,
    icon: 'ri-team-line',
    color: 'primary',
  },
  purchase_supplier_types: {
    title: 'Tipos de Fornecedor',
    description: 'Fabricante, distribuidor, importador... usado no cadastro de fornecedor',
    defaults: DEFAULT_PURCHASE_SUPPLIER_TYPES,
    icon: 'ri-stack-line',
    color: 'accent',
  },
};

export const PURCHASE_OPTION_KEYS: PurchaseOptionListKey[] = [
  'purchase_currencies',
  'purchase_shipping_methods',
  'purchase_payment_terms',
  'purchase_supplier_names',
  'purchase_supplier_types',
];

export function parsePurchaseOptions(raw: string | null | undefined, fallback: PurchaseOption[]): PurchaseOption[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return fallback;
    const list = parsed
      .map((item) => {
        const row = item as Record<string, unknown>;
        const value = String(row.value ?? row.label ?? '').trim();
        const label = String(row.label ?? row.value ?? '').trim();
        if (!value || !label) return null;
        return { value, label } as PurchaseOption;
      })
      .filter((o): o is PurchaseOption => o !== null);
    return list.length > 0 ? list : fallback;
  } catch {
    return fallback;
  }
}