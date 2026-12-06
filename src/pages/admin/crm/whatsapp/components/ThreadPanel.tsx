import { useEffect, useRef, useState } from 'react';
import type { WhatsAppConversation, WhatsAppMessage } from '@/hooks/useWhatsAppConversations';
import { buildWhatsAppLink } from '@/utils/whatsapp';

interface Props {
  conversation: WhatsAppConversation | null;
  messages: WhatsAppMessage[];
  loading: boolean;
  sending: boolean;
  error: string | null;
  connected: boolean;
  onSend: (text: string) => Promise<boolean>;
  onClearError: () => void;
}

function bubbleTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ThreadPanel({
  conversation,
  messages,
  loading,
  sending,
  error,
  connected,
  onSend,
  onClearError,
}: Props) {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, conversation?.contactId]);

  useEffect(() => {
    setDraft('');
  }, [conversation?.contactId]);

  const submit = async () => {
    const text = draft.trim();
    if (!text || !conversation) return;
    const ok = await onSend(text);
    if (ok) setDraft('');
  };

  if (!conversation) {
    return (
      <div className="bg-background-50 border border-background-200/70 rounded-xl h-[calc(100vh-13rem)] min-h-[420px] flex flex-col items-center justify-center gap-3 text-foreground-400 p-8">
        <span className="w-16 h-16 rounded-full bg-background-100 flex items-center justify-center">
          <i className="ri-whatsapp-line text-2xl text-foreground-300"></i>
        </span>
        <p className="text-sm font-medium text-foreground-500">Selecione uma conversa</p>
        <p className="text-xs text-center max-w-xs">
          Escolha um contato na lista para ver o histórico e responder pelo número conectado.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-background-50 border border-background-200/70 rounded-xl flex flex-col h-[calc(100vh-13rem)] min-h-[420px] overflow-hidden">
      {/* Cabeçalho */}
      <div className="px-4 py-3 border-b border-background-200/70 flex items-center gap-3 flex-shrink-0">
        <span className="w-9 h-9 rounded-full bg-green-100 text-green-700 flex items-center justify-center flex-shrink-0">
          <i className="ri-whatsapp-line"></i>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground-900 truncate">{conversation.name}</p>
          <p className="text-[11px] text-foreground-400 truncate">
            {conversation.phone || 'Sem telefone'} · {conversation.contactType}
          </p>
        </div>
        {conversation.phone && (
          <a
            href={buildWhatsAppLink(conversation.phone, '')}
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir no WhatsApp Web"
            className="w-8 h-8 rounded-lg border border-background-200/70 flex items-center justify-center text-foreground-500 hover:bg-background-100 transition-colors cursor-pointer flex-shrink-0"
          >
            <i className="ri-external-link-line text-sm"></i>
          </a>
        )}
      </div>

      {/* Mensagens */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2 bg-background-100/40">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 text-foreground-400">
            <i className="ri-loader-4-line animate-spin text-xl"></i>
            <p className="text-xs">Carregando mensagens...</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 text-foreground-400">
            <i className="ri-chat-3-line text-2xl text-foreground-300"></i>
            <p className="text-xs">Nenhuma mensagem nesta conversa ainda.</p>
          </div>
        ) : (
          messages.map((m) => {
            const out = m.direction === 'out';
            return (
              <div key={m.id} className={`flex ${out ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[75%] rounded-xl px-3 py-2 ${
                    out
                      ? 'bg-primary-500 text-background-50 rounded-br-sm'
                      : 'bg-background-50 border border-background-200/70 text-foreground-900 rounded-bl-sm'
                  }`}
                >
                  <p className="text-[13px] whitespace-pre-wrap break-words">{m.content}</p>
                  <p className={`text-[9px] mt-1 ${out ? 'text-background-50/70' : 'text-foreground-400'}`}>
                    {bubbleTime(m.created_at)}
                    {out && <i className="ri-check-double-line ml-1"></i>}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Erro */}
      {error && (
        <div className="mx-4 mt-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 flex-shrink-0">
          <span className="w-4 h-4 flex items-center justify-center mt-0.5 flex-shrink-0">
            <i className="ri-error-warning-line text-red-500 text-xs"></i>
          </span>
          <p className="flex-1 text-[11px] text-red-700">{error}</p>
          <button onClick={onClearError} className="text-red-500 hover:text-red-700 cursor-pointer">
            <i className="ri-close-line text-xs"></i>
          </button>
        </div>
      )}

      {/* Composer */}
      <div className="p-3 border-t border-background-200/70 flex-shrink-0">
        {!connected && (
          <p className="text-[10px] text-accent-700 bg-accent-50 border border-accent-200 rounded-lg px-2 py-1.5 mb-2">
            Nenhum provedor conectado — configure em Canais para enviar pelo CRM.
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={2}
            maxLength={1000}
            placeholder="Escreva uma mensagem e pressione Enter..."
            className="flex-1 px-3 py-2 text-sm bg-background-100 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400 resize-none"
          />
          <button
            type="button"
            onClick={submit}
            disabled={sending || !draft.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-green-500 text-white text-sm font-semibold hover:bg-green-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center">
              {sending ? <i className="ri-loader-4-line animate-spin"></i> : <i className="ri-send-plane-2-line"></i>}
            </span>
            Enviar
          </button>
        </div>
      </div>
    </div>
  );
}