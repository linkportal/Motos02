import { BRANDS, getBrandConfig, type BrandConfig, type BrandKey } from '@/config/brands';

/**
 * Informações de cada "Plataforma (Loja)" — nome, slogan e mídias.
 * Gravadas na tabela `settings` (chave `store_profiles`) como JSON, uma entrada
 * por loja (moto, bike, calcados, joias, eroticos).
 */
export interface StoreProfile {
  name: string;
  tagline: string;
  logoUrl: string;
  coverUrl: string;
  videoUrl: string;
}

export type StoreProfiles = Record<string, StoreProfile>;

export const STORE_PROFILES_KEY = 'store_profiles';

export function defaultStoreProfiles(): StoreProfiles {
  const out: StoreProfiles = {};
  for (const brand of BRANDS) {
    out[brand.key] = {
      name: brand.name,
      tagline: brand.tagline,
      logoUrl: '',
      coverUrl: '',
      videoUrl: '',
    };
  }
  return out;
}

export function parseStoreProfiles(raw: string | null | undefined): StoreProfiles {
  const base = defaultStoreProfiles();
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return base;
    const record = parsed as Record<string, unknown>;
    for (const brand of BRANDS) {
      const row = record[brand.key] as Record<string, unknown> | undefined;
      if (!row) continue;
      base[brand.key] = {
        name: String(row.name ?? base[brand.key].name) || base[brand.key].name,
        tagline: String(row.tagline ?? base[brand.key].tagline),
        logoUrl: String(row.logoUrl ?? ''),
        coverUrl: String(row.coverUrl ?? ''),
        videoUrl: String(row.videoUrl ?? ''),
      };
    }
    return base;
  } catch {
    return base;
  }
}

export function storeProfileOf(
  profiles: StoreProfiles | null | undefined,
  key: BrandKey,
  config?: BrandConfig
): StoreProfile {
  const fallbackConfig = config || getBrandConfig(key);
  const profile = profiles?.[key];
  if (!profile) {
    return {
      name: fallbackConfig.name,
      tagline: fallbackConfig.tagline,
      logoUrl: '',
      coverUrl: '',
      videoUrl: '',
    };
  }
  return {
    name: profile.name || fallbackConfig.name,
    tagline: profile.tagline || fallbackConfig.tagline,
    logoUrl: profile.logoUrl,
    coverUrl: profile.coverUrl,
    videoUrl: profile.videoUrl,
  };
}