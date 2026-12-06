import { useState, useCallback } from 'react';
import { FallbackTransport } from '@/lib/db/transport/FallbackTransport';
import { extractErrorMessage } from '@/lib/db/utils';

export type WixSyncAction = 'contacts' | 'orders' | 'inbox' | 'products';

/** Ações do hook: além dos assuntos, dá para pedir só o recebimento ou só o envio. */
export type WixSyncMode = WixSyncAction | 'pull' | 'push';

export interface WixSyncResult {
  ok: boolean;
  inserted?: number;
  updated?: number;
  skipped?: number;
  pushed?: number;
  failed?: number;
  total?: number;
  error?: string;
}

interface AdminResponse {
  ok?: boolean;
  inserted?: number;
  updated?: number;
  created?: number;
  skipped?: number;
  pushed?: number;
  failed?: number;
  total?: number;
  error?: string;
}

async function callWix(fn: string, body: Record<string, unknown>): Promise<AdminResponse> {
  const transport = new FallbackTransport();
  try {
    const data = (await transport.invoke(fn, body)) as AdminResponse;
    return data || {};
  } catch (e) {
    return { ok: false, error: extractErrorMessage(e) };
  }
}

async function invokeWix(action: WixSyncMode, channelId?: number): Promise<WixSyncResult> {
  const fn =
    action === 'contacts' || action === 'orders' || action === 'inbox'
      ? 'wix-integration'
      : 'wix-products';
  // channel_id define QUAL loja Wix está sincronizando: a credencial e os
  // vínculos usados são os daquele canal, nunca os de outra loja.
  const d = await callWix(fn, { action, ...(channelId ? { channel_id: channelId } : {}) });
  if (d.error) {
    return { ok: false, error: d.error };
  }
  const created = d.created ?? 0;
  const updated = d.updated ?? 0;
  return {
    ok: true,
    inserted: d.inserted ?? 0,
    updated,
    skipped: d.skipped ?? 0,
    // O envio de produtos devolve "created"/"updated" em vez de "pushed".
    pushed: d.pushed ?? (action === 'push' ? created + updated : 0),
    failed: d.failed ?? 0,
    total: d.total ?? 0,
  };
}

/** Verifica se a chave do Wix está configurada no Backend. */
async function checkWixConfigured(): Promise<{ ok: boolean; configured: boolean; error?: string }> {
  const d = await callWix('wix-integration', { action: 'status' });
  if (d.error) return { ok: false, configured: false, error: d.error };
  return { ok: true, configured: !!d.configured };
}

/**
 * Hook de integração com o Wix.com (contatos, pedidos, inbox e produtos).
 * Recebe o id do CANAL para que cada loja Wix use a própria credencial.
 */
export function useWixIntegration(channelId?: number) {
  const [checking, setChecking] = useState(false);
  const [connected, setConnected] = useState(false);
  const [syncing, setSyncing] = useState<WixSyncMode | null>(null);
  const [results, setResults] = useState<Partial<Record<string, WixSyncResult>>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const checkConnection = useCallback(async () => {
    setChecking(true);
    setError(null);
    try {
      const res = await checkWixConfigured();
      if (!res.ok) {
        setConnected(false);
        setError(res.error || 'Não foi possível conectar ao Wix.');
      } else {
        setConnected(res.configured);
      }
    } catch (e) {
      setError(extractErrorMessage(e));
      setConnected(false);
    } finally {
      setChecking(false);
    }
  }, []);

  const sync = useCallback(async (action: WixSyncMode): Promise<WixSyncResult> => {
    setSyncing(action);
    setError(null);
    setNotice(null);
    try {
      const res = await invokeWix(action, channelId);
      setResults((prev) => ({ ...prev, [action]: res }));
      if (!res.ok) {
        setError(res.error || `Erro ao sincronizar ${action}.`);
      } else if (action === 'pull') {
        setNotice(
          `Recebidos do Wix: ${res.inserted ?? 0} novo(s), ${res.updated ?? 0} atualizado(s).`
        );
      } else if (action === 'push') {
        setNotice(
          `Enviados ao Wix: ${res.pushed ?? 0}${(res.failed ?? 0) > 0 ? `, ${res.failed} falha(s)` : ''}.`
        );
      } else if (action === 'products') {
        setNotice(
          `Produtos sincronizados: ${res.inserted ?? 0} novo(s), ${res.updated ?? 0} atualizado(s) do Wix, ${res.pushed ?? 0} enviado(s) para o Wix.`
        );
      } else {
        setNotice(
          `Sincronização de ${action} concluída: ${res.inserted ?? 0} importado(s), ${res.skipped ?? 0} já existente(s).`
        );
      }
      return res;
    } catch (e) {
      const message = extractErrorMessage(e);
      setError(message);
      return { ok: false, error: message };
    } finally {
      setSyncing(null);
    }
  }, [channelId]);

  return {
    checking,
    connected,
    syncing,
    results,
    error,
    notice,
    setNotice,
    checkConnection,
    sync,
  };
}