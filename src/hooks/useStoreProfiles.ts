import { useCallback, useEffect, useState } from 'react';
import supabase from '@/lib/supabase';
import { extractErrorMessage } from '@/lib/db/utils';
import {
  STORE_PROFILES_KEY,
  defaultStoreProfiles,
  parseStoreProfiles,
  type StoreProfile,
  type StoreProfiles,
} from '@/config/storeProfiles';

export function useStoreProfiles() {
  const [profiles, setProfiles] = useState<StoreProfiles>(defaultStoreProfiles);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('settings')
        .select('value')
        .eq('key', STORE_PROFILES_KEY)
        .maybeSingle();
      if (err) throw err;
      setProfiles(parseStoreProfiles((data as { value?: string } | null)?.value));
    } catch (e) {
      setError(extractErrorMessage(e));
      setProfiles(defaultStoreProfiles());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const updateProfile = useCallback(
    async (key: string, updates: Partial<StoreProfile>) => {
      const next: StoreProfiles = {
        ...profiles,
        [key]: { ...(profiles[key] || defaultStoreProfiles()[key]), ...updates },
      };
      const { error: err } = await supabase
        .from('settings')
        .upsert(
          { key: STORE_PROFILES_KEY, value: JSON.stringify(next), updated_at: new Date().toISOString() },
          { onConflict: 'key' }
        );
      if (err) throw err;
      setProfiles(next);
    },
    [profiles]
  );

  return { profiles, loading, error, refetch: fetchProfiles, updateProfile };
}