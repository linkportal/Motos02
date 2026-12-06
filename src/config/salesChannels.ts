export interface SalesChannelMeta {
  key: string;
  name: string;
  icon: string;
  /** Rota do módulo / framework correspondente de cada canal. */
  moduleTo: string;
  /** Cores para o selo do canal. */
  accent: string;
  /** Canal ainda sem integração disponível (aparece como "Em breve"). */
  comingSoon?: boolean;
}

/**
 * Canais de venda conhecidos pelo sistema. O `moduleTo` é o módulo/framework
 * que realmente executa as ações (receber / enviar / excluir) daquele canal.
 */
export const SALES_CHANNEL_META: SalesChannelMeta[] = [
  {
    key: 'wix',
    name: 'Wix.com',
    icon: 'ri-windows-line',
    moduleTo: '/admin/channels',
    accent: 'bg-secondary-100 text-secondary-700',
  },
  {
    key: 'nuvemshop',
    name: 'Nuvemshop',
    icon: 'ri-shopping-bag-3-line',
    moduleTo: '/admin/channels',
    accent: 'bg-primary-100 text-primary-700',
  },
  {
    key: 'bling',
    name: 'Bling (ERP)',
    icon: 'ri-database-2-line',
    moduleTo: '/admin/channels',
    accent: 'bg-accent-100 text-accent-700',
  },
  {
    key: 'shopee',
    name: 'Shopee',
    icon: 'ri-shopping-bag-line',
    moduleTo: '/admin/channels',
    accent: 'bg-accent-100 text-accent-700',
  },
  {
    key: 'mercadolivre',
    name: 'Mercado Livre',
    icon: 'ri-store-2-line',
    moduleTo: '/admin/channels',
    accent: 'bg-secondary-100 text-secondary-700',
  },
  {
    key: 'whatsapp',
    name: 'WhatsApp',
    icon: 'ri-whatsapp-line',
    moduleTo: '/admin/crm/inbox',
    accent: 'bg-accent-100 text-accent-700',
  },
  {
    key: 'google-youtube',
    name: 'Google e Youtube',
    icon: 'ri-youtube-line',
    moduleTo: '/admin/channels',
    accent: 'bg-background-100 text-foreground-500',
    comingSoon: true,
  },
  {
    key: 'ebay',
    name: 'eBay',
    icon: 'ri-auction-line',
    moduleTo: '/admin/channels',
    accent: 'bg-background-100 text-foreground-500',
    comingSoon: true,
  },
  {
    key: 'amazon',
    name: 'Amazon',
    icon: 'ri-amazon-line',
    moduleTo: '/admin/channels',
    accent: 'bg-background-100 text-foreground-500',
    comingSoon: true,
  },
  {
    key: 'google-catalog',
    name: 'Google Catálogo',
    icon: 'ri-google-fill',
    moduleTo: '/admin/channels',
    accent: 'bg-background-100 text-foreground-500',
    comingSoon: true,
  },
  {
    key: 'meta-catalog',
    name: 'Meta Catálogo',
    icon: 'ri-facebook-circle-line',
    moduleTo: '/admin/channels',
    accent: 'bg-background-100 text-foreground-500',
    comingSoon: true,
  },
  {
    key: 'pinterest-catalog',
    name: 'Pinterest Catálogo',
    icon: 'ri-pinterest-line',
    moduleTo: '/admin/channels',
    accent: 'bg-background-100 text-foreground-500',
    comingSoon: true,
  },
  {
    key: 'paypal',
    name: 'Paypal',
    icon: 'ri-paypal-line',
    moduleTo: '/admin/channels',
    accent: 'bg-background-100 text-foreground-500',
    comingSoon: true,
  },
];

const FALLBACK: Omit<SalesChannelMeta, 'key'> = {
  name: 'Canal',
  icon: 'ri-plug-line',
  moduleTo: '/admin/channels',
  accent: 'bg-background-100 text-foreground-600',
};

export function channelMeta(key: string): SalesChannelMeta {
  const found = SALES_CHANNEL_META.find((c) => c.key === key);
  return found ? { ...found } : { key, ...FALLBACK, name: key || FALLBACK.name };
}

export interface AffectedTable {
  key: string;
  label: string;
  icon: string;
}

/** Tabelas que uma sincronização pode afetar. */
export const AFFECTED_TABLES: AffectedTable[] = [
  { key: 'products', label: 'Produtos', icon: 'ri-archive-2-line' },
  { key: 'categories', label: 'Categorias', icon: 'ri-price-tag-3-line' },
  { key: 'inbox', label: 'Inbox', icon: 'ri-chat-3-line' },
  { key: 'contacts', label: 'Cadastro', icon: 'ri-user-star-line' },
  { key: 'orders', label: 'Pedidos', icon: 'ri-shopping-bag-line' },
];

