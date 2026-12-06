// Helpers para exportar e importar dados em CSV no painel admin

import { saveTextFile, type SaveOutcome } from '@/utils/download';

function cellValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function escapeCell(value: unknown): string {
  const str = cellValue(value);
  if (/[",\n\r]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

/**
 * Exporta um array de objetos para CSV usando o mesmo diálogo "Salvar como"
 * do Backup — o arquivo não abre numa aba do navegador.
 */
export function buildCsv(rows: Record<string, unknown>[]): string {
  if (!rows || rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const lines: string[] = [headers.map(escapeCell).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCell(row[h])).join(','));
  }
  return `\ufeff${lines.join('\r\n')}`;
}

/**
 * Exporta um array de objetos para um arquivo CSV e salva no computador.
 * Retorna o resultado do salvamento (salvo / cancelado / download disparado).
 */
export async function exportCsv(
  filename: string,
  rows: Record<string, unknown>[],
): Promise<SaveOutcome | null> {
  const content = buildCsv(rows);
  if (!content) return null;
  return saveTextFile({
    filename,
    content,
    mime: 'text/csv',
    description: 'Planilha CSV',
    extension: '.csv',
  });
}

/** Converte o texto de um arquivo CSV em um array de objetos (chave = cabeçalho). */
export function parseCsv(text: string): Record<string, string>[] {
  const clean = String(text || '').replace(/^\ufeff/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);

  if (rows.length === 0) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = (r[i] || '').trim();
    });
    return obj;
  });
}

/** Lê uma célula procurando por vários nomes de coluna possíveis (ignora maiúsculas/minúsculas). */
export function getCell(row: Record<string, string>, keys: string[]): string {
  const lower = Object.keys(row).reduce<Record<string, string>>((acc, k) => {
    acc[k.toLowerCase()] = row[k];
    return acc;
  }, {});
  for (const k of keys) {
    const v = lower[k.toLowerCase()];
    if (v !== undefined) return v;
  }
  return '';
}

/** Converte texto numérico (inclusive formato brasileiro 1.234,56) para número. */
export function csvNumber(value: string | undefined | null): number | null {
  if (value == null || String(value).trim() === '') return null;
  let s = String(value).trim().replace(/[R$\s]/g, '');
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isNaN(n) ? null : n;
}

/**
 * Interpreta a célula de itens no formato "Nome|Qtd|Preco;Nome2|Qtd2|Preco2".
 * Usada nas importações de Ordens de Compra e Pedidos.
 */
export function parseItemsCell(value: string): { product_name: string; quantity: number; unit_price: number }[] {
  const parts = (value || '').split(';').map((p) => p.trim()).filter(Boolean);
  const items: { product_name: string; quantity: number; unit_price: number }[] = [];
  for (const part of parts) {
    const [name, qty, price] = part.split('|').map((x) => x.trim());
    if (!name) continue;
    const quantity = Number(qty) || 1;
    const unit_price = Number(price) || 0;
    if (unit_price <= 0) continue;
    items.push({ product_name: name, quantity, unit_price });
  }
  return items;
}