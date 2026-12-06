export function isEmptyValue(value: unknown): boolean {
  return value === null || value === undefined || value === '';
}

export function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'object') {
    try {
      const text = JSON.stringify(value);
      return text.length > 80 ? `${text.slice(0, 80)}...` : text;
    } catch {
      return String(value);
    }
  }
  const str = String(value);
  return str.length > 60 ? `${str.slice(0, 60)}...` : str;
}

export function formatFullValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export function formatDateTime(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const raw = String(value);
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

const GREEN_WORDS = ['active', 'ativo', 'admin', 'paid', 'pago', 'delivered', 'entregue', 'liberada', 'liberado', 'completed', 'concluido', 'concluído', 'success', 'sucesso'];
const RED_WORDS = ['inactive', 'inativo', 'cancelled', 'canceled', 'cancelada', 'cancelado', 'refunded', 'failed', 'erro', 'error', 'rejected'];
const AMBER_WORDS = ['draft', 'rascunho', 'pending_payment', 'pending', 'pendente', 'user', 'processing', 'aguardando', 'open', 'aberto'];

export function getCellClass(column: string, value: unknown): string {
  if (value === null || value === undefined) return 'text-foreground-300 italic';

  const asText = typeof value === 'object' ? formatCellValue(value) : String(value);
  const lowered = asText.toLowerCase();

  if (column === 'status' || column === 'role' || column === 'situacao' || column === 'state') {
    if (GREEN_WORDS.includes(lowered)) return 'text-green-600 font-medium';
    if (RED_WORDS.includes(lowered)) return 'text-red-500 font-medium';
    if (AMBER_WORDS.includes(lowered)) return 'text-yellow-600 font-medium';
    return 'text-foreground-700';
  }

  if (column === 'id') return 'text-foreground-400 font-mono text-[11px]';
  if (column.endsWith('_id')) return 'text-primary-500 font-mono text-[11px]';
  if (column.endsWith('_at') || column.endsWith('_date')) return 'text-foreground-400 text-[11px] whitespace-nowrap';
  if (
    column === 'price' ||
    column === 'cost_price' ||
    column === 'unit_price' ||
    column === 'total_amount' ||
    column === 'subtotal' ||
    column.endsWith('_total') ||
    column.endsWith('_price')
  ) {
    return 'text-foreground-700 font-medium tabular-nums';
  }

  return 'text-foreground-700';
}