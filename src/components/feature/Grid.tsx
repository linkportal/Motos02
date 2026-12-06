import { useEffect, useMemo, useState, type ReactNode } from 'react';
import useFitHeight from '@/hooks/useFitHeight';

/**
 * "Objeto Grid" — componente padrão de planilha do sistema.
 *
 * Mesmo objeto usado em Admin → Banco de Dados: cabeçalho fixo, linhas
 * compactas, ordenação ao clicar no cabeçalho, paginação e área de rolagem
 * de altura fixa (assim as barras de rolagem ficam paradas, não andam com
 * os registros).
 */

export type GridDensity = 'ultra' | 'compact' | 'normal';
export type GridViewMode = 'grid' | 'card';

export interface GridColumn<T> {
  /** Identificador único da coluna. */
  key: string;
  /** Rótulo do cabeçalho. */
  label: string;
  /** Largura fixa em pixels (opcional). */
  width?: number;
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render?: (row: T) => ReactNode;
  className?: string;
  /** Esconde a coluna no modo Cartão (ex.: índices/IDs internos). */
  hideInCard?: boolean;
  /** Fixa a coluna na borda direita: continua visível mesmo na rolagem horizontal (ideal para Ações). */
  sticky?: boolean;
}

interface GridProps<T> {
  columns: GridColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  /** Barra de filtros exibida no topo do grid. */
  filters?: ReactNode;
  /** Ações exibidas à direita da barra superior. */
  toolbar?: ReactNode;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchKeys?: (row: T) => string[];
  /** Linhas compactas (padrão, estilo planilha) ou normais. */
  density?: GridDensity;
  striped?: boolean;
  bordered?: boolean;
  showIndex?: boolean;
  /** Altura máxima da área de rolagem (px). Sem valor = altura da tela. */
  maxHeight?: number;
  /** Linhas por página. Padrão: 25. */
  pageSize?: number;
  /** Desliga a paginação (mostra tudo numa página). */
  paginated?: boolean;
  emptyMessage?: string;
  emptyHint?: string;
  loading?: boolean;
  footer?: ReactNode;
  initialSort?: { key: string; direction: 'asc' | 'desc' };
  /** Abre a folha de edição do item. */
  onEditRow?: (row: T) => void;
  /** Título exibido na folha de edição. */
  editTitle?: (row: T) => string;
  /** Conteúdo da folha de edição (ocupa toda a frente da tela). */
  renderEdit?: (row: T, close: () => void) => ReactNode;
  editWidth?: string;
  /** View inicial: planilha (padrão) ou cartão. */
  defaultViewMode?: GridViewMode;
  /** Mostra o botão Grade/Cartão. Padrão: true. Use false onde não faz sentido. */
  showViewToggle?: boolean;
  /** Como desenhar cada cartão. Sem valor, gera um cartão automático a partir das colunas. */
  renderCard?: (row: T) => ReactNode;
}

function alignClass(align?: 'left' | 'right' | 'center'): string {
  if (align === 'right') return 'text-right';
  if (align === 'center') return 'text-center';
  return 'text-left';
}

