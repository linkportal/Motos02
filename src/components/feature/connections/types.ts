import type { ChannelType } from '@/hooks/useChannelSites';

/** Item do catálogo de canais disponíveis para abrir uma conexão. */
export interface ConnectionCatalogItem {
  type: ChannelType;
  key: string;
  name: string;
  icon: string;
  accent: string;
  defaultUrl?: string;
}