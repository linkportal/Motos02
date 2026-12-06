/**
 * Compra em branco / rascunho.
 *
 * `purchase_orders.supplier_id` é opcional no banco, então uma compra pode ser
 * criada sem fornecedor de verdade — nada de fornecedor técnico escondido.
 *
 * O que resta aqui é só compatibilidade de leitura: versões antigas do sistema
 * criavam um fornecedor interno chamado "Sem fornecedor". Ele continua sendo
 * escondido dos seletores caso ainda exista algum registro legado no banco.
 */
export const DRAFT_SUPPLIER_NAME = 'Sem fornecedor';

export const NO_SUPPLIER_LABEL = 'Sem fornecedor (rascunho)';

export function isDraftSupplier(supplier: { name?: string | null }): boolean {
  return (supplier?.name || '').trim().toLowerCase() === DRAFT_SUPPLIER_NAME.toLowerCase();
}

/** Nome exibido na tabela/lista quando a compra não tem fornecedor. */
export function supplierDisplayName(
  supplier: { name?: string | null } | null | undefined,
  fallback?: string | null
): string {
  const name = (supplier?.name || '').trim();
  if (name && !isDraftSupplier(supplier)) return name;
  return fallback?.trim() || 'Sem fornecedor';
}