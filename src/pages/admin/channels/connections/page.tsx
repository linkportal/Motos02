import { useEffect, useMemo, useState } from 'react';
import AdminLayout from '@/components/feature/AdminLayout';
import ConfirmDialog from '@/components/base/ConfirmDialog';
import ConnectionCard, { type ConnectionUsage } from '@/pages/admin/channels/connections/components/ConnectionCard';
import ConnectionFormModal from '@/pages/admin/channels/connections/components/ConnectionFormModal';
import { usePurchaseChannels } from '@/hooks/usePurchaseChannels';
import { useChannelSites } from '@/hooks/useChannelSites';
import { isGenericGuide, stepsAreGeneric } from '@/config/connectionGuides';
import type { PurchaseChannelMeta } from '@/lib/purchaseChannels';

/**
 * CONEXÕES — o cadastro do TIPO de integração.
 *
 * Conexão é o tipo (Wix, Nuvemshop, Bling, Shopee...). Canal é a loja de
 * verdade, com nome, ID e chave. Uma conexão pode ter vários canais.
 *
 * Aqui ficam o CRUD das conexões e os textos longos que explicam cada uma e
 * ensinam como obter os dados de acesso. Esses mesmos textos aparecem dentro
 * do formulário do canal.
 */
export default function AdminConnections() {
  const { channels, loading, saving, error, load, saveChannel, deleteChannel } = usePurchaseChannels();
  const siteStore = useChannelSites();

  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<PurchaseChannelMeta | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PurchaseChannelMeta | null>(null);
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

  /** Quantos canais usam cada conexão e quando foi a última sincronização. */
  const usageByConnection = useMemo(() => {
    const map = new Map<string, ConnectionUsage>();
    for (const site of siteStore.sites) {
      const key = site.channelKey || '';
      if (!key) continue;
      const current = map.get(key) || { channels: 0, lastSync: null };
      const last = site.lastSyncedAt || null;
      const prev = current.lastSync;
      map.set(key, {
        channels: current.channels + 1,
        lastSync: last && (!prev || last > prev) ? last : prev,
      });
    }
    return map;
  }, [siteStore.sites]);

  /** Conexões que ainda não têm explicação e passo a passo próprios. */
  const genericConnections = useMemo(
    () => channels.filter((c) => isGenericGuide(c.id) && stepsAreGeneric(c.steps)),
    [channels]
  );

  const totalChannels = siteStore.sites.length;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return channels;
    return channels.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        (c.explain || '').toLowerCase().includes(term) ||
        c.country.toLowerCase().includes(term)
    );
  }, [channels, search]);

  const notify = (type: 'success' | 'error', text: string) => setStatusMsg({ type, text });

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await deleteChannel(deleteTarget.id);
    const name = deleteTarget.name;
    setDeleteTarget(null);
    if (res.ok) notify('success', `Conexão "${name}" removida.`);
    else notify('error', res.error || 'Não foi possível excluir a conexão.');
  };

  const modalOpen = creating || Boolean(editing);

  return (
    <AdminLayout>
      <div className="px-4 md:px-6 py-6 max-w-[1600px]">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3 mb-5">
          <div className="max-w-2xl">
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">Conexões</h1>
            <p className="text-sm text-foreground-500">
              Cada conexão é o tipo de integração — Wix, Nuvemshop, Bling, Shopee. É aqui que ficam a explicação e o
              passo a passo para obter o ID e a chave; esses textos aparecem no cadastro do canal.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-[11px] text-foreground-500">
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <span className="w-3.5 h-3.5 flex items-center justify-center text-secondary-600">
                  <i className="ri-plug-2-line"></i>
                </span>
                {channels.length} conexões
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <span className="w-3.5 h-3.5 flex items-center justify-center text-primary-600">
                  <i className="ri-store-2-line"></i>
                </span>
                {totalChannels} {totalChannels === 1 ? 'canal' : 'canais'} cadastrados
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <span className="w-3.5 h-3.5 flex items-center justify-center text-accent-600">
                  <i className="ri-checkbox-circle-line"></i>
                </span>
                {channels.filter((c) => c.integrated === true).length} com integração automática
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                load();
                siteStore.load();
              }}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className={`w-4 h-4 flex items-center justify-center ${loading ? 'animate-spin' : ''}`}>
                <i className={loading ? 'ri-loader-4-line' : 'ri-refresh-line'}></i>
              </span>
              Atualizar
            </button>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
              Nova conexão
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-4">
          <div className="relative w-full sm:max-w-xs">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center text-foreground-400">
              <i className="ri-search-line text-sm"></i>
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar conexão..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 box-border"
            />
          </div>
          <span className="text-[11px] text-foreground-400">
            {filtered.length} de {channels.length} conexões
          </span>
        </div>

        {(error || statusMsg) && (
          <div
            className={`mb-4 flex items-start gap-2 px-3 py-2.5 rounded-lg text-sm border ${
              error || statusMsg?.type === 'error'
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-green-50 text-green-700 border-green-200'
            }`}
          >
            <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
              <i className={error || statusMsg?.type === 'error' ? 'ri-error-warning-line' : 'ri-checkbox-circle-line'}></i>
            </span>
            <span className="flex-1 leading-relaxed">{error || statusMsg?.text}</span>
          </div>
        )}

        {genericConnections.length > 0 && !loading && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3">
            <div className="flex items-start gap-2">
              <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5 text-amber-600">
                <i className="ri-error-warning-line"></i>
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-semibold text-amber-800">
                  {genericConnections.length}{' '}
                  {genericConnections.length === 1 ? 'conexão ainda usa' : 'conexões ainda usam'} o passo a passo
                  genérico
                </p>
                <p className="text-[11px] text-amber-700 leading-relaxed mt-0.5">
                  Sem explicação própria, quem cria um canal não sabe onde pegar o ID e a chave. Clique no nome para
                  revisar agora.
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {genericConnections.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setEditing(c)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold bg-background-50 text-amber-800 border border-amber-300 hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {c.name}
                      <span className="w-3 h-3 flex items-center justify-center">
                        <i className="ri-arrow-right-line"></i>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <p className="text-sm text-foreground-500 py-12 text-center">Carregando conexões...</p>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-background-200/70 py-12 text-center">
            <span className="w-10 h-10 mx-auto flex items-center justify-center rounded-full bg-background-100 text-foreground-400 mb-2">
              <i className="ri-plug-2-line"></i>
            </span>
            <p className="text-sm font-semibold text-foreground-800 mb-1">Nenhuma conexão encontrada</p>
            <p className="text-xs text-foreground-500">
              Crie uma conexão para ela aparecer na escolha do cadastro de canais.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filtered.map((c) => (
              <ConnectionCard
                key={c.id}
                connection={c}
                usage={usageByConnection.get(c.id)}
                onEdit={() => setEditing(c)}
                onDelete={() => setDeleteTarget(c)}
              />
            ))}
          </div>
        )}

        <div className="mt-4 flex items-start gap-2 text-[11px] text-foreground-400">
          <span className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i className="ri-information-line"></i>
          </span>
          <span className="leading-relaxed">
            Excluir uma conexão não apaga os canais que já usam ela: o canal continua com o nome, o ID e a chave que
            tem. Só deixa de aparecer para novos canais.
          </span>
        </div>
      </div>

      {modalOpen && (
        <ConnectionFormModal
          key={editing ? editing.id : 'new'}
          connection={editing}
          saving={saving}
          onSave={saveChannel}
          onSaved={(message) => notify('success', message)}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Excluir conexão"
          message={`Remover a conexão "${deleteTarget.name}"? Os canais que já usam ela continuam funcionando, mas ela deixa de aparecer na lista de novas conexões.`}
          confirmLabel="Excluir"
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </AdminLayout>
  );
}