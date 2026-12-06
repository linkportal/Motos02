import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { BRANDS, DEFAULT_BRAND, getBrandConfig, isMotoBrand, type BrandConfig, type BrandKey } from '@/config/brands';

interface BrandContextValue {
  brand: BrandKey;
  config: BrandConfig;
  isMoto: boolean;
  isBike: boolean;
  isCalcados: boolean;
  isJoias: boolean;
  isEroticos: boolean;
  isImoveis: boolean;
  isEmpilhadeiras: boolean;
  setBrand: (brand: BrandKey) => void;
  toggle: () => void;
}

const STORAGE_KEY = 'active_brand';
const ALL_BRAND_KEYS: BrandKey[] = BRANDS.map((b) => b.key);

function readInitialBrand(): BrandKey {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as BrandKey | null;
    if (saved && ALL_BRAND_KEYS.includes(saved)) return saved;
  } catch {
    // storage indisponível (ex.: navegação anônima) — usa padrão
  }
  return DEFAULT_BRAND;
}

const BrandContext = createContext<BrandContextValue | null>(null);

export function BrandProvider({ children }: { children: ReactNode }) {
  const [brand, setBrandState] = useState<BrandKey>(readInitialBrand);

  const setBrand = (next: BrandKey) => {
    if (!ALL_BRAND_KEYS.includes(next)) return;
    setBrandState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignora falha de storage
    }
  };

  const toggle = () => {
    const idx = ALL_BRAND_KEYS.indexOf(brand);
    const next = ALL_BRAND_KEYS[(idx + 1) % ALL_BRAND_KEYS.length];
    setBrand(next);
  };

  const config = getBrandConfig(brand);
  const flags = {
    isMoto: brand === 'moto',
    isBike: brand === 'bike',
    isCalcados: brand === 'calcados',
    isJoias: brand === 'joias',
    isEroticos: brand === 'eroticos',
    isImoveis: brand === 'imoveis',
    isEmpilhadeiras: brand === 'empilhadeiras',
  };

  // Mantém o título do documento alinhado com a marca ativa
  useEffect(() => {
    try {
      document.title = config.titleTag;
    } catch {
      // sem acesso ao document (SSR/edge) — ignora
    }
  }, [config]);

  return (
    <BrandContext.Provider value={{ brand, config, ...flags, setBrand, toggle }}>
      {children}
    </BrandContext.Provider>
  );
}

export function useBrand(): BrandContextValue {
  const ctx = useContext(BrandContext);
  if (!ctx) {
    throw new Error('useBrand deve ser usado dentro de <BrandProvider>');
  }
  return ctx;
}