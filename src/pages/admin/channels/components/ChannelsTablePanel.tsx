import { useEffect, useMemo, useState } from 'react';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import ConfirmDialog from '@/components/base/ConfirmDialog';
import CodeHistoryModal from '@/components/feature/connections/CodeHistoryModal';
import ChannelEditModal from '@/pages/admin/channels/components/ChannelEditModal';
import ChannelDetailModal from '@/pages/admin/channels/components/ChannelDetailModal';
import { useChannelSites, type ChannelSite, type ChannelType } from '@/hooks/useChannelSites';
import { importChannelTables, importSummary } from '@/hooks/useChannelImport';
import { platformDefault, useChannelMeta } from '@/hooks/useChannelMeta';
import { AFFECTED_TABLES, CORE_SYNC_TABLE_COUNT, channelMeta } from '@/config/salesChannels';
import { CURRENCY_OPTIONS } from '@/lib/purchaseChannels';
import { useConnections } from '@/hooks/useConnections';
import InlineEditableCell from '@/pages/admin/purchase-channels/components/InlineEditableCell';

/**
 * CANAIS — UMA linha por CANAL.
 *
 * Canal e site são a MESMA coisa: cada canal tem o seu nome, o seu ID e a sua
 * chave. Não existe coluna "site" separada nem um segundo nome — o Wix com duas
 * lojas aparece como dois canais ("Wix invistatop" e "Wix olxshop"), cada um
 * com a sua credencial, o seu histórico de código e as suas tabelas.
 */
const TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: 'sales', label: 'Vendas' },
  { value: 'purchase', label: 'Compras' },
];

const CURRENCY_CELL_OPTIONS = CURRENCY_OPTIONS.map((c) => ({ value: c.value, label: c.value }));

