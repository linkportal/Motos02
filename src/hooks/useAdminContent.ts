import { useCallback, useMemo, useState } from 'react';
import { FallbackTransport } from '@/lib/db/transport/FallbackTransport';
import { extractErrorMessage } from '@/lib/db/utils';

interface ContentResult {
  ok: boolean;
  id?: number;
  rows?: unknown[];
  error?: string;
}

async function callAdminContent(body: Record<string, unknown>): Promise<ContentResult> {
  const transport = new FallbackTransport();
  try {
    const data = (await transport.invoke('admin-content', body)) as ContentResult;
    if (!data || data.ok === false) {
      return { ok: false, error: (data as { error?: string })?.error || 'Erro na operação' };
    }
    return data;
  } catch (e) {
    return { ok: false, error: extractErrorMessage(e) };
  }
}

export function useAdminContent<T = Record<string, unknown>>(table: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const list = useCallback(
    async (filters?: Record<string, unknown>, orderColumn?: string, ascending?: boolean) => {
      setLoading(true);
      setError(null);
      const res = await callAdminContent({ table, action: 'list', filters, orderColumn, ascending });
      if (res.ok) setRows((res.rows as T[]) || []);
      else setError(res.error || 'Erro ao carregar');
      setLoading(false);
    },
    [table]
  );

  const save = useCallback(
    async (item: Record<string, unknown>): Promise<ContentResult> => {
      const res = await callAdminContent({ table, action: 'save', item });
      return res;
    },
    [table]
  );

  const toggle = useCallback(
    async (id: number, value: unknown): Promise<ContentResult> => {
      const res = await callAdminContent({ table, action: 'toggle', id, value });
      return res;
    },
    [table]
  );

  const remove = useCallback(
    async (id: number): Promise<ContentResult> => {
      const res = await callAdminContent({ table, action: 'delete', id });
      return res;
    },
    [table]
  );

  return useMemo(
    () => ({ rows, loading, error, list, save, toggle, remove, setRows }),
    [rows, loading, error, list, save, toggle, remove]
  );
}