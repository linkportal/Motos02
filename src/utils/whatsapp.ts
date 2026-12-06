// Helpers de WhatsApp: normaliza telefone e monta o link wa.me com mensagem pronta

export const COMPANY_NAME = 'E-Moto';

/**
 * Normaliza um telefone para o formato exigido pelo wa.me (somente dígitos,
 * com código do país). Se o número não tiver código de país, assume Brasil (+55).
 */
export function normalizePhoneForWhatsApp(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length <= 11) return `55${digits}`;
  return digits;
}

/** Monta o link wa.me que abre o WhatsApp com uma mensagem preenchida. */
export function buildWhatsAppLink(phone: string | null | undefined, message: string): string {
  const normalized = normalizePhoneForWhatsApp(phone);
  if (!normalized) return '';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export interface WhatsAppTemplate {
  id: string;
  label: string;
  forType?: 'cliente' | 'fornecedor' | 'all';
  build: (contactName: string, companyName: string) => string;
}

export const WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  {
    id: 'followup-order',
    label: 'Follow-up de Pedido',
    forType: 'cliente',
    build: (name, company) =>
      `Olá ${name}, tudo bem? Aqui é da ${company}. Passando para acompanhar seu pedido e garantir que está tudo certo. Se precisar de algo, é só chamar!`,
  },
  {
    id: 'promo',
    label: 'Oferta / Novidade',
    forType: 'cliente',
    build: (name, company) =>
      `Olá ${name}! Aqui é da ${company}. Acabamos de receber novidades e condições especiais que podem te interessar. Posso te enviar mais detalhes?`,
  },
  {
    id: 'payment',
    label: 'Pagamento',
    forType: 'cliente',
    build: (name, company) =>
      `Olá ${name}, aqui é da ${company}. Precisamos conversar sobre o pagamento do seu pedido. Pode me responder quando puder?`,
  },
  {
    id: 'supplier-order',
    label: 'Acompanhar Ordem de Compra',
    forType: 'fornecedor',
    build: (name, company) =>
      `Olá ${name}, aqui é da ${company}. Gostaria de verificar o andamento da nossa ordem de compra. Pode me dar um retorno?`,
  },
  {
    id: 'supplier-quote',
    label: 'Pedido de Cotação',
    forType: 'fornecedor',
    build: (name, company) =>
      `Olá ${name}, tudo bem? Aqui é da ${company}. Estamos buscando cotações para novos produtos. Poderia nos enviar os valores e prazos atuais?`,
  },
  {
    id: 'free',
    label: 'Mensagem Livre',
    build: () => '',
  },
];

export function whatsappTemplatesFor(type: string): WhatsAppTemplate[] {
  return WHATSAPP_TEMPLATES.filter((t) => !t.forType || t.forType === 'all' || t.forType === type);
}

export function buildTemplateMessage(template: WhatsAppTemplate, contactName: string): string {
  return template.build(contactName || 'Cliente', COMPANY_NAME);
}