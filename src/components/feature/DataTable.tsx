import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import useFitHeight from '@/hooks/useFitHeight';

export interface Column<T> {
  key: string;
  label: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render?: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
  headerClassName?: string;
  /** Fixa a coluna na borda direita: continua visível mesmo com a tabela larga (ideal para a coluna de ações). */
  sticky?: boolean;
  /** Esconde a coluna no modo Cartão. */
  hideInCard?: boolean;
}

export type DataTableVariant = 'simple' | 'detail';
export type DataTableViewMode = 'grid' | 'card';

interface DataTableProps<T> {
  /** Colunas (Campos) exibidas na tabela. */
  columns: Column<T>[];
  /** Linhas de dados. */
  rows: T[];
  /** Chave única de cada linha. */
  rowKey: (row: T) => string | number;
  /** Tipo 1 = simples (sem detalhes) · Tipo 2 = com painel de detalhe expansível abaixo da linha. */
  variant?: DataTableVariant;
  /** Nome da tabela (exibido como título do painel de detalhes no Tipo 2). */
  name?: string;
  /** Chave da linha selecionada/expandida (Tipo 2, controlado pelo pai). */
  selectedKey?: string | number | null;
  /** Chamado ao clicar numa linha (Tipo 2). O pai controla a seleção/expansão. */
  onSelectRow?: (row: T) => void;
  /** Conteúdo do painel de detalhes exibido abaixo da linha selecionada (Tipo 2). */
  detailContent?: (row: T, close: () => void) => ReactNode;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchKeys?: (row: T) => string[];
  /** Chamado ao clicar numa linha (Tipo 1, compat). */
  onRowClick?: (row: T) => void;
  emptyMessage?: string;
  emptyHint?: string;
  initialSort?: { key: string; direction: 'asc' | 'desc' };
  toolbar?: ReactNode;
  loading?: boolean;
  /** Mostra o botão Grade/Cartão. Padrão: true em tabelas simples; false em tabelas com detalhe. */
  showViewToggle?: boolean;
  /** View inicial: grade (padrão) ou cartão. */
  defaultViewMode?: DataTableViewMode;
  /** Como desenhar cada cartão. Sem valor, gera um cartão automático a partir das colunas. */
  renderCard?: (row: T) => ReactNode;
  /** Linhas por página. Padrão: 25. */
  pageSize?: number;
  /** Desliga a paginação. */
  paginated?: boolean;
  /** Altura máxima da área de rolagem (px). Sem valor = altura da tela. */
  maxHeight?: number;
}

function alignClass(align?: 'left' | 'right' | 'center'): string {
  if (align === 'right') return 'text-right';
  if (align === 'center') return 'text-center';
  return 'text-left';
}

