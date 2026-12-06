/**
 * Motor de custeio (ERP).
 *
 * Método adotado: CUSTO MÉDIO PONDERADO MÓVEL (padrão Brasil/Odoo).
 *
 *   novo_custo = (qtd_estoque × custo_atual + qtd_entrada × custo_unitario_entrada)
 *                ÷ (qtd_estoque + qtd_entrada)
 *
 * O "custo_unitario_entrada" é o CUSTO REAL da entrada (custo landed), ou seja,
 * o valor da mercadoria somado à parte proporcional de frete, seguro, desembaraço
 * e impostos de importação/compra daquela ordem.
 */

export interface CostResult {
  newQty: number;
  newAvgCost: number;
}

function safe(n: number): number {
  return Number.isFinite(n) ? n : 0;
}

/** Custo médio ponderado móvel após uma entrada no estoque. */
export function movingAverageCost(
  currentQty: number,
  currentAvgCost: number,
  incomingQty: number,
  incomingUnitCost: number
): CostResult {
  const q = Math.max(0, safe(currentQty));
  const c = Math.max(0, safe(currentAvgCost));
  const iq = Math.max(0, safe(incomingQty));
  const ic = Math.max(0, safe(incomingUnitCost));

  const newQty = q + iq;
  if (newQty <= 0) return { newQty: 0, newAvgCost: 0 };
  const newAvgCost = (q * c + iq * ic) / newQty;
  return { newQty, newAvgCost };
}

/** Custo se a política for "última entrada" (substitui pelo último custo). */
export function lastEntryCost(incomingUnitCost: number): number {
  return Math.max(0, safe(incomingUnitCost));
}

export interface CostOrderItem {
  quantity: number;
  unit_price: number;
  total_price?: number | null;
}

export interface CostOrder {
  shipping_cost?: number | null;
  insurance_cost?: number | null;
  customs_cost?: number | null;
  other_costs?: number | null;
  ii_amount?: number | null;
  ipi_amount?: number | null;
  icms_amount?: number | null;
  afrmm_amount?: number | null;
  items?: CostOrderItem[];
}

/**
 * Custo REAL unitário de um item da ordem de compra/importação.
 * Rateia frete + seguro + desembaraço + impostos proporcionalmente ao valor
 * de mercadoria de cada item e devolve o custo por unidade.
 */
export function itemLandedUnitCost(order: CostOrder, item: CostOrderItem): number {
  const items = order.items || [];
  const itemMerch = safe(item.total_price) || safe(item.quantity) * safe(item.unit_price);
  const merchTotal = items.reduce(
    (s, i) => s + (safe(i.total_price) || safe(i.quantity) * safe(i.unit_price)),
    0
  );
  const share = merchTotal > 0 ? itemMerch / merchTotal : items.length ? 1 / items.length : 0;

  const extras =
    safe(order.shipping_cost) +
    safe(order.insurance_cost) +
    safe(order.customs_cost) +
    safe(order.other_costs) +
    safe(order.ii_amount) +
    safe(order.ipi_amount) +
    safe(order.icms_amount) +
    safe(order.afrmm_amount);

  const itemCostTotal = itemMerch + extras * share;
  const qty = safe(item.quantity) || 1;
  return itemCostTotal / qty;
}

/** Margem (%) sobre o preço de venda: (preço − custo) ÷ preço × 100. */
export function marginPercent(salePrice: number, cost: number): number {
  const p = safe(salePrice);
  const c = safe(cost);
  if (p <= 0) return 0;
  return ((p - c) / p) * 100;
}

/** Markup (%) sobre o custo: (preço − custo) ÷ custo × 100. */
export function markupPercent(salePrice: number, cost: number): number {
  const p = safe(salePrice);
  const c = safe(cost);
  if (c <= 0) return 0;
  return ((p - c) / c) * 100;
}

export const COST_METHOD_LABELS: Record<string, string> = {
  moving_average: 'Custo Médio Ponderado',
  last_entry: 'Última Entrada',
  fifo: 'FIFO (Primeiro a Entrar)',
};

/* ------------------------------------------------------------------ *
 * Camadas de avaliação de estoque (Stock Valuation Layers — FIFO)
 * ------------------------------------------------------------------ */

export interface ValuationLayer {
  id: number;
  remaining_qty: number;
  unit_cost: number;
}

export interface FifoLayerUse {
  layerId: number;
  qty: number;
  unitCost: number;
}

export interface FifoConsumption {
  /** Custo total das unidades consumidas. */
  totalCost: number;
  /** Quantidade efetivamente consumida. */
  consumedQty: number;
  /** Quantidade que sobrou sem camada suficiente (estoque negativo). */
  missingQty: number;
  /** Custo médio unitário resultante. */
  unitCost: number;
  /** Detalhe do que foi consumido por camada. */
  layers: FifoLayerUse[];
}

/**
 * Consome as camadas mais antigas primeiro (FIFO real, modelo do Odoo).
 * Retorna quanto custou a saída e quais camadas foram usadas.
 */
export function consumeFifoLayers(layers: ValuationLayer[], quantity: number): FifoConsumption {
  const sorted = [...layers]
    .filter((l) => safe(l.remaining_qty) > 0)
    .sort((a, b) => a.id - b.id);
  let remaining = Math.max(0, safe(quantity));
  let totalCost = 0;
  let consumedQty = 0;
  const used: FifoLayerUse[] = [];

  for (const layer of sorted) {
    if (remaining <= 0) break;
    const take = Math.min(safe(layer.remaining_qty), remaining);
    totalCost += take * safe(layer.unit_cost);
    consumedQty += take;
    remaining -= take;
    used.push({ layerId: layer.id, qty: take, unitCost: safe(layer.unit_cost) });
  }

  return {
    totalCost,
    consumedQty,
    missingQty: remaining,
    unitCost: consumedQty > 0 ? totalCost / consumedQty : 0,
    layers: used,
  };
}

/**
 * Novo custo unitário após uma REAVALIAÇÃO (lançamento de custo extra já em estoque).
 * O valor adicionado é diluído pela quantidade atual em estoque.
 */
export function revalueUnitCost(currentQty: number, currentUnitCost: number, addedValue: number): number {
  const q = Math.max(0, safe(currentQty));
  if (q <= 0) return Math.max(0, safe(currentUnitCost));
  return Math.max(0, safe(currentUnitCost)) + Math.max(0, safe(addedValue)) / q;
}

/** Valor do estoque de um item (quantidade × custo unitário). */
export function inventoryValue(qty: number, unitCost: number): number {
  return Math.max(0, safe(qty)) * Math.max(0, safe(unitCost));
}

export const REVALUATION_METHOD_LABELS: Record<string, string> = {
  by_value: 'Proporcional ao valor',
  by_quantity: 'Proporcional à quantidade',
  by_weight: 'Proporcional ao peso',
};