export default function Grid<T>({
  columns,
  rows,
  rowKey,
  filters,
  toolbar,
  searchable = true,
  searchPlaceholder = 'Buscar...',
  searchKeys,
  density = 'compact',
  striped = true,
  bordered = true,
  showIndex = true,
  maxHeight,
  pageSize = 25,
  paginated = true,
  emptyMessage = 'Nenhum registro encontrado',
  emptyHint,
  loading = false,
  footer,
  initialSort,
  onEditRow,
  editTitle,
  renderEdit,
  editWidth = 'max-w-3xl',
  defaultViewMode = 'grid',
  showViewToggle = true,
  renderCard,
}: GridProps<T>) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(initialSort?.key || null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(initialSort?.direction || 'asc');
  const [editingRow, setEditingRow] = useState<T | null>(null);
  const [viewMode, setViewMode] = useState<GridViewMode>(defaultViewMode);
  const [page, setPage] = useState(0);

  // Mold frame: a área de rolagem recebe a altura exata que sobra da tela,
  // então as barras de rolagem ficam paradas na moldura da tabela.
  const { scrollRef, footerRef, height } = useFitHeight<HTMLDivElement, HTMLDivElement>();

  const handleSort = (col: GridColumn<T>) => {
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
          col.sortValue ? col.sortValue(row) : String((row as Record<string, unknown>)[sortKey] ?? '');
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

  // Densidade padrão do sistema: linhas, cabeçalho e rodapé bem baixos.
  // ultra ≈ 8pt de altura (linha mais usada), compact e normal são só um
  // pouco mais altos — nada de linha "esticada".
  // Linha de 22px: 14px de altura de texto + 3px de respiro em cima e embaixo
  // (uma linha fica ~22px). Colunas com texto de duas linhas ganham o respiro
  // extra automaticamente, porque a linha cresce junto com o conteúdo.
  const cellPad =
    density === 'ultra'
      ? 'px-2 py-[3px]'
      : density === 'compact'
        ? 'px-3 py-[3px]'
        : 'px-4 py-1';
  const headPad =
    density === 'ultra'
      ? 'px-2 py-[3px]'
      : density === 'compact'
        ? 'px-3 py-[3px]'
        : 'px-4 py-1';
  const cellText =
    density === 'ultra'
      ? 'text-[10px] leading-[14px]'
      : density === 'compact'
        ? 'text-xs leading-[14px]'
        : 'text-sm leading-5';
  const headText = 'text-[10px] leading-[14px] uppercase tracking-wider';
  const borderCls = bordered ? 'border border-background-200/60' : 'border-b border-background-100';
  const canEdit = Boolean(onEditRow && renderEdit);

  const openEdit = (row: T) => setEditingRow(row);
  const closeEdit = () => setEditingRow(null);

  // Cartão automático: primeira coluna vira o título e as demais viram
  // pares rótulo/valor. Pode ser substituído por `renderCard`.
  const renderAutoCard = (row: T) => {
    const [first, ...rest] = columns;
    const visible = rest.filter((c) => !c.hideInCard && c.align !== 'right');
    const visualRest = rest.filter((c) => !c.hideInCard);
    const fields = visualRest.length ? visualRest : visible;
    return (
      <div className="bg-background-50 border border-background-200/70 rounded-lg p-3.5">
        {first && (
          <div className="pb-2.5 mb-2.5 border-b border-background-100">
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

  const hasHeader = filters || searchable || toolbar || showViewToggle;

  return (
    <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden flex flex-col">
      {hasHeader && (
        <div className="flex flex-col lg:flex-row lg:items-center gap-2 p-2 border-b border-background-200/70 bg-background-100/50 flex-shrink-0">
          {filters && <div className="flex items-center gap-2 flex-wrap">{filters}</div>}
          {searchable && (
            <div className="relative w-full lg:w-64 lg:ml-auto">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
                <i className="ri-search-line text-foreground-400 text-sm"></i>
              </span>
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1 text-sm bg-background-50 border border-background-200/70 rounded-md focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
              />
            </div>
          )}
          {toolbar && <div className="flex items-center gap-2 flex-wrap lg:ml-2">{toolbar}</div>}
          {showViewToggle && (
            <div className={`inline-flex bg-background-100 rounded-full p-0.5 flex-shrink-0 ${searchable || toolbar || filters ? 'lg:ml-2' : 'ml-auto'}`}>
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
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-background-100 sticky top-0 z-10">
                {showIndex && (
                  <th className={`${headPad} ${headText} font-semibold text-foreground-400 text-center ${borderCls} w-10`}>#</th>
                )}
                {columns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col)}
                    style={col.width ? { width: col.width, minWidth: col.width } : undefined}
                    className={`${headPad} ${headText} font-semibold text-foreground-500 ${borderCls} ${
                      col.sortable ? 'cursor-pointer select-none hover:text-foreground-900' : ''
                    } ${alignClass(col.align)} ${
                      col.sticky
                        ? 'sticky right-0 z-20 bg-background-100 border-l border-background-200/60'
                        : ''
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
                {canEdit && <th className={`${headPad} ${borderCls} w-12`}></th>}
              </tr>
            </thead>
            <tbody>
              {!loading &&
                pageRows.map((row, idx) => {
                  const key = rowKey(row);
                  return (
                    <tr
                      key={key}
                      className={`${cellText} transition-colors ${
                        striped && idx % 2 === 1 ? 'bg-background-100/40' : 'bg-background-50'
                      } hover:bg-background-100/60 ${canEdit ? 'cursor-pointer' : ''}`}
                      onClick={() => (canEdit ? openEdit(row) : undefined)}
                    >
                      {showIndex && (
                        <td className={`${cellPad} ${borderCls} text-center text-[10px] text-foreground-400 tabular-nums`}>
                          {safePage * pageSize + idx + 1}
                        </td>
                      )}
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={`${cellPad} ${borderCls} ${alignClass(col.align)} ${col.className || ''} ${
                            col.sticky
                              ? 'sticky right-0 z-[1] bg-inherit border-l border-background-200/60'
                              : ''
                          }`}
                        >
                          {col.render ? col.render(row) : (row as Record<string, unknown>)[col.key] as ReactNode}
                        </td>
                      ))}
                      {canEdit && (
                        <td className={`${cellPad} ${borderCls} text-center`}>
                          <span className="w-6 h-6 inline-flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-primary-50">
                            <i className="ri-pencil-line text-sm"></i>
                          </span>
                        </td>
                      )}
                    </tr>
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
                <i className="ri-table-line text-3xl text-foreground-300"></i>
              </span>
              <p className="text-sm text-foreground-500">{emptyMessage}</p>
              {emptyHint && <p className="text-xs text-foreground-400 mt-1">{emptyHint}</p>}
            </div>
          )}
        </div>
      ) : (
        <div
          ref={scrollRef}
          className={`p-3 overflow-auto min-h-[220px] ${height || maxHeight ? '' : 'max-h-[70vh]'}`}
          style={{ height: maxHeight ?? height ?? undefined, maxHeight: maxHeight ?? undefined }}
        >
          {!loading && processed.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {processed.map((row) => (
                <div
                  key={rowKey(row)}
                  className={canEdit ? 'cursor-pointer' : ''}
                  onClick={() => (canEdit ? openEdit(row) : undefined)}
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
                <i className="ri-layout-grid-line text-3xl text-foreground-300"></i>
              </span>
              <p className="text-sm text-foreground-500">{emptyMessage}</p>
              {emptyHint && <p className="text-xs text-foreground-400 mt-1">{emptyHint}</p>}
            </div>
          )}
        </div>
      )}

      <div
        ref={footerRef}
        className="px-3 py-1.5 border-t border-background-200/70 text-[10px] text-foreground-400 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 flex-shrink-0"
      >
        <div className="flex items-center gap-3 min-w-0">
          {footer || (
            <span>
              {paginated && processed.length > 0
                ? `${safePage * pageSize + 1}–${Math.min((safePage + 1) * pageSize, processed.length)} de ${processed.length}`
                : `${processed.length}`}{' '}
              {processed.length === 1 ? 'registro' : 'registros'}
            </span>
          )}
          {search.trim() && <span>filtrado de {rows.length}</span>}
        </div>

        {paginated && totalPages > 1 && (
          <div className="flex items-center gap-1 flex-shrink-0">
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

      {/* Folha de edição — ocupa a frente da tela */}
      {editingRow && renderEdit && (
        <div className="fixed inset-0 z-[60] flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={closeEdit} />
          <div className={`relative h-full w-full ${editWidth} bg-background-50 border-l border-background-200/70 flex flex-col`}>
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-background-200/70 bg-background-100/50">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0">
                  <i className="ri-edit-box-line text-primary-600 text-sm"></i>
                </span>
                <div className="min-w-0">
                  <p className="font-heading font-semibold text-foreground-900 text-sm truncate">
                    {editTitle ? editTitle(editingRow) : 'Editar item'}
                  </p>
                  <p className="text-[11px] text-foreground-400">Folha de edição</p>
                </div>
              </div>
              <button
                onClick={closeEdit}
                className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer flex-shrink-0"
              >
                <i className="ri-close-line text-lg"></i>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{renderEdit(editingRow, closeEdit)}</div>
          </div>
        </div>
      )}
    </div>
  );
}