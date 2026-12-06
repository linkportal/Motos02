import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell from '@/components/feature/SectionShell';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import ConfirmDialog from '@/components/base/ConfirmDialog';
import { usePurchaseChannels, type PurchaseChannel } from '@/hooks/usePurchaseChannels';
import {
  CHANNEL_KIND_OPTIONS,
  CURRENCY_OPTIONS,
  channelAccent,
  channelIcon,
  channelKindLabel,
  type ChannelKind,
} from '@/lib/purchaseChannels';
import ChannelFormModal from './components/ChannelFormModal';
import InlineEditableCell from './components/InlineEditableCell';

function fmtDate(value: string | null): string {
  if (!value) return 'Nunca';
  try {
    return new Date(value).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function kindBadge(kind: ChannelKind): string {
  if (kind === 'purchase') return 'bg-secondary-100 text-secondary-800';
  if (kind === 'both') return 'bg-accent-100 text-accent-800';
  return 'bg-primary-100 text-primary-700';
}

/** Quantos itens faltam completar no canal (país/moeda e fornecedor). */
function issueCount(channel: PurchaseChannel): number {
  let total = 0;
  if (!channel.country || !channel.currency) total += 1;
  if (channel.active && channel.supplier_count === 0) total += 1;
  return total;
}

function siteLabel(url?: string | null): string {
  if (!url) return '';
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

/**
 * Painel do cadastro de Canais (os lugares onde a loja vende e compra).
 *
 * Regra do sistema: a grade é 100% tabela — cada informação em UMA coluna,
 * todas ordenáveis. Cartões, totais e lembretes ficam na página "Lembretes".
 */
export function ChannelsCatalogPanel({ embedded = false }: { embedded?: boolean }) {
  const { channels, loading, saving, error, load, saveChannel, deleteChannel, syncChannel } = usePurchaseChannels();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PurchaseChannel | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PurchaseChannel | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<'all' | ChannelKind>('all');

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!statusMsg) return;
    const timer = setTimeout(() => setStatusMsg(null), 5000);
    return () => clearTimeout(timer);
  }, [statusMsg]);

  const filtered = useMemo(
    () =>
      kindFilter === 'all'
        ? channels
        : channels.filter((c) => c.kind === kindFilter || c.kind === 'both'),
    [channels, kindFilter]
  );

  const handleSave = async (channel: PurchaseChannel) => {
    const res = await saveChannel(channel);
    if (res.ok) {
      setStatusMsg({ type: 'success', text: editing ? 'Canal atualizado!' : 'Canal criado!' });
      setEditing(null);
    }
    return res;
  };

  const handleSync = async (channel: PurchaseChannel) => {
    setSyncingId(channel.id);
    const res = await syncChannel(channel.id);
    setSyncingId(null);
    setStatusMsg(
      res.ok
        ? { type: 'success', text: `"${channel.name}" sincronizado — ${channel.supplier_count} fornecedor(es), ${channel.client_count || 0} cliente(s).` }
        : { type: 'error', text: res.error || 'Erro ao sincronizar canal.' }
    );
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await deleteChannel(deleteTarget.id);
    setDeleteTarget(null);
    setStatusMsg(res.ok ? { type: 'success', text: 'Canal removido.' } : { type: 'error', text: res.error || 'Erro ao remover.' });
  };

  const handleInlineUpdate = async (
    channel: PurchaseChannel,
    field: 'country' | 'currency' | 'kind',
    value: string
  ) => {
    const next: PurchaseChannel =
      field === 'kind'
        ? { ...channel, kind: value as ChannelKind }
        : field === 'country'
          ? { ...channel, country: value }
          : { ...channel, currency: value };
    const res = await saveChannel(next);
    const label = field === 'country' ? 'País' : field === 'currency' ? 'Moeda' : 'Tipo';
    setStatusMsg(
      res.ok
        ? { type: 'success', text: `${label} de "${channel.name}" atualizado.` }
        : { type: 'error', text: res.error || 'Erro ao salvar.' }
    );
  };

  const openEdit = (channel: PurchaseChannel) => {
    setEditing(channel);
    setFormOpen(true);
  };

  const columns: GridColumn<PurchaseChannel>[] = [
    {
      key: 'name',
      label: 'Canal',
      width: 200,
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${channelAccent(r)}`}>
            <i className={`${channelIcon(r)} text-sm`}></i>
          </span>
          <span className="font-medium text-foreground-900 whitespace-nowrap">{r.name}</span>
        </div>
      ),
    },
    {
      key: 'url',
      label: 'Site',
      width: 190,
      sortable: true,
      sortValue: (r) => r.url || '',
      render: (r) =>
        r.url ? (
          <a
            href={r.url}
            target="_blank"
            rel="nofollow noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-primary-600 hover:underline whitespace-nowrap"
            title={r.url}
          >
            <span className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0">
              <i className="ri-external-link-line text-xs"></i>
            </span>
            {siteLabel(r.url)}
          </a>
        ) : (
          <span className="text-foreground-300">—</span>
        ),
    },
    {
      key: 'active',
      label: 'Ativo',
      width: 85,
      sortable: true,
      sortValue: (r) => (r.active ? 1 : 0),
      render: (r) => (
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
            r.active ? 'bg-green-100 text-green-700' : 'bg-background-100 text-foreground-500'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${r.active ? 'bg-green-500' : 'bg-foreground-400'}`}></span>
          {r.active ? 'Ativo' : 'Inativo'}
        </span>
      ),
    },
    {
      key: 'kind',
      label: 'Tipo',
      width: 150,
      sortable: true,
      sortValue: (r) => channelKindLabel(r.kind),
      render: (r) => (
        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${kindBadge(r.kind)}`}>
          {channelKindLabel(r.kind)}
        </span>
      ),
    },
    {
      key: 'country',
      label: 'País',
      width: 130,
      sortable: true,
      sortValue: (r) => r.country,
      render: (r) => (
        <InlineEditableCell
          value={r.country}
          placeholder="Definir país"
          onSave={(v) => handleInlineUpdate(r, 'country', v)}
          className="text-foreground-600"
        />
      ),
    },
    {
      key: 'currency',
      label: 'Moeda',
      width: 110,
      sortable: true,
      sortValue: (r) => r.currency,
      render: (r) => (
        <InlineEditableCell
          value={r.currency}
          options={CURRENCY_OPTIONS}
          onSave={(v) => handleInlineUpdate(r, 'currency', v)}
          className="text-foreground-600"
        />
      ),
    },
    {
      key: 'supplier_count',
      label: 'Fornecedores',
      width: 120,
      align: 'right',
      sortable: true,
      sortValue: (r) => r.supplier_count,
      render: (r) => (
        <span className={`font-semibold whitespace-nowrap ${r.supplier_count > 0 ? 'text-primary-700' : 'text-foreground-400'}`}>
          {r.supplier_count}
        </span>
      ),
    },
    {
      key: 'client_count',
      label: 'Clientes',
      width: 100,
      align: 'right',
      sortable: true,
      sortValue: (r) => r.client_count || 0,
      render: (r) => (
        <span className={`font-semibold whitespace-nowrap ${(r.client_count || 0) > 0 ? 'text-secondary-700' : 'text-foreground-400'}`}>
          {r.client_count || 0}
        </span>
      ),
    },
    {
      key: 'situation',
      label: 'Situação',
      width: 140,
      sortable: true,
      sortValue: (r) => issueCount(r),
      render: (r) => {
        const issues = issueCount(r);
        if (issues === 0) {
          return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700 whitespace-nowrap">
              <i className="ri-checkbox-circle-line"></i>
              Em ordem
            </span>
          );
        }
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openEdit(r);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-accent-100 text-accent-800 hover:bg-accent-200 transition-colors cursor-pointer whitespace-nowrap"
            title="Abrir o cadastro do canal para completar"
          >
            <i className="ri-alert-line"></i>
            {issues === 1 ? '1 pendência' : `${issues} pendências`}
          </button>
        );
      },
    },
    {
      key: 'last_synced_at',
      label: 'Última sincronização',
      width: 165,
      sortable: true,
      sortValue: (r) => r.last_synced_at || '',
      render: (r) => <span className="text-foreground-500 whitespace-nowrap">{fmtDate(r.last_synced_at)}</span>,
    },
    {
      key: 'actions',
      label: 'Ações',
      width: 150,
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Link
            to="/admin/channels/sync"
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-secondary-100 text-secondary-700 cursor-pointer"
            title="Abrir as conexões deste canal"
          >
            <i className="ri-plug-line text-sm"></i>
          </Link>
          <button
            onClick={() => handleSync(r)}
            disabled={syncingId === r.id}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-accent-100 text-accent-600 cursor-pointer disabled:opacity-50"
            title="Sincronizar este canal"
          >
            <i className={`ri-refresh-line text-sm ${syncingId === r.id ? 'animate-spin' : ''}`}></i>
          </button>
          <button
            onClick={() => openEdit(r)}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"
            title="Editar"
          >
            <i className="ri-pencil-line text-sm"></i>
          </button>
          <button
            onClick={() => setDeleteTarget(r)}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-red-50 text-red-500 cursor-pointer"
            title="Excluir"
          >
            <i className="ri-delete-bin-line text-sm"></i>
          </button>
        </div>
      ),
    },
  ];

  const chipCls = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
      active ? 'bg-primary-500 text-background-50' : 'bg-background-100 text-foreground-600 hover:bg-background-200/70'
    }`;

  const grid = (
    <div className="space-y-4">
      {error && (
        <div className="px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
          <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
          {error}
          <button onClick={load} className="ml-auto px-3 py-1 bg-red-600 text-white text-xs rounded-md cursor-pointer whitespace-nowrap">Tentar Novamente</button>
        </div>
      )}
      <Grid
        columns={columns}
        rows={filtered}
        rowKey={(r) => r.id}
        density="compact"
        showViewToggle={false}
        loading={loading}
        searchable
        searchPlaceholder="Buscar canal, país ou moeda..."
        searchKeys={(r) => [r.name, r.country, r.currency, channelKindLabel(r.kind), r.url || '']}
        initialSort={{ key: 'name', direction: 'asc' }}
        emptyMessage="Nenhum canal cadastrado"
        emptyHint="Crie canais como Wix, Nuvemshop, Mercado Livre, Shopee, 1688 e Alibaba."
        filters={
          <>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-foreground-500 pr-1">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-filter-3-line"></i></span>
              Tipo
            </span>
            <button type="button" className={chipCls(kindFilter === 'all')} onClick={() => setKindFilter('all')}>
              Todos
            </button>
            {CHANNEL_KIND_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                className={chipCls(kindFilter === o.value)}
                onClick={() => setKindFilter(o.value)}
              >
                {o.label}
              </button>
            ))}
          </>
        }
      />
    </div>
  );

  return (
    <>
      <SectionShell
        hideHeader={embedded}
        title="Canais"
        subtitle="Os lugares onde a loja vende e onde a loja compra — cada canal tem tipo, país e moeda"
        view="grid"
        dashboard={null}
        grid={grid}
        actions={
          <button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
            Novo Canal
          </button>
        }
      />

      {statusMsg && (
        <div
          className={`fixed bottom-6 right-6 z-[70] px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 shadow-lg ${
            statusMsg.type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
          }`}
        >
          <span className="w-4 h-4 flex items-center justify-center">
            <i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i>
          </span>
          {statusMsg.text}
          <button onClick={() => setStatusMsg(null)} className="ml-2 w-5 h-5 flex items-center justify-center cursor-pointer">
            <i className="ri-close-line"></i>
          </button>
        </div>
      )}

      {formOpen && (
        <ChannelFormModal
          initial={editing}
          onSave={handleSave}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Excluir canal"
          message={`Remover o canal "${deleteTarget.name}"? As conexões e os cadastros ligados a ele continuam existindo, mas ficam sem canal.`}
          confirmLabel="Excluir"
          busy={saving}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </>
  );
}

export default function AdminChannels() {
  return (
    <AdminLayout>
      <ChannelsCatalogPanel />
    </AdminLayout>
  );
}