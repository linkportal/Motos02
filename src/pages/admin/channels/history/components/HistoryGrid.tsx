import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import type { SyncHistoryRow } from '@/hooks/useChannelSync';
import {
  AFFECTED_TABLES,
  channelMeta,
  affectedTableMeta,
  syncActionMeta,
} from '@/config/salesChannels';

interface HistoryGridProps {
  rows: SyncHistoryRow[];
  loading?: boolean;
}

const STATUS_LABEL: Record<string, string> = {
  success: 'Sucesso',
  partial: 'Parcial',
  error: 'Falha',
};

const STATUS_COLORS: Record<string, string> = {
  success: 'bg-green-100 text-green-700',
  partial: 'bg-amber-100 text-amber-700',
  error: 'bg-red-100 text-red-700',
};

function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Quantidade que "foi" processada (novos + atualizados + enviados). */
function doneCount(row: SyncHistoryRow): number {
  return (row.inserted || 0) + (row.updated || 0) + (row.pushed || 0);
}

/**
 * Grade do Histórico de Sincronizações com as informações SEPARADAS por coluna
 * (Canal, Ação, Tabela afetada, Quantidade que Foi e que Falta). O filtro por
 * Tabela afetada fica no cabeçalho da grade.
 */
export default function HistoryGrid({ rows, loading = false }: HistoryGridProps) {
  const [tableFilter, setTableFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');

  const channelsInUse = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => r.channel_key && set.add(r.channel_key));
    return Array.from(set);
  }, [rows]);

  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          (tableFilter === 'all' || r.affected_table === tableFilter) &&
          (channelFilter === 'all' || r.channel_key === channelFilter)
      ),
    [rows, tableFilter, channelFilter]
  );

  const chipCls = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
      active ? 'bg-primary-500 text-background-50' : 'bg-background-100 text-foreground-600 hover:bg-background-200/70'
    }`;

  const columns: GridColumn<SyncHistoryRow>[] = [
    {
      key: 'created_at',
      label: 'Data',
      width: 140,
      sortable: true,
      sortValue: (r) => new Date(r.created_at).getTime(),
      render: (r) => <span className="text-foreground-700 whitespace-nowrap">{formatDate(r.created_at)}</span>,
    },
    {
      key: 'channel_key',
      label: 'Canal',
      width: 150,
      sortable: true,
      sortValue: (r) => channelMeta(r.channel_key).name,
      render: (r) => {
        const m = channelMeta(r.channel_key);
        return (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 ${m.accent}`}>
              <i className={`${m.icon} text-[11px]`}></i>
            </span>
            <span className="font-medium text-foreground-900">{m.name}</span>
          </span>
        );
      },
    },
    {
      key: 'action',
      label: 'Ação',
      width: 110,
      sortable: true,
      sortValue: (r) => syncActionMeta(r.action).label,
      render: (r) => {
        const a = syncActionMeta(r.action);
        const m = channelMeta(r.channel_key);
        return (
          <Link
            to={m.moduleTo}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer hover:opacity-80 ${a.accent}`}
            title={`Ir para o módulo do ${m.name}`}
          >
            <span className="w-3.5 h-3.5 flex items-center justify-center">
              <i className={`${a.icon} text-sm`}></i>
            </span>
            {a.label}
          </Link>
        );
      },
    },
    {
      key: 'affected_table',
      label: 'Tabela afetada',
      width: 140,
      sortable: true,
      sortValue: (r) => affectedTableMeta(r.affected_table).label,
      render: (r) => {
        const t = affectedTableMeta(r.affected_table);
        return (
          <span className="inline-flex items-center gap-1.5 text-foreground-700 whitespace-nowrap">
            <span className="w-4 h-4 flex items-center justify-center text-foreground-400">
              <i className={`${t.icon} text-sm`}></i>
            </span>
            {t.label}
          </span>
        );
      },
    },
    {
      key: 'done',
      label: 'Foi',
      width: 70,
      align: 'center',
      sortable: true,
      sortValue: (r) => doneCount(r),
      render: (r) => <span className="font-semibold text-foreground-900">{doneCount(r)}</span>,
    },
    {
      key: 'pending',
      label: 'Falta',
      width: 70,
      align: 'center',
      sortable: true,
      sortValue: (r) => r.pending || 0,
      render: (r) => (
        <span className={`font-semibold ${(r.pending || 0) > 0 ? 'text-amber-600' : 'text-foreground-400'}`}>
          {r.pending || 0}
        </span>
      ),
    },
    {
      key: 'total',
      label: 'Itens',
      width: 70,
      align: 'center',
      sortable: true,
      sortValue: (r) => r.total || 0,
      render: (r) => <span className="text-foreground-600">{r.total || 0}</span>,
    },
    {
      key: 'source',
      label: 'Tipo',
      width: 100,
      sortable: true,
      sortValue: (r) => (r.source === 'automatic' ? 'Automática' : 'Manual'),
      render: (r) => (
        <span className="inline-flex items-center gap-1 text-foreground-600 whitespace-nowrap">
          <span className="w-3.5 h-3.5 flex items-center justify-center">
            <i className={r.source === 'automatic' ? 'ri-refresh-line text-secondary-500' : 'ri-hand-coin-line text-primary-500'}></i>
          </span>
          {r.source === 'automatic' ? 'Automática' : 'Manual'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      width: 100,
      sortable: true,
      sortValue: (r) => STATUS_LABEL[r.status] || r.status,
      render: (r) => (
        <span
          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
            STATUS_COLORS[r.status] || 'bg-background-100 text-foreground-500'
          }`}
        >
          {STATUS_LABEL[r.status] || r.status}
        </span>
      ),
    },
    {
      key: 'message',
      label: 'Detalhe',
      render: (r) => (
        <span className="text-foreground-500 line-clamp-1" title={r.message || ''}>
          {r.message || '—'}
        </span>
      ),
    },
  ];

  return (
    <Grid
      columns={columns}
      rows={filtered}
      rowKey={(r) => r.id}
      loading={loading}
      density="compact"
      searchable
      searchPlaceholder="Buscar no histórico..."
      searchKeys={(r) => [
        channelMeta(r.channel_key).name,
        syncActionMeta(r.action).label,
        affectedTableMeta(r.affected_table).label,
        r.message || '',
      ]}
      initialSort={{ key: 'created_at', direction: 'desc' }}
      emptyMessage="Nenhuma sincronização encontrada"
      emptyHint="Ajuste os filtros ou faça uma sincronização em um dos canais."
      filters={
        <>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-foreground-500 pr-1">
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-filter-3-line"></i></span>
            Tabela afetada
          </span>
          <button type="button" className={chipCls(tableFilter === 'all')} onClick={() => setTableFilter('all')}>
            Todas
          </button>
          {AFFECTED_TABLES.map((t) => (
            <button
              key={t.key}
              type="button"
              className={chipCls(tableFilter === t.key)}
              onClick={() => setTableFilter(t.key)}
            >
              <span className="w-3.5 h-3.5 flex items-center justify-center">
                <i className={`${t.icon} text-sm`}></i>
              </span>
              {t.label}
            </button>
          ))}
          {channelsInUse.length > 1 && (
            <>
              <span className="w-px h-5 bg-background-200/70 mx-1"></span>
              <span className="text-[11px] font-semibold text-foreground-500 pr-1">Canal</span>
              <button type="button" className={chipCls(channelFilter === 'all')} onClick={() => setChannelFilter('all')}>
                Todos
              </button>
              {channelsInUse.map((k) => {
                const m = channelMeta(k);
                return (
                  <button
                    key={k}
                    type="button"
                    className={chipCls(channelFilter === k)}
                    onClick={() => setChannelFilter(k)}
                  >
                    <span className="w-3.5 h-3.5 flex items-center justify-center">
                      <i className={`${m.icon} text-sm`}></i>
                    </span>
                    {m.name}
                  </button>
                );
              })}
            </>
          )}
        </>
      }
      footer={
        <span>
          {filtered.length} {filtered.length === 1 ? 'registro' : 'registros'}
          {rows.length !== filtered.length ? ` (filtrado de ${rows.length})` : ''}
        </span>
      }
    />
  );
}