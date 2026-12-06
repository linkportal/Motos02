import { useCallback, useEffect, useMemo, useState } from 'react';
import { extractErrorMessage } from '@/lib/db/utils';
import { connectionGuide, hasRealIntegration } from '@/config/connectionGuides';
import { loadPurchaseChannelMetas, type PurchaseChannelMeta } from '@/lib/purchaseChannels';

/**
 * Catálogo de CONEXÕES (Wix, Nuvemshop, Bling, Shopee...).
 *
 * É a lista que o formulário do canal usa para escolher a conexão, e a mesma
 * que a página Conexões edita (explicação longa + passo a passo). Lê só o
 * catálogo salvo em `settings`, sem carregar fornecedores ou clientes.
 */
export function useConnections() {
  const [connections, setConnections] = useState<PurchaseChannelMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const metas = await loadPurchaseChannelMetas();
      setConnections(metas);
    } catch (e) {
      setError(extractErrorMessage(e));
      setConnections([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** Dados completos de uma conexão (sempre com os textos preenchidos). */
  const resolve = useCallback(
    (key?: string | null): PurchaseChannelMeta | null => {
      if (!key) return null;
      const found = connections.find((c) => c.id === key);
      if (found) return found;
      const guide = connectionGuide(key);
      return {
        id: key,
        name: key,
        kind: 'both',
        country: 'Brasil',
        currency: 'BRL',
        url: '',
        match: key,
        icon: 'ri-plug-2-line',
        accent: 'bg-background-100 text-foreground-600',
        active: true,
        notes: '',
        last_synced_at: null,
        supplier_count: 0,
        explain: guide.explain,
        steps: guide.steps,
        docs_url: guide.docsUrl,
        auth_flow: guide.authFlow,
        id_label: guide.idLabel,
        key_label: guide.keyLabel,
        url_hint: guide.urlHint,
        integrated: hasRealIntegration(key),
      };
    },
    [connections]
  );

  const options = useMemo(
    () =>
      connections
        .filter((c) => c.active !== false)
        .map((c) => ({ value: c.id, label: c.name })),
    [connections]
  );

  return { connections, options, loading, error, load, resolve };
}