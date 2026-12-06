import { COMPANY_NAME } from '@/utils/whatsapp';

export interface OutreachMessageItem {
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface OutreachMessageOC {
  id: number;
  order_number: string | null;
  supplier_name: string;
  total: number;
  currency: string;
  source_order_id: number | null;
  items: OutreachMessageItem[];
}

/** Formata um valor monetário de acordo com a moeda. */
export function formatMoney(value: number, currency: string): string {
  const locale = currency === 'BRL' ? 'pt-BR' : 'en-US';
  try {
    return Number(value || 0).toLocaleString(locale, { style: 'currency', currency: currency || 'BRL' });
  } catch {
    return `${currency || 'BRL'} ${Number(value || 0).toFixed(2)}`;
  }
}

/**
 * Monta a mensagem de acionamento do fornecedor para uma OC.
 * Se a OC veio de uma venda (dropshipping), inclui o contexto de envio direto ao cliente.
 */
export function buildSupplierOCMessage(oc: OutreachMessageOC): string {
  const ref = oc.order_number || `OC #${oc.id}`;
  const lines = oc.items
    .map((i) => `• ${i.quantity}x ${i.product_name} — ${formatMoney(i.total_price, oc.currency)}`)
    .join('\n');
  const header = `Olá ${oc.supplier_name}, aqui é da ${COMPANY_NAME}.`;
  const ctx = oc.source_order_id
    ? `Segue a ordem de compra ${ref} (venda #${oc.source_order_id} — dropshipping, envio direto ao cliente):`
    : `Segue a ordem de compra ${ref}:`;
  const total = `Total: ${formatMoney(oc.total, oc.currency)}.`;
  const footer = oc.source_order_id
    ? 'Pode confirmar o processamento e o envio? Obrigado!'
    : 'Pode confirmar o recebimento e o prazo? Obrigado!';
  return [header, '', ctx, lines ? `\n${lines}\n` : '', `${total} ${footer}`].filter(Boolean).join('\n');
}