export default function DataTable<T>({
  columns,
  rows,
  rowKey,
  variant = 'simple',
  name,
  selectedKey,
  onSelectRow,
  detailContent,
  searchable = true,
  searchPlaceholder = 'Buscar...',
  searchKeys,
  onRowClick,
  emptyMessage = 'Nenhum registro encontrado',
  emptyHint,
  initialSort,
  toolbar,
  loading = false,
  showViewToggle,
  defaultViewMode = 'grid',
  renderCard,
  pageSize = 25,
  paginated = true,
  maxHeight,
}: DataTableProps<T>) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(initialSort?.key || null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(initialSort?.direction || 'asc');
  const [viewMode, setViewMode] = useState<DataTableViewMode>(defaultViewMode);
  const [page, setPage] = useState(0);

  // Moldura: altura exata do que sobra da tela (barras de rolagem paradas).
  const { scrollRef, footerRef, height } = useFitHeight<HTMLDivElement, HTMLDivElement>();

  // Por padrão o botão Grade/Cartão aparece em tabelas simples e some quando a
  // tabela tem painel de detalhe (modo cartão não se aplica bem aí).
  const effectiveToggle = showViewToggle ?? variant === 'simple';

  const handleSort = (col: Column<T>) => {
    if (!col.sortable) return;
    if (sortKey === col.key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(col.key);
      setSortDir('asc');
    }
  };

  const processed = useMemo(() => {
    let result = [...rows];

    if (search.trim() && searchKeys) {
      const q = search.toLowerCase();
      result = result.filter((row) =>
        searchKeys(row).some((v) => (v || '').toLowerCase().includes(q))
      );
    }

    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col) {
        const getVal = (row: T) =>
          col.sortValue
            ? col.sortValue(row)
            : String((row as Record<string, unknown>)[sortKey] ?? '');
        result.sort((a, b) => {
          const av = getVal(a);
          const bv = getVal(b);
          const cmp =
            typeof av === 'number' && typeof bv === 'number'
              ? av - bv
              : String(av).localeCompare(String(bv), 'pt-BR', { numeric: true });
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
    }

    return result;
  }, [rows, search, searchKeys, sortKey, sortDir, columns]);

  const rowCount = rows.length;

  useEffect(() => {
    setPage(0);
  }, [search, rowCount, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(processed.length / Math.max(1, pageSize)));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = paginated
    ? processed.slice(safePage * pageSize, safePage * pageSize + pageSize)
    : processed;

  const isRowExpanded = (row: T): boolean =>
    variant === 'detail' && selectedKey != null && String(selectedKey) === String(rowKey(row));

  const renderAutoCard = (row: T) => {
    const [first, ...rest] = columns;
    const fields = rest.filter((c) => !c.hideInCard);
    return (
      <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
        {first && (
          <div className="pb-3 mb-3 border-b border-background-100">
            {first.render ? first.render(row) : ((row as Record<string, unknown>)[first.key] as ReactNode)}
          </div>
        )}
        <dl className="space-y-1.5">
          {fields.map((col) => (
            <div key={col.key} className="flex items-start justify-between gap-3">
              <dt className="text-[10px] uppercase tracking-wide text-foreground-400 mt-0.5 whitespace-nowrap">
                {col.label}
              </dt>
              <dd className="text-xs text-foreground-800 text-right min-w-0">
                {col.render ? col.render(row) : ((row as Record<string, unknown>)[col.key] as ReactNode)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    );
  };

  const cardClick = (row: T) => {
    if (variant === 'detail') onSelectRow?.(row);
    else onRowClick?.(row);
  };

  return (
    <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden flex flex-col">
      {(searchable || toolbar || effectiveToggle) && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-2 border-b border-background-200/70 bg-background-100/50 flex-shrink-0">
          {searchable && (
            <div className="relative flex-1 w-full max-w-sm">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
                <i className="ri-search-line text-foreground-400 text-sm"></i>
              </span>
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-1 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
              />
            </div>
          )}
          {toolbar && <div className="flex-1 flex items-center justify-end gap-2 flex-wrap">{toolbar}</div>}
          {effectiveToggle && (
            <div className="inline-flex bg-background-100 rounded-full p-0.5 flex-shrink-0 sm:ml-auto">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Visualizar em Grade"
                aria-pressed={viewMode === 'grid'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'grid' ? 'bg-primary-500 text-background-50' : 'text-foreground-500 hover:text-foreground-800'
                }`}
              >
                <span className="w-3.5 h-3.5 flex items-center justify-center">
                  <i className="ri-table-line text-sm"></i>
                </span>
                Grade
              </button>
              <button
                type="button"
                onClick={() => setViewMode('card')}
                title="Visualizar em Cartão"
                aria-pressed={viewMode === 'card'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'card' ? 'bg-primary-500 text-background-50' : 'text-foreground-500 hover:text-foreground-800'
                }`}
              >
                <span className="w-3.5 h-3.5 flex items-center justify-center">
                  <i className="ri-layout-grid-line text-sm"></i>
                </span>
                Cartão
              </button>
            </div>
          )}
        </div>
      )}

      {viewMode === 'grid' ? (
        <div
          ref={scrollRef}
          className={`overflow-auto min-h-[220px] ${height || maxHeight ? '' : 'max-h-[70vh]'}`}
          style={{ height: maxHeight ?? height ?? undefined, maxHeight: maxHeight ?? undefined }}
        >
          <table className="w-full">
            <thead>
              <tr className="border-b border-background-200/70 bg-background-100 sticky top-0 z-10">
                {variant === 'detail' && (
                  <th className="px-2 py-1 w-7"></th>
                )}
                {columns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col)}
                    className={`px-3 py-[3px] text-[10px] leading-[14px] uppercase tracking-wider font-semibold ${col.sortable ? 'cursor-pointer select-none hover:text-foreground-900' : ''} ${
                      alignClass(col.align)
                    } ${col.headerClassName || ''} ${col.sortable ? 'text-foreground-500' : 'text-foreground-400'} ${
                      col.sticky ? 'sticky right-0 z-20 bg-background-100 border-l border-background-200/70' : ''
                    }`}
                  >
                    <span className={`inline-flex items-center gap-1 whitespace-nowrap ${alignClass(col.align)}`}>
                      {col.label}
                      {col.sortable && sortKey === col.key ? (
                        <span className="w-3.5 h-3.5 flex items-center justify-center text-primary-600">
                          <i className={`${sortDir === 'asc' ? 'ri-arrow-up-s-line' : 'ri-arrow-down-s-line'} text-sm`}></i>
                        </span>
                      ) : col.sortable ? (
                        <span className="w-3.5 h-3.5 flex items-center justify-center text-foreground-300">
                          <i className="ri-arrow-up-down-line text-[10px]"></i>
                        </span>
                      ) : null}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => {
                const expanded = isRowExpanded(row);
                return (
                  <Fragment key={rowKey(row)}>
                    <tr
                      onClick={() => (variant === 'detail' ? onSelectRow?.(row) : onRowClick?.(row))}
                      className={`border-b border-background-100 bg-background-50 transition-colors ${
                        expanded
                          ? 'bg-primary-50/60'
                          : variant === 'detail' || onRowClick
                            ? 'hover:bg-background-100 cursor-pointer'
                            : ''
                      }`}
                    >
                      {variant === 'detail' && (
                        <td className="px-2 py-[3px] w-7 text-xs">
                          <span
                            className={`w-5 h-5 flex items-center justify-center text-primary-600 transition-transform ${expanded ? 'rotate-90' : ''}`}
                          >
                            <i className="ri-arrow-right-s-line"></i>
                          </span>
                        </td>
                      )}
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-3 py-[3px] text-xs leading-[14px] ${alignClass(col.align)} ${col.className || ''} ${
                            col.sticky ? 'sticky right-0 z-[1] bg-inherit border-l border-background-200/70' : ''
                          }`}
                        >
                          {col.render ? col.render(row) : (row as Record<string, unknown>)[col.key]}
                        </td>
                      ))}
                    </tr>

                    {variant === 'detail' && expanded && detailContent && (
                      <tr>
                        <td colSpan={columns.length + 1} className="p-0 bg-background-50">
                          <div className="border-t-2 border-primary-500">
                            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-primary-50/50 border-b border-background-200/70">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-7 h-7 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0">
                                  <i className="ri-file-list-3-line text-primary-600 text-sm"></i>
                                </span>
                                <p className="font-heading font-semibold text-foreground-900 text-sm truncate">{name || 'Detalhes'}</p>
                              </div>
                              <button
                                onClick={() => onSelectRow?.(row)}
                                className="w-8 h-8 rounded-lg hover:bg-background-100 flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
                                title="Fechar detalhes"
                              >
                                <i className="ri-close-line text-foreground-500 text-sm"></i>
                              </button>
                            </div>
                            <div className="p-4">{detailContent(row, () => onSelectRow?.(row))}</div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>

          {loading && (
            <div className="text-center py-12">
              <span className="w-9 h-9 flex items-center justify-center mx-auto mb-2">
                <i className="ri-loader-4-line text-xl text-foreground-400 animate-spin"></i>
              </span>
              <p className="text-sm text-foreground-500">Carregando...</p>
            </div>
          )}

          {!loading && processed.length === 0 && (
            <div className="text-center py-14">
              <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
                <i className="ri-file-search-line text-3xl text-foreground-300"></i>
              </span>
              <p className="text-sm text-foreground-500">{emptyMessage}</p>
              {emptyHint && <p className="text-xs text-foreground-400 mt-1">{emptyHint}</p>}
            </div>
          )}
        </div>
      ) : (
        <div
          ref={scrollRef}
          className={`p-4 overflow-auto min-h-[220px] ${height || maxHeight ? '' : 'max-h-[70vh]'}`}
          style={{ height: maxHeight ?? height ?? undefined, maxHeight: maxHeight ?? undefined }}
        >
          {pageRows.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {pageRows.map((row) => (
                <div
                  key={rowKey(row)}
                  className={variant === 'detail' || onRowClick ? 'cursor-pointer' : ''}
                  onClick={() => cardClick(row)}
                >
                  {renderCard ? renderCard(row) : renderAutoCard(row)}
                </div>
              ))}
            </div>
          )}

          {loading && (
            <div className="text-center py-12">
              <span className="w-9 h-9 flex items-center justify-center mx-auto mb-2">
                <i className="ri-loader-4-line text-xl text-foreground-400 animate-spin"></i>
              </span>
              <p className="text-sm text-foreground-500">Carregando...</p>
            </div>
          )}

          {!loading && processed.length === 0 && (
            <div className="text-center py-14">
              <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
                <i className="ri-file-search-line text-3xl text-foreground-300"></i>
              </span>
              <p className="text-sm text-foreground-500">{emptyMessage}</p>
              {emptyHint && <p className="text-xs text-foreground-400 mt-1">{emptyHint}</p>}
            </div>
          )}
        </div>
      )}

      {/* Rodapé sempre presente: mantém a moldura de altura estável no carregamento. */}
      <div
        ref={footerRef}
          className="px-3 py-1.5 border-t border-background-200/70 text-[10px] text-foreground-400 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 flex-shrink-0"
        >
          <div className="flex items-center gap-3">
            <span>
              {processed.length === 0
                ? '0 registros'
                : `${paginated ? `${safePage * pageSize + 1}–${Math.min((safePage + 1) * pageSize, processed.length)} de ` : ''}${processed.length} ${processed.length === 1 ? 'registro' : 'registros'}`}
            </span>
            {search.trim() && <span className="whitespace-nowrap">filtrado de {rows.length}</span>}
            {loading && <span className="whitespace-nowrap">carregando...</span>}
          </div>

          {paginated && totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage(0)}
                disabled={safePage === 0}
                title="Primeira página"
                className="w-6 h-6 flex items-center justify-center rounded border border-background-200/70 text-foreground-500 hover:bg-background-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <i className="ri-skip-back-line text-[11px]"></i>
              </button>
              <button
                type="button"
                onClick={() => setPage(Math.max(0, safePage - 1))}
                disabled={safePage === 0}
                title="Página anterior"
                className="w-6 h-6 flex items-center justify-center rounded border border-background-200/70 text-foreground-500 hover:bg-background-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <i className="ri-arrow-left-s-line text-sm"></i>
              </button>
              <span className="px-2 py-0.5 text-[10px] text-foreground-600 bg-background-100 rounded border border-background-200/70 whitespace-nowrap">
                {safePage + 1} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage(Math.min(totalPages - 1, safePage + 1))}
                disabled={safePage >= totalPages - 1}
                title="Próxima página"
                className="w-6 h-6 flex items-center justify-center rounded border border-background-200/70 text-foreground-500 hover:bg-background-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <i className="ri-arrow-right-s-line text-sm"></i>
              </button>
              <button
                type="button"
                onClick={() => setPage(totalPages - 1)}
                disabled={safePage >= totalPages - 1}
                title="Última página"
                className="w-6 h-6 flex items-center justify-center rounded border border-background-200/70 text-foreground-500 hover:bg-background-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <i className="ri-skip-forward-line text-[11px]"></i>
              </button>
            </div>
          )}
        </div>
    </div>
  );
}