import { useState } from 'react';
import {
  whatsappTemplatesFor,
  buildTemplateMessage,
  buildWhatsAppLink,
  normalizePhoneForWhatsApp,
} from '@/utils/whatsapp';
import { useWhatsApp } from '@/hooks/useWhatsApp';
import type { CrmContact } from '@/types/crm';

interface WhatsAppComposerProps {
  contact: CrmContact;
  onClose: () => void;
  onLogInteraction: (type: string, content: string) => Promise<void>;
}

export default function WhatsAppComposer({ contact, onClose, onLogInteraction }: WhatsAppComposerProps) {
  const templates = whatsappTemplatesFor(contact.contact_type);
  const { provider, enabled, hasToken, send, loading: configLoading } = useWhatsApp();
  const [templateId, setTemplateId] = useState<string>('free');
  const [message, setMessage] = useState('');
  const [logIt, setLogIt] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const phone = normalizePhoneForWhatsApp(contact.phone);
  // Só envia pela integração quando há um provedor configurado e ativo.
  const connected = enabled && provider !== 'none' && hasToken;

  const selectTemplate = (id: string) => {
    setTemplateId(id);
    const tpl = templates.find((t) => t.id === id);
    setMessage(tpl ? buildTemplateMessage(tpl, contact.name) : '');
  };

  const handleSend = async () => {
    if (!phone) {
      setError('Este contato não possui telefone cadastrado.');
      return;
    }
    if (!message.trim()) {
      setError('Escreva uma mensagem antes de enviar.');
      return;
    }
    setSending(true);
    setError(null);
    setSuccess(null);
    try {
      if (connected) {
        // Envia pelo provedor integrado e o Backend registra a conversa no inbox do CRM.
        await send(contact.phone || '', message.trim(), contact.id);
        setSuccess('Mensagem enviada pelo WhatsApp integrado e registrada no inbox do CRM.');
      } else {
        // Sem provedor conectado: mantém o comportamento antigo (abre o WhatsApp Web).
        if (logIt) await onLogInteraction('whatsapp', message.trim());
        window.open(buildWhatsAppLink(contact.phone, message.trim()), '_blank', 'noopener');
        setSuccess('WhatsApp aberto e interação registrada!');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao enviar a mensagem.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose}></div>
      <div className="relative bg-background-50 rounded-xl w-full max-w-lg shadow-lg">
        <div className="sticky top-0 bg-background-50 border-b border-background-200/70 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-lg bg-green-500 flex items-center justify-center">
              <i className="ri-whatsapp-line text-white text-lg"></i>
            </span>
            <div>
              <h2 className="font-heading font-semibold text-foreground-900">WhatsApp</h2>
              <p className="text-xs text-foreground-500">{contact.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-background-100 cursor-pointer">
            <i className="ri-close-line text-foreground-500"></i>
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Modo de envio */}
          {!configLoading && (
            <div className={`flex items-start gap-2 px-3 py-2 rounded-lg text-[11px] leading-relaxed border ${
              connected ? 'bg-green-50 text-green-700 border-green-200' : 'bg-secondary-100/60 text-secondary-900 border-secondary-200'
            }`}>
              <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className={connected ? 'ri-whatsapp-line' : 'ri-external-link-line'}></i>
              </span>
              {connected
                ? 'Envio pelo WhatsApp integrado — a conversa é registrada automaticamente no inbox do CRM.'
                : 'Nenhum provedor conectado ainda. A mensagem abrirá no WhatsApp Web. Configure em Canais de Vendas para enviar direto pelo CRM.'}
            </div>
          )}

          {contact.phone ? (
            <p className="text-xs text-foreground-500 flex items-center gap-1.5">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-phone-line text-foreground-400"></i></span>
              {contact.phone}
            </p>
          ) : (
            <p className="text-xs text-red-600 flex items-center gap-1.5">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              Sem telefone cadastrado neste contato.
            </p>
          )}

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Modelo de mensagem</label>
            <select
              value={templateId}
              onChange={(e) => selectTemplate(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Mensagem</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              maxLength={500}
              placeholder="Digite a mensagem que será enviada..."
              className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400 resize-none"
            ></textarea>
            <p className="text-[10px] text-foreground-400 mt-1 text-right">{message.length}/500</p>
          </div>

          {!connected && (
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={logIt}
                onChange={(e) => setLogIt(e.target.checked)}
                className="w-4 h-4 rounded border-background-300 text-primary-500 focus:ring-primary-400 cursor-pointer"
              />
              <span className="text-xs text-foreground-600">Registrar como interação de WhatsApp no CRM</span>
            </label>
          )}

          {error && (
            <div className="px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {error}
            </div>
          )}
          {success && (
            <div className="px-4 py-3 rounded-lg text-sm font-medium bg-green-50 text-green-700 border border-green-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-checkbox-circle-line"></i></span>
              {success}
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-background-50 border-t border-background-200/70 px-6 py-4 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Fechar
          </button>
          <button
            onClick={handleSend}
            disabled={sending || !phone}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center">
              {sending ? <i className="ri-loader-4-line animate-spin"></i> : <i className="ri-whatsapp-line"></i>}
            </span>
            {sending ? 'Enviando...' : connected ? 'Enviar pelo CRM' : 'Abrir no WhatsApp'}
          </button>
        </div>
      </div>
    </div>
  );
}