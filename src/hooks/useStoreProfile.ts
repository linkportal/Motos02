import { useMemo } from 'react';
import { useBrand } from '@/hooks/useBrand';
import { useStoreProfiles } from '@/hooks/useStoreProfiles';
import { storeProfileOf, type StoreProfile } from '@/config/storeProfiles';

/**
 * Dados da Plataforma (Loja) ativa definidos em Admin → Configurações → Sistema.
 * É daqui que a vitrine puxa nome, slogan, logo, capa e vídeo — com fallback
 * para a configuração fixa da marca quando o admin ainda não preencheu nada.
 */
export function useStoreProfile() {
  const { brand, config } = useBrand();
  const { profiles, loading, error } = useStoreProfiles();

  const profile = useMemo<StoreProfile>(
    () => storeProfileOf(profiles, brand, config),
    [profiles, brand, config]
  );

  return { profile, brand, config, loading, error };
}