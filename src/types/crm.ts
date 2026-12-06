export type ContactType = 'cliente' | 'fornecedor' | 'lead';

export interface CrmContact {
  id: number;
  contact_type: ContactType;
  name: string;
  phone: string | null;
  email: string | null;
  company: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  address: string | null;
  source: string | null;
  status: 'ativo' | 'inativo';
  notes: string | null;
  linked_supplier_id: number | null;
  /** Canal do contato (vazio = veio do site/CRM, sem canal). */
  channel_key?: string | null;
  currency?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrmStage {
  id: number;
  name: string;
  color: string;
  sort_order: number;
  created_at: string;
}

export interface CrmDeal {
  id: number;
  contact_id: number;
  title: string;
  stage_id: number;
  value: number;
  expected_close_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  contact?: CrmContact | null;
  stage?: CrmStage | null;
}

export interface CrmTask {
  id: number;
  contact_id: number | null;
  deal_id: number | null;
  title: string;
  due_date: string | null;
  status: 'pendente' | 'concluida';
  notes: string | null;
  created_at: string;
  updated_at: string;
  contact?: CrmContact | null;
}

export interface CrmInteraction {
  id: number;
  contact_id: number;
  deal_id: number | null;
  type: string;
  content: string;
  created_at: string;
}

export interface CrmOrderSummary {
  id: number;
  status: string;
  currency: string;
  subtotal_items: number | null;
  shipping_total: number | null;
  tax_total: number | null;
  discount_price: number | null;
  recipient: Record<string, string> | null;
  created_at: string;
}

export const CONTACT_TYPE_LABELS: Record<ContactType, string> = {
  cliente: 'Cliente',
  fornecedor: 'Fornecedor',
  lead: 'Lead',
};

export const CONTACT_TYPE_ICONS: Record<ContactType, string> = {
  cliente: 'ri-user-star-line',
  fornecedor: 'ri-building-line',
  lead: 'ri-focus-3-line',
};

export const CONTACT_SOURCE_LABELS: Record<string, string> = {
  order: 'Importado do Pedido',
  supplier: 'Fornecedor',
  manual: 'Cadastro Manual',
};

export const INTERACTION_TYPE_LABELS: Record<string, string> = {
  nota: 'Nota',
  ligacao: 'Ligação',
  whatsapp: 'WhatsApp',
  email: 'E-mail',
  reuniao: 'Reunião',
  outro: 'Outro',
};

export const INTERACTION_TYPE_ICONS: Record<string, string> = {
  nota: 'ri-sticky-note-line',
  ligacao: 'ri-phone-line',
  whatsapp: 'ri-whatsapp-line',
  email: 'ri-mail-line',
  reuniao: 'ri-group-line',
  outro: 'ri-chat-1-line',
};

export const STAGE_COLOR_CLASSES: Record<string, string> = {
  primary: 'bg-primary-500',
  accent: 'bg-accent-500',
  secondary: 'bg-secondary-500',
  green: 'bg-green-500',
  yellow: 'bg-yellow-500',
  red: 'bg-red-500',
};

export const STAGE_COLOR_OPTIONS = ['primary', 'accent', 'secondary', 'green', 'yellow', 'red'];

export function formatBRL(value: number): string {
  return (value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}