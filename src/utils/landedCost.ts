/**
 * Cálculo de Custo Landed (custo aterrado) de importação.
 *
 * Modelo adotado (padrão brasileiro, simplificado para uso operacional):
 *  1. Valor da mercadoria (FOB) convertido para BRL pelo câmbio
 *  2. Frete internacional + seguro convertidos para BRL
 *  3. CIF (Valor Aduaneiro) = mercadoria + frete + seguro
 *  4. II  = CIF × II%
 *  5. IPI = (CIF + II) × IPI%
 *  6. AFRMM = Frete BRL × AFRMM% (normalmente 8%)
 *  7. ICMS (cálculo "por dentro") = base × ICMS% / (1 − ICMS%)
 *  8. Custo Landed = CIF + II + IPI + AFRMM + ICMS + outras taxas
 *
 * O markup de venda deve incidir sobre o CUSTO LANDED UNITÁRIO (custo real),
 * não sobre o valor da mercadoria.
 */

export interface LandedCostInput {
  /** Valor unitário da mercadoria na moeda de origem (cost_price) */
  productValue: number;
  /** Moeda dos valores de mercadoria/frete/seguro */
  currency: string;
  /** Câmbio: quantos BRL por 1 unidade da moeda (1 quando a moeda já é BRL) */
  exchangeRate: number;
  /** Frete internacional TOTAL do embarque, na moeda de origem */
  freight: number;
  /** Seguro internacional TOTAL do embarque, na moeda de origem */
  insurance: number;
  /** Quantidade de unidades do embarque */
  quantity: number;
  /** Imposto de Importação (%) */
  iiPercent: number;
  /** IPI (%) */
  ipiPercent: number;
  /** ICMS (%) */
  icmsPercent: number;
  /** AFRMM (%) — incidente sobre o frete */
  afrmmPercent: number;
  /** Outras taxas em BRL: desembaraço, SISCOMEX, frete interno, etc. */
  otherImportCosts: number;
}

export interface LandedCostResult {
  /** Valor total da mercadoria em BRL */
  goodsBrl: number;
  /** Frete em BRL */
  freightBrl: number;
  /** Seguro em BRL */
  insuranceBrl: number;
  /** Valor Aduaneiro (CIF) */
  cif: number;
  /** Imposto de Importação */
  ii: number;
  /** IPI */
  ipi: number;
  /** AFRMM */
  afrmm: number;
  /** ICMS */
  icms: number;
  /** Outras taxas (BRL) */
  otherImportCosts: number;
  /** Total de tributos e taxas (II + IPI + ICMS + AFRMM + outras) */
  taxes: number;
  /** Custo Landed TOTAL do embarque */
  totalLanded: number;
  /** Custo Landed UNITÁRIO (custo real por peça) */
  unitLandedCost: number;
  /** Quanto os tributos representam sobre o CIF (%) */
  effectiveTaxRate: number;
}

function safe(n: number): number {
  return Number.isFinite(n) ? n : 0;
}

export function calcLandedCost(input: LandedCostInput): LandedCostResult {
  const productValue = Math.max(0, safe(input.productValue));
  const exchangeRate = input.currency === 'BRL' ? 1 : Math.max(0, safe(input.exchangeRate)) || 1;
  const quantity = Math.max(1, Math.floor(safe(input.quantity)) || 1);
  const freight = Math.max(0, safe(input.freight));
  const insurance = Math.max(0, safe(input.insurance));
  const otherImportCosts = Math.max(0, safe(input.otherImportCosts));
  const iiPercent = Math.max(0, safe(input.iiPercent));
  const ipiPercent = Math.max(0, safe(input.ipiPercent));
  const icmsPercent = Math.max(0, safe(input.icmsPercent));
  const afrmmPercent = Math.max(0, safe(input.afrmmPercent));

  // 1) Valores convertidos para BRL (mercadoria é unitária × quantidade)
  const goodsBrl = productValue * quantity * exchangeRate;
  const freightBrl = freight * exchangeRate;
  const insuranceBrl = insurance * exchangeRate;

  // 2) Valor Aduaneiro (CIF)
  const cif = goodsBrl + freightBrl + insuranceBrl;

  // 3) Impostos
  const ii = cif * (iiPercent / 100);
  const ipi = (cif + ii) * (ipiPercent / 100);
  const afrmm = freightBrl * (afrmmPercent / 100);

  // 4) ICMS "por dentro" (o ICMS integra a própria base de cálculo)
  const icmsBaseWithoutTax = cif + ii + ipi + afrmm + otherImportCosts;
  const icms = icmsPercent > 0 && icmsPercent < 100
    ? (icmsBaseWithoutTax * (icmsPercent / 100)) / (1 - icmsPercent / 100)
    : 0;

  // 5) Totais
  const taxes = ii + ipi + icms + afrmm + otherImportCosts;
  const totalLanded = cif + taxes;
  const unitLandedCost = totalLanded / quantity;
  const effectiveTaxRate = cif > 0 ? (taxes / cif) * 100 : 0;

  return {
    goodsBrl,
    freightBrl,
    insuranceBrl,
    cif,
    ii,
    ipi,
    afrmm,
    icms,
    otherImportCosts,
    taxes,
    totalLanded,
    unitLandedCost,
    effectiveTaxRate,
  };
}

/** Preço sugerido de venda a partir do custo landed unitário e do markup (%). */
export function suggestedSalePrice(unitLandedCost: number, markupPercentage: number): number {
  const cost = Math.max(0, safe(unitLandedCost));
  const markup = safe(markupPercentage);
  return cost * (1 + markup / 100);
}

/** Índice de importação padrão sugerido no Brasil (II / IPI / ICMS / AFRMM). */
export const DEFAULT_IMPORT_TAXES = {
  iiPercent: 60,
  ipiPercent: 0,
  icmsPercent: 18,
  afrmmPercent: 8,
};