import { useState, useCallback } from 'react';
import { FallbackTransport } from '@/lib/db/transport/FallbackTransport';
import { extractErrorMessage } from '@/lib/db/utils';
import type { SyncFailureItem } from '@/components/feature/SyncFailuresPanel';

export interface SyncCounts {
  inserted: number;
  updated: number;
  pushed: number;
  failed: number;
  total: number;
}

export interface SyncHistoryRow {
  id: number;
  channel_key: string;
  scope: string;
  source: string;
  inserted: number;
  updated: number;
  pushed: number;
  failed: number;
  total: number;
  status: string;
  message: string | null;
  triggered_by: string | null;
  created_at: string;
  action?: string | null;
  affected_table?: string | null;
  pending?: number | null;
}

interface FnResponse {
  ok?: boolean;
  inserted?: number;
  updated?: number;
  pushed?: number;
  failed?: number;
  total?: number;
  invalid?: number;
  failures?: SyncFailureItem[];
  auto_sync?: boolean;
  history?: SyncHistoryRow[];
  error?: string;
}

const EMPTY: SyncCounts = { inserted: 0, updated: 0, pushed: 0, failed: 0, total: 0 };

async function invoke(body: Record<string, unknown>): Promise<FnResponse> {
  const transport = new FallbackTransport();
  try {
    const data = (await transport.invoke('wix-products', body)) as FnResponse;
    return data || {};
  } catch (e) {
    throw new Error(extractErrorMessage(e));
  }
}

function toCounts(d: FnResponse): SyncCounts {
  return {
    inserted: d.inserted ?? 0,
    updated: d.updated ?? 0,
    pushed: d.pushed ?? 0,
    failed: d.failed ?? 0,
    total: d.total ?? 0,
  };
}

/**
 * Sincronização Wix por produto: botão manual, liga/desliga de automático
 * e leitura do histórico de sincronizações.
 */
export function useWixProductSync() {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [savingToggle, setSavingToggle] = useState<number | null>(null);
  const [syncingAuto, setSyncingAuto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [history, setHistory] = useState<SyncHistoryRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [failures, setFailures] = useState<SyncFailureItem[]>([]);

  /** Sincroniza um único produto com o Wix (manual ou automático). */
  const syncProduct = useCallback(async (id: number, source: 'manual' | 'automatic' = 'manual'): Promise<boolean> => {
    if (source === 'manual') setBusyId(id);
    setError(null);
    setNotice(null);
    setFailures([]);
    try {
      const d = await invoke({ action: 'sync_product', product_id: id, source });
      if (d.error) {
        setError(d.error);
        return false;
      }
      const c = toCounts(d);
      setNotice(
        `Produto sincronizado: ${c.updated} atualizado(s) do Wix, ${c.pushed} enviado(s) ao Wix.`
      );
      return true;
    } catch (e) {
      setError(extractErrorMessage(e));
      return false;
    } finally {
      if (source === 'manual') setBusyId(null);
    }
  }, []);

  /** Liga/desliga a sincronização automática de um produto. */
  const setAutoSync = useCallback(async (id: number, enabled: boolean): Promise<boolean> => {
    setSavingToggle(id);
    setError(null);
    try {
      const d = await invoke({ action: 'set_auto_sync', product_id: id, enabled });
      if (d.error) {
        setError(d.error);
        return false;
      }
      return true;
    } catch (e) {
      setError(extractErrorMessage(e));
      return false;
    } finally {
      setSavingToggle(null);
    }
  }, []);

  /** Sincroniza todos os produtos marcados como automáticos. */
  const syncAutomatic = useCallback(async (): Promise<boolean> => {
    setSyncingAuto(true);
    setError(null);
    setNotice(null);
    setFailures([]);
    try {
      const d = await invoke({ action: 'sync_automatic' });
      if (d.error) {
        setError(d.error);
        return false;
      }
      const c = toCounts(d);
      setFailures(d.failures || []);
      if (c.total === 0) {
        setNotice('Nenhum produto com sincronização automática ativada.');
      } else {
        const invalid = Number(d.invalid || 0);
        setNotice(
          `Sincronizados ${c.total} produto(s): ${c.updated} atualizado(s) do Wix, ${c.pushed} enviado(s) ao Wix${
            c.failed > 0 ? `, ${c.failed} falha(s)` : ''
          }${invalid > 0 ? `, ${invalid} com cadastro incompleto` : ''}.`
        );
      }
      return true;
    } catch (e) {
      setError(extractErrorMessage(e));
      return false;
    } finally {
      setSyncingAuto(false);
    }
  }, []);

  /** Carrega o histórico de sincronizações. */
  const loadHistory = useCallback(async (limit = 100): Promise<boolean> => {
    setHistoryLoading(true);
    setError(null);
    try {
      const d = await invoke({ action: 'history', limit });
      if (d.error) {
        setError(d.error);
        return false;
      }
      setHistory(d.history || []);
      return true;
    } catch (e) {
      setError(extractErrorMessage(e));
      return false;
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  return {
    busyId,
    savingToggle,
    syncingAuto,
    error,
    notice,
    setNotice,
    setError,
    history,
    historyLoading,
    failures,
    clearFailures: () => setFailures([]),
    syncProduct,
    setAutoSync,
    syncAutomatic,
    loadHistory,
    emptyCounts: EMPTY,
  };
}