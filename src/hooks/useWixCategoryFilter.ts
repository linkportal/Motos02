import { useState, useCallback } from 'react';
import { FallbackTransport } from '@/lib/db/transport/FallbackTransport';
import { extractErrorMessage } from '@/lib/db/utils';

interface FilterResponse {
  ok?: boolean;
  category_ids?: number[];
  error?: string;
}

async function invoke(body: Record<string, unknown>): Promise<FilterResponse> {
  const transport = new FallbackTransport();
  try {
    const data = (await transport.invoke('wix-products', body)) as FilterResponse;
    return data || {};
  } catch (e) {
    throw new Error(extractErrorMessage(e));
  }
}

/**
 * Filtro de categorias da sincronização Wix.
 * A lista define QUAIS categorias podem sincronizar com o Wix. Lista vazia
 * significa "sem restrição" (todas as categorias sincronizam).
 */
export function useWixCategoryFilter() {
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const d = await invoke({ action: 'get_category_filter' });
      if (d.error) {
        setError(d.error);
        return;
      }
      setCategoryIds(Array.isArray(d.category_ids) ? d.category_ids : []);
    } catch (e) {
      setError(extractErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const save = useCallback(async (ids: number[]): Promise<boolean> => {
    setSaving(true);
    setError(null);
    try {
      const d = await invoke({ action: 'set_category_filter', category_ids: ids });
      if (d.error) {
        setError(d.error);
        return false;
      }
      setCategoryIds(Array.isArray(d.category_ids) ? d.category_ids : ids);
      return true;
    } catch (e) {
      setError(extractErrorMessage(e));
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  return { categoryIds, loading, saving, error, load, save };
}