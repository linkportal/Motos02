import { useMemo, useState } from 'react';
import type { WhatsAppConversation } from '@/hooks/useWhatsAppConversations';

interface Props {
  conversations: WhatsAppConversation[];
  activeId: number | null;
  loading: boolean;
  onSelect: (id: number) => void;
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function timeLabel(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d`;
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export default function ConversationList({ conversations, activeId, loading, onSelect }: Props) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.lastMessage.toLowerCase().includes(q)
    );
  }, [conversations, query]);

  return (
    <div className="bg-background-50 border border-background-200/70 rounded-xl overflow-hidden flex flex-col h-[calc(100vh-13rem)] min-h-[420px]">
      <div className="p-3 border-b border-background-200/70 flex-shrink-0">
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center text-foreground-400">
            <i className="ri-search-line text-sm"></i>
          </span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar conversa..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-background-100 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-8 text-center text-foreground-400 flex flex-col items-center gap-2">
            <i className="ri-loader-4-line animate-spin text-xl"></i>
            <p className="text-sm">Carregando conversas...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-foreground-400 flex flex-col items-center gap-2">
            <span className="w-12 h-12 rounded-full bg-background-100 flex items-center justify-center">
              <i className="ri-whatsapp-line text-xl text-foreground-300"></i>
            </span>
            <p className="text-sm">Nenhuma conversa ainda.</p>
            <p className="text-[11px] max-w-[220px]">
              As mensagens recebidas no número conectado aparecem aqui automaticamente.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-background-100">
            {filtered.map((c) => {
              const active = c.contactId === activeId;
              return (
                <li key={c.contactId}>
                  <button
                    type="button"
                    onClick={() => onSelect(c.contactId)}
                    className={`w-full flex items-start gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      active ? 'bg-primary-100/60' : 'hover:bg-background-100'
                    }`}
                  >
                    <span className="w-9 h-9 rounded-full bg-green-100 text-green-700 flex items-center justify-center flex-shrink-0 text-[11px] font-bold">
                      {initials(c.name)}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground-900 truncate">{c.name}</span>
                        <span className="text-[10px] text-foreground-400 whitespace-nowrap flex-shrink-0">
                          {timeLabel(c.lastAt)}
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="text-[11px] text-foreground-500 truncate flex-1">
                          {c.direction === 'out' && <i className="ri-check-double-line mr-1 text-[10px]"></i>}
                          {c.lastMessage}
                        </span>
                        {c.unread > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-primary-500 text-background-50 text-[9px] font-bold flex-shrink-0">
                            {c.unread}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="px-3 py-1.5 border-t border-background-200/70 text-[10px] text-foreground-400 flex-shrink-0">
        {conversations.length} {conversations.length === 1 ? 'conversa' : 'conversas'}
      </div>
    </div>
  );
}