function fmtDate(value?: string | null): string {
  if (!value) return 'Nunca';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function siteLabel(url?: string | null): string {
  if (!url) return '';
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

function typeLabel(type?: string | null): string {
  return type === 'purchase' ? 'Compras' : 'Vendas';
}

function typeBadge(type?: string | null): string {
  return type === 'purchase'
    ? 'bg-secondary-100 text-secondary-800'
    : 'bg-primary-100 text-primary-700';
}

type ConnFilter = 'all' | 'with' | 'without';

export default function ChannelsTablePanel() {
  const siteStore = useChannelSites();
  const channelMetaStore = useChannelMeta();
  const connectionsStore = useConnections();

  const [typeFilter, setTypeFilter] = useState<'all' | ChannelType>('all');
  const [connFilter, setConnFilter] = useState<ConnFilter>('all');

  const [editId, setEditId] = useState<number | null>(null);
  const [newPlatform, setNewPlatform] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [codeId, setCodeId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChannelSite | null>(null);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    siteStore.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!statusMsg) return;
    const timer = setTimeout(() => setStatusMsg(null), 6000);
    return () => clearTimeout(timer);
  }, [statusMsg]);

  const channels = siteStore.sites;

  const filtered = useMemo(() => {
    let list = channels;
    if (typeFilter !== 'all') list = list.filter((c) => (c.channelType || 'sales') === typeFilter);
    if (connFilter === 'with') list = list.filter((c) => c.hasKey);
    if (connFilter === 'without') list = list.filter((c) => !c.hasKey);
    return list;
  }, [channels, typeFilter, connFilter]);

  const siblingCount = (channelKey: string) => channels.filter((c) => c.channelKey === channelKey).length;

  const notify = (type: 'success' | 'error', text: string) => setStatusMsg({ type, text });

  /** Salva dados que são do canal: nome, função, ID, ativo. */
  const patchChannel = async (
    channel: ChannelSite,
    patch: { name?: string; siteId?: string; channelType?: ChannelType; enabled?: boolean; channelKey?: string }
  ) => {
    const name = patch.name ?? channel.name;
    if (!name.trim()) {
      notify('error', 'O nome do canal não pode ficar vazio.');
      return;
    }
    const res = await siteStore.saveSite({
      id: channel.id,
      channelType: (patch.channelType ?? channel.channelType) as ChannelType,
      channelKey: patch.channelKey ?? channel.channelKey,
      channelName: name.trim(),
      name: name.trim(),
      siteUrl: channel.siteUrl,
      siteId: patch.siteId ?? channel.siteId,
      affectedTables: channel.affectedTables,
      codeSnippet: channel.codeSnippet,
      enabled: patch.enabled ?? channel.enabled,
      isPrimary: channel.isPrimary,
    });
    notify(res.ok ? 'success' : 'error', res.ok ? 'Canal atualizado.' : res.error || 'Erro ao salvar o canal.');
  };

  const patchMeta = async (channel: ChannelSite, patch: { country?: string; currency?: string }) => {
    const res = await channelMetaStore.save(channel.id, patch);
    notify(res.ok ? 'success' : 'error', res.ok ? 'Canal atualizado.' : res.error || 'Erro ao salvar o canal.');
  };

  const toggleTable = async (channel: ChannelSite, table: string, included: boolean) => {
    const next = included
      ? Array.from(new Set([...channel.affectedTables, table]))
      : channel.affectedTables.filter((t) => t !== table);
    const res = await siteStore.saveSite({
      id: channel.id,
      channelType: channel.channelType as ChannelType,
      channelKey: channel.channelKey,
      channelName: channel.name,
      name: channel.name,
      siteUrl: channel.siteUrl,
      siteId: channel.siteId,
      affectedTables: next,
      codeSnippet: channel.codeSnippet,
      enabled: channel.enabled,
      isPrimary: channel.isPrimary,
    });
    notify(
      res.ok ? 'success' : 'error',
      res.ok ? 'Tabelas do canal atualizadas.' : res.error || 'Erro ao atualizar as tabelas.'
    );
  };

  /**
   * Sincronizar o canal = RECEBER de novo as tabelas dele.
   * Usa a credencial DESTE canal, então "Wix invistatop" e "Wix olxshop"
   * buscam cada um na sua própria loja, sem cruzar dados.
   */
  const handleSync = async (channel: ChannelSite) => {
    setSyncingId(channel.id);
    try {
      const result = await importChannelTables(channel.id, channel.channelKey, [
        'products',
        'contacts',
        'orders',
        'inbox',
      ]);
      if (result.errors.length > 0) {
        notify('error', `"${channel.name}": ${result.errors.join(' · ')}`);
      } else {
        notify('success', `"${channel.name}" — ${importSummary(result)}`);
      }
      await siteStore.touch(channel.id);
    } finally {
      setSyncingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await siteStore.deleteSite(deleteTarget.id);
    setDeleteTarget(null);
    notify(res.ok ? 'success' : 'error', res.ok ? 'Canal removido.' : res.error || 'Não foi possível excluir o canal.');
  };

  const columns: GridColumn<ChannelSite>[] = [
    {
      key: 'name',
      label: 'Canal',
      width: 240,
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => {
        const info = channelMeta(r.channelKey);
        return (
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${info.accent}`}>
              <i className={`${info.icon} text-sm`}></i>
            </span>
            <InlineEditableCell
              value={r.name}
              placeholder="Nome do canal"
              onSave={(v) => patchChannel(r, { name: v })}
              className="font-medium text-foreground-900"
            />
          </div>
        );
      },
    },
    {
      key: 'channelKey',
      label: 'Conexão',
      width: 175,
      sortable: true,
      sortValue: (r) => connectionsStore.resolve(r.channelKey)?.name || r.channelKey,
      render: (r) => {
        const conn = connectionsStore.resolve(r.channelKey);
        const info = channelMeta(r.channelKey);
        return (
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 ${conn?.accent || info.accent}`}
              title={conn?.name || r.channelKey}
            >
              <i className={`${conn?.icon || info.icon} text-[13px]`}></i>
            </span>
            <InlineEditableCell
              value={r.channelKey}
              display={conn?.name || r.channelKey}
              options={connectionsStore.options}
              onSave={(v) => patchChannel(r, { channelKey: v })}
              className="text-[11px] text-foreground-600 truncate"
            />
          </div>
        );
      },
    },
    {
      key: 'channelType',
      label: 'Função',
      width: 120,
      sortable: true,
      sortValue: (r) => typeLabel(r.channelType),
      render: (r) => (
        <InlineEditableCell
          value={r.channelType === 'purchase' ? 'purchase' : 'sales'}
          options={TYPE_OPTIONS}
          onSave={(v) => patchChannel(r, { channelType: v as ChannelType })}
          className="font-semibold"
        />
      ),
    },
    {
      key: 'siteUrl',
      label: 'Endereço',
      width: 175,
      sortable: true,
      sortValue: (r) => r.siteUrl || '',
      render: (r) => {
        if (!r.siteUrl) return <span className="text-foreground-300">—</span>;
        const href = r.siteUrl.startsWith('http') ? r.siteUrl : `https://${r.siteUrl}`;
        return (
          <a
            href={href}
            target="_blank"
            rel="nofollow noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-primary-600 hover:underline whitespace-nowrap max-w-[165px]"
            title={r.siteUrl}
          >
            <span className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0">
              <i className="ri-external-link-line text-xs"></i>
            </span>
            <span className="truncate">{siteLabel(r.siteUrl)}</span>
          </a>
        );
      },
    },
    {
      key: 'siteId',
      label: 'ID do canal',
      width: 155,
      sortable: true,
      sortValue: (r) => r.siteId || '',
      render: (r) => (
        <InlineEditableCell
          value={r.siteId}
          placeholder="Informar ID"
          onSave={(v) => patchChannel(r, { siteId: v })}
          className="font-mono text-[11px] text-foreground-700"
        />
      ),
    },
    {
      key: 'apiKey',
      label: 'Chave',
      width: 110,
      sortable: true,
      sortValue: (r) => (r.hasKey ? 1 : 0),
      render: (r) =>
        r.hasKey ? (
          <span
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700 whitespace-nowrap"
            title="Chave própria deste canal (criptografada no Backend)"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
            ••••{r.apiKeyLast4}
          </span>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setEditId(r.id);
            }}
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700 hover:bg-amber-200 transition-colors whitespace-nowrap cursor-pointer"
            title="Cadastrar a chave deste canal"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            Sem chave
          </button>
        ),
    },
    {
      key: 'country',
      label: 'País',
      width: 110,
      sortable: true,
      sortValue: (r) => channelMetaStore.resolve(r.id, r.channelKey).country,
      render: (r) => (
        <InlineEditableCell
          value={channelMetaStore.resolve(r.id, r.channelKey).country}
          placeholder="País"
          onSave={(v) => patchMeta(r, { country: v })}
          className="text-foreground-600"
        />
      ),
    },
    {
      key: 'currency',
      label: 'Moeda',
      width: 90,
      sortable: true,
      sortValue: (r) => channelMetaStore.resolve(r.id, r.channelKey).currency,
      render: (r) => (
        <InlineEditableCell
          value={channelMetaStore.resolve(r.id, r.channelKey).currency}
          options={CURRENCY_CELL_OPTIONS}
          onSave={(v) => patchMeta(r, { currency: v })}
          className="font-semibold text-foreground-700 text-[11px]"
        />
      ),
    },
    {
      key: 'enabled',
      label: 'Ativo',
      width: 95,
      sortable: true,
      sortValue: (r) => (r.enabled ? 1 : 0),
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            patchChannel(r, { enabled: !r.enabled });
          }}
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            r.enabled ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-background-100 text-foreground-500 hover:bg-background-200'
          }`}
          title={r.enabled ? 'Desativar canal' : 'Ativar canal'}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${r.enabled ? 'bg-green-500' : 'bg-foreground-400'}`}></span>
          {r.enabled ? 'Ativo' : 'Inativo'}
        </button>
      ),
    },
    {
      key: 'tables',
      label: 'Tabelas',
      width: 120,
      sortable: true,
      sortValue: (r) => r.affectedTables.length,
      render: (r) => {
        const total = r.affectedTables.length;
        const complete = total >= CORE_SYNC_TABLE_COUNT;
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDetailId(r.id);
            }}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              complete
                ? 'bg-secondary-100 text-secondary-800 hover:bg-secondary-200'
                : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
            }`}
            title={r.affectedTables.map((t) => AFFECTED_TABLES.find((a) => a.key === t)?.label || t).join(', ') || 'Nenhuma tabela'}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${complete ? 'bg-secondary-500' : 'bg-amber-500'}`}></span>
            {total}/{CORE_SYNC_TABLE_COUNT}
          </button>
        );
      },
    },
    {
      key: 'lastSyncedAt',
      label: 'Última sincronização',
      width: 155,
      sortable: true,
      sortValue: (r) => r.lastSyncedAt || '',
      render: (r) => <span className="text-foreground-500 whitespace-nowrap text-[11px]">{fmtDate(r.lastSyncedAt)}</span>,
    },
    {
      key: 'actions',
      label: 'Ações',
      width: 175,
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setDetailId(r.id)}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-secondary-100 text-secondary-600 cursor-pointer"
            title="Abrir o canal e as tabelas dele"
          >
            <i className="ri-layout-grid-line text-sm"></i>
          </button>
          <button
            type="button"
            onClick={() => handleSync(r)}
            disabled={syncingId === r.id}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-accent-100 text-accent-600 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title="Sincronizar este canal"
          >
            <i className={`ri-refresh-line text-sm ${syncingId === r.id ? 'animate-spin' : ''}`}></i>
          </button>
          <button
            type="button"
            onClick={() => setEditId(r.id)}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-primary-100 text-primary-600 cursor-pointer"
            title="Editar este canal"
          >
            <i className="ri-edit-line text-sm"></i>
          </button>
          <button
            type="button"
            onClick={() => setCodeId(r.id)}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"
            title="Código sincronizado e histórico de versões deste canal"
          >
            <i className="ri-code-s-slash-line text-sm"></i>
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(r)}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-red-50 text-red-500 cursor-pointer"
            title="Excluir este canal"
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

  const busy = siteStore.loading || channelMetaStore.loading;
  const actives = channels.filter((c) => c.enabled).length;

  const editSite = channels.find((c) => c.id === editId) || null;
  const detailSite = channels.find((c) => c.id === detailId) || null;
  const codeSite = channels.find((c) => c.id === codeId) || null;

  const editMeta = editSite
    ? channelMetaStore.resolve(editSite.id, editSite.channelKey)
    : {
        country: platformDefault(newPlatform || 'wix').country,
        currency: platformDefault(newPlatform || 'wix').currency,
        notes: '',
      };

  const editModalOpen = Boolean(editSite) || Boolean(newPlatform);

  return (
    <>
      <div className="px-4 md:px-6 py-6 max-w-[1600px]">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3 mb-5">
          <div>
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">Canais</h1>
            <p className="text-sm text-foreground-500 max-w-2xl">
              Cada canal é a sua loja: endereço, ID, chave, país e moeda aparecem uma única vez. Abra o canal para ver
              as tabelas relacionadas, cada uma com os seus botões Receber / Enviar e os seus contadores.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                siteStore.load();
                channelMetaStore.load();
              }}
              disabled={busy}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className={`w-4 h-4 flex items-center justify-center ${busy ? 'animate-spin' : ''}`}>
                <i className={busy ? 'ri-loader-4-line' : 'ri-refresh-line'}></i>
              </span>
              Atualizar
            </button>
            <button
              type="button"
              onClick={() =>
                setNewPlatform(connectionsStore.connections.find((c) => c.active !== false)?.id || 'wix')
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
              Novo canal
            </button>
          </div>
        </div>

        {(siteStore.error || channelMetaStore.error) && (
          <div className="mb-4 flex items-start gap-2 px-3 py-2.5 rounded-lg text-sm bg-red-50 text-red-700 border border-red-200">
            <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
              <i className="ri-error-warning-line"></i>
            </span>
            <span className="flex-1 leading-relaxed">{siteStore.error || channelMetaStore.error}</span>
            <button
              type="button"
              onClick={() => {
                siteStore.load();
                channelMetaStore.load();
              }}
              className="text-red-600 hover:text-red-800 font-semibold cursor-pointer flex-shrink-0 whitespace-nowrap"
            >
              Tentar novamente
            </button>
          </div>
        )}

        <Grid
          columns={columns}
          rows={filtered}
          rowKey={(r) => String(r.id)}
          density="compact"
          showViewToggle={false}
          loading={busy}
          searchable
          searchPlaceholder="Buscar canal, ID ou endereço..."
          searchKeys={(r) => [
            r.name,
            r.siteId,
            r.siteUrl,
            channelMeta(r.channelKey).name,
            channelMetaStore.resolve(r.id, r.channelKey).country,
            channelMetaStore.resolve(r.id, r.channelKey).currency,
            typeLabel(r.channelType),
          ]}
          initialSort={{ key: 'name', direction: 'asc' }}
          emptyMessage="Nenhum canal encontrado"
          emptyHint="Crie um canal: cada canal é uma loja com o seu próprio ID e a sua chave."
          filters={
            <>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-foreground-500 pr-1">
                <span className="w-4 h-4 flex items-center justify-center"><i className="ri-filter-3-line"></i></span>
                Função
              </span>
              <button type="button" className={chipCls(typeFilter === 'all')} onClick={() => setTypeFilter('all')}>
                Todas
              </button>
              <button type="button" className={chipCls(typeFilter === 'sales')} onClick={() => setTypeFilter('sales')}>
                Vendas
              </button>
              <button
                type="button"
                className={chipCls(typeFilter === 'purchase')}
                onClick={() => setTypeFilter('purchase')}
              >
                Compras
              </button>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-foreground-500 pl-2 pr-1">
                <span className="w-4 h-4 flex items-center justify-center"><i className="ri-key-2-line"></i></span>
                Chave
              </span>
              <button type="button" className={chipCls(connFilter === 'all')} onClick={() => setConnFilter('all')}>
                Todas
              </button>
              <button type="button" className={chipCls(connFilter === 'with')} onClick={() => setConnFilter('with')}>
                Com chave
              </button>
              <button
                type="button"
                className={chipCls(connFilter === 'without')}
                onClick={() => setConnFilter('without')}
              >
                Sem chave
              </button>
            </>
          }
          footer={
            <span>
              {channels.length} {channels.length === 1 ? 'canal' : 'canais'} · {actives} ativo{actives === 1 ? '' : 's'}
            </span>
          }
        />

        <div className="mt-3 flex items-center gap-2 text-[11px] text-foreground-400">
          <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-information-line"></i></span>
          <span>
            Abra o canal (ícone de grade) para ver as tabelas relacionadas e sincronizar cada uma: Receber e Enviar com
            os contadores ao lado.
          </span>
        </div>
      </div>

      {editModalOpen && (
        <ChannelEditModal
          key={editSite ? `edit-${editSite.id}` : `new-${newPlatform}`}
          site={editSite}
          platformKey={newPlatform || undefined}
          meta={editMeta}
          onSaveSite={siteStore.saveSite}
          onSaveMeta={channelMetaStore.save}
          onTestSite={siteStore.testSite}
          onSaved={(message) => notify('success', message)}
          onClose={() => {
            setEditId(null);
            setNewPlatform(null);
          }}
        />
      )}

      {detailSite && (
        <ChannelDetailModal
          site={detailSite}
          country={channelMetaStore.resolve(detailSite.id, detailSite.channelKey).country}
          currency={channelMetaStore.resolve(detailSite.id, detailSite.channelKey).currency}
          notes={channelMetaStore.resolve(detailSite.id, detailSite.channelKey).notes}
          siblingCount={siblingCount(detailSite.channelKey)}
          onToggleTable={(table, included) => toggleTable(detailSite, table, included)}
          onSync={() => handleSync(detailSite)}
          onEdit={() => {
            const id = detailSite.id;
            setDetailId(null);
            setEditId(id);
          }}
          onClose={() => setDetailId(null)}
        />
      )}

      {codeSite && (
        <CodeHistoryModal
          site={codeSite}
          onSaveCode={siteStore.saveCode}
          onListVersions={siteStore.listVersions}
          onRestoreVersion={siteStore.restoreVersion}
          onClose={() => setCodeId(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Excluir canal"
          message={`Remover o canal "${deleteTarget.name}"? A chave de API e o histórico de código dele também serão apagados. Os outros canais não são afetados.`}
          confirmLabel="Excluir"
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      {statusMsg && (
        <div
          className={`fixed bottom-6 right-6 z-[80] px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 max-w-md shadow-lg ${
            statusMsg.type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
          }`}
        >
          <span className="w-4 h-4 flex items-center justify-center flex-shrink-0">
            <i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i>
          </span>
          <span className="leading-snug">{statusMsg.text}</span>
          <button
            onClick={() => setStatusMsg(null)}
            className="ml-1 w-5 h-5 flex items-center justify-center cursor-pointer flex-shrink-0"
            aria-label="Fechar aviso"
          >
            <i className="ri-close-line"></i>
          </button>
        </div>
      )}
    </>
  );
}