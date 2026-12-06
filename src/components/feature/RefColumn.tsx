import type { ReactNode } from 'react';
import type { Column } from '@/components/feature/DataTable';

interface RefBadgeProps {
  id: number | string | null | undefined;
}

/** Selo de referência mostrando o #ID de um registro. */
export function RefBadge({ id }: RefBadgeProps) {
  if (id === null || id === undefined || id === '') {
    return <span className="text-xs text-foreground-400">—</span>;
  }
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-background-100 text-foreground-600 font-mono text-[11px] font-semibold whitespace-nowrap">
      #{id}
    </span>
  );
}

/**
 * Cria a coluna padrão "Ref" (referência/#ID) para qualquer tabela do admin.
 * Use sempre como primeira coluna da lista de colunas.
 */
export function refColumn<T>(getId: (row: T) => number | string | null | undefined): Column<T> {
  const render = (row: T): ReactNode => <RefBadge id={getId(row)} />;
  return {
    key: '__ref',
    label: 'Ref',
    sortable: true,
    sortValue: (row) => {
      const id = getId(row);
      const n = Number(id);
      return Number.isNaN(n) ? String(id ?? '') : n;
    },
    render,
  };
}