/**
 * As 5 tabelas principais: o que a loja transmite para os canais
 * (Produtos, Categorias, Inbox, Cadastro e Pedidos) — e o que recebe deles.
 */
export const CORE_SYNC_TABLES = ['products', 'categories', 'inbox', 'contacts', 'orders'] as const;

/** Quantidade de tabelas do pacote principal de sincronização. */
export const CORE_SYNC_TABLE_COUNT = CORE_SYNC_TABLES.length;

export function affectedTableLabel(key?: string | null): string {
  if (!key) return '—';
  return AFFECTED_TABLES.find((t) => t.key === key)?.label || key;
}

export function affectedTableMeta(key?: string | null): AffectedTable {
  if (!key) return { key: '', label: '—', icon: 'ri-table-line' };
  return AFFECTED_TABLES.find((t) => t.key === key) || { key, label: key, icon: 'ri-table-line' };
}

export interface SyncActionMeta {
  key: string;
  label: string;
  icon: string;
  accent: string;
}

/** Ações de sincronização: receber (importar), enviar (exportar) e excluir. */
export const SYNC_ACTIONS: SyncActionMeta[] = [
  { key: 'receive', label: 'Receber', icon: 'ri-download-cloud-2-line', accent: 'bg-primary-100 text-primary-700' },
  { key: 'send', label: 'Enviar', icon: 'ri-upload-cloud-2-line', accent: 'bg-accent-100 text-accent-700' },
  { key: 'delete', label: 'Excluir', icon: 'ri-delete-bin-6-line', accent: 'bg-red-100 text-red-700' },
  { key: 'sync', label: 'Sincronizar', icon: 'ri-loop-right-line', accent: 'bg-secondary-100 text-secondary-700' },
];

export function syncActionMeta(key?: string | null): SyncActionMeta {
  if (!key) return { key: '', label: '—', icon: 'ri-loop-right-line', accent: 'bg-background-100 text-foreground-600' };
  return (
    SYNC_ACTIONS.find((a) => a.key === key) || {
      key,
      label: key,
      icon: 'ri-loop-right-line',
      accent: 'bg-background-100 text-foreground-600',
    }
  );
}

/** Ações possíveis em uma linha da grade "Sincronização por Assunto". */
export type SubjectActionKey = 'receive' | 'send' | 'delete' | 'sync' | 'configure' | 'open';

export interface ChannelSubject {
  /** Chave da tabela afetada (ver AFFECTED_TABLES). */
  table: string;
  /** Quais ações aparecem nesta linha. */
  actions: SubjectActionKey[];
  note?: string;
}

/**
 * Sincronização POR ASSUNTO dentro de cada canal: cada linha cruza um canal com
 * uma tabela afetada (Produtos, Categorias, Inbox, Contatos, Pedidos) e mostra as
 * ações disponíveis (Receber / Enviar / Excluir / Sincronizar / Configurar).
 */
export const CHANNEL_SUBJECTS: Record<string, ChannelSubject[]> = {
  wix: [
    { table: 'products', actions: ['sync'], note: 'Sincroniza nos dois sentidos: importa o que mudou no Wix e envia o que mudou por aqui.' },
    { table: 'categories', actions: ['configure'], note: 'Escolha quais categorias podem sincronizar com o Wix.' },
    { table: 'inbox', actions: ['receive'], note: 'Importa as conversas do Inbox do Wix para o CRM.' },
    { table: 'contacts', actions: ['receive'], note: 'Importa os contatos do Wix para o CRM.' },
    { table: 'orders', actions: ['receive'], note: 'Importa os pedidos do Wix para o módulo de Pedidos.' },
  ],
  nuvemshop: [
    { table: 'products', actions: ['receive', 'send', 'delete'], note: 'Importa, envia e exclui o catálogo de produtos.' },
  ],
  shopee: [
    { table: 'products', actions: ['receive'], note: 'Somente leitura — o envio é feito pelo painel da Shopee.' },
  ],
  mercadolivre: [
    { table: 'products', actions: ['receive', 'send', 'delete'], note: 'Importa, envia e exclui os anúncios.' },
  ],
  whatsapp: [
    { table: 'inbox', actions: ['open'], note: 'Abre o inbox do CRM para conversar pelo WhatsApp.' },
    { table: 'contacts', actions: ['open'], note: 'Abre os contatos do CRM.' },
  ],
};

export function channelSubjects(key: string): ChannelSubject[] {
  return CHANNEL_SUBJECTS[key] || [];
}