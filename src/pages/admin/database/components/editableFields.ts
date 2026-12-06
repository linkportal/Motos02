export type InlineFieldType = 'text' | 'number' | 'select';

export interface InlineOption {
  value: string;
  label: string;
}

export interface InlineField {
  column: string;
  label: string;
  type: InlineFieldType;
  placeholder?: string;
  options?: InlineOption[];
}

/**
 * Campos que nunca podem ser editados direto na célula.
 * id/created_at/updated_at/user_id são controle interno do registro.
 */
const PROTECTED_COLUMNS = new Set(['id', 'created_at', 'updated_at', 'user_id']);

/** Nomes amigáveis para as colunas mais comuns (o resto vira "nome da coluna"). */
const COLUMN_LABELS: Record<string, string> = {
  name: 'Nome',
  status: 'Status',
  canal: 'Canal',
  plataforma: 'Plataforma',
  email: 'E-mail',
  phone: 'Telefone',
  price: 'Preço',
  stock: 'Estoque',
  sort_order: 'Ordem',
  label: 'Rótulo',
  country: 'País',
  platform: 'Plataforma',
  contact_email: 'E-mail de contato',
  contact_phone: 'Telefone de contato',
  company: 'Empresa',
  city: 'Cidade',
  state: 'Estado',
  notes: 'Observações',
  quantity: 'Quantidade',
  unit_price: 'Preço unitário',
  total: 'Total',
  currency: 'Moeda',
  sku: 'SKU',
  reference: 'Referência',
  description: 'Descrição',
  title: 'Título',
  priority: 'Prioridade',
  stage_id: 'Etapa',
  owner: 'Responsável',
  amount: 'Valor',
  due_date: 'Vencimento',
  paid_at: 'Pago em',
  active: 'Ativo',
};

/** Rótulos de valores conhecidos (deixa o select mais legível). */
const VALUE_LABELS: Record<string, Record<string, string>> = {
  status: {
    active: 'Ativo',
    inactive: 'Inativo',
    draft: 'Rascunho',
    lead: 'Lead',
    qualified: 'Qualificado',
    won: 'Ganho',
    lost: 'Perdido',
    paid: 'Pago',
    pending_payment: 'Pagamento pendente',
    pending: 'Pendente',
    cancelled: 'Cancelado',
    refunded: 'Reembolsado',
    processing: 'Em processamento',
    shipped: 'Enviado',
    delivered: 'Entregue',
    open: 'Aberto',
    done: 'Concluído',
  },
};

const MAX_TEXT_LENGTH = 220;
const MAX_SELECT_OPTIONS = 12;
const SAMPLE_ROWS = 400;

function humanize(column: string): string {
  return COLUMN_LABELS[column] || column.replace(/_/g, ' ');
}

/**
 * Descobre automaticamente quais colunas da tabela podem ser editadas na
 * própria célula. Vale para qualquer tabela do Banco de Dados: texto e números
 * viram campo, colunas com poucos valores repetidos viram select, e colunas
 * complexas (JSON, listas, textos longos) ficam somente leitura.
 */
export function deriveInlineFields(rows: Record<string, unknown>[]): InlineField[] {
  const kinds = new Map<string, 'number' | 'text' | 'boolean' | 'skip'>();
  const distinct = new Map<string, Set<string>>();
  const sample = rows.slice(0, SAMPLE_ROWS);

  for (const row of sample) {
    for (const [col, raw] of Object.entries(row)) {
      if (PROTECTED_COLUMNS.has(col)) continue;
      if (kinds.get(col) === 'skip') continue;
      if (raw === null || raw === undefined) continue;

      if (typeof raw === 'object') {
        kinds.set(col, 'skip');
        continue;
      }
      if (typeof raw === 'boolean') {
        if (!kinds.has(col)) kinds.set(col, 'boolean');
        continue;
      }
      if (typeof raw === 'number') {
        if (!kinds.has(col)) kinds.set(col, 'number');
        continue;
      }

      const text = String(raw);
      if (text.length > MAX_TEXT_LENGTH) {
        kinds.set(col, 'skip');
        distinct.delete(col);
        continue;
      }
      if (!kinds.has(col)) kinds.set(col, 'text');
      const set = distinct.get(col) || new Set<string>();
      if (set.size <= MAX_SELECT_OPTIONS) set.add(text);
      distinct.set(col, set);
    }
  }

  const fields: InlineField[] = [];

  kinds.forEach((kind, column) => {
    if (kind === 'skip') return;
    const label = humanize(column);

    if (kind === 'boolean') {
      fields.push({
        column,
        label,
        type: 'select',
        options: [
          { value: 'true', label: 'Sim' },
          { value: 'false', label: 'Não' },
        ],
      });
      return;
    }

    if (kind === 'number') {
      fields.push({ column, label, type: 'number' });
      return;
    }

    const values = Array.from(distinct.get(column) || []).filter((v) => v.trim() !== '');
    const looksLikeChoice =
      values.length >= 2 &&
      values.length <= MAX_SELECT_OPTIONS &&
      values.length < Math.max(3, sample.length);

    if (looksLikeChoice) {
      const labels = VALUE_LABELS[column] || {};
      fields.push({
        column,
        label,
        type: 'select',
        options: values
          .sort((a, b) => a.localeCompare(b, 'pt-BR'))
          .map((value) => ({ value, label: labels[value] || value })),
      });
      return;
    }

    fields.push({ column, label, type: 'text' });
  });

  return fields.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

export function buildInlineMap(fields: InlineField[]): Map<string, InlineField> {
  const map = new Map<string, InlineField>();
  fields.forEach((f) => map.set(f.column, f));
  return map;
}