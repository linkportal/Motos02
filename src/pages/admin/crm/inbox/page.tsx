import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import { useCrmInbox, formatBRL, type InboxItem } from '@/hooks/useCrmInbox';

const FILTERS = [
  { key: 'todos', label: 'Todas' },
  { key: 'mensagem', label: 'Mensagens' },
  { key: 'tarefa', label: 'Tarefas' },
  { key: 'negocio', label: 'Negócios' },
  { key: 'contato', label: 'Contatos' },
];

const KIND_LABELS: Record<InboxItem['kind'], string> = {
  mensagem: 'Mensagem',
  tarefa: 'Tarefa',
  negocio: 'Negócio',
  contato: 'Contato',
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} d`;
  return new Date(dateStr).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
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

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function CrmInboxPage() {
  const { items, contacts, interactions, tasks, deals, loading, error, refetch } = useCrmInbox();
  const [filter, setFilter] = useState('todos');
  const [query, setQuery] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (filter !== 'todos' && it.kind !== filter) return false;
      if (!q) return true;
      return (
        it.contactName.toLowerCase().includes(q) ||
        it.title.toLowerCase().includes(q) ||
        it.preview.toLowerCase().includes(q)
      );
    });
  }, [items, filter, query]);

  const selected = selectedKey ? filtered.find((it) => it.key === selectedKey) || null : null;

  const countFor = (kind: string) => (kind === 'todos' ? items.length : items.filter((it) => it.kind === kind).length);

  return (
    <AdminLayout>
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-foreground-900">Inbox</h1>
          <p className="text-sm text-foreground-500 mt-0.5">Todas as interações, tarefas, negócios e contatos do CRM num só lugar.</p>
        </div>
        <Link
          to="/admin/crm"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="w-4 h-4 flex items-center justify-center"><i className="ri-user-add-line"></i></span>
          Ir para Contatos
        </Link>
      </div>

      {/* Filtros */}
      <div className="mb-4">
        <div className="inline-flex p-1 bg-background-100 border border-background-200/70 rounded-full flex-wrap gap-0.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`px-1 py-1 rounded-full px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === f.key ? 'bg-primary-500 text-background-50' : 'text-foreground-600 hover:bg-background-200/60'
              }`}
            >
              {f.label}
              <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                filter === f.key ? 'bg-background-50/20 text-background-50' : 'bg-background-200 text-foreground-500'
              }`}>
                {countFor(f.key)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Corpo: lista + painel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Lista */}
        <div className="lg:col-span-1 bg-background-50 border border-background-200/70 rounded-xl overflow-hidden flex flex-col">
          <div className="p-3 border-b border-background-200/70">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center text-foreground-400">
                <i className="ri-search-line text-sm"></i>
              </span>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar no inbox..."
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-background-100 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[calc(100vh-260px)]">
            {loading ? (
              <div className="p-8 text-center text-foreground-400 flex flex-col items-center gap-2">
                <i className="ri-loader-4-line animate-spin text-xl"></i>
                <p className="text-sm">Carregando inbox...</p>
              </div>
            ) : error ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-sm text-red-600">{error}</p>
                <button
                  onClick={refetch}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 cursor-pointer whitespace-nowrap"
                >
                  <span className="w-4 h-4 flex items-center justify-center"><i className="ri-refresh-line"></i></span>
                  Tentar novamente
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center text-foreground-400 flex flex-col items-center gap-2">
                <i className="ri-inbox-line text-2xl"></i>
                <p className="text-sm">Nada por aqui.</p>
              </div>
            ) : (
              <ul className="divide-y divide-background-100">
                {filtered.map((it) => (
                  <li key={it.key}>
                    <button
                      onClick={() => setSelectedKey(it.key)}
                      className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                        selectedKey === it.key ? 'bg-primary-100/60' : 'hover:bg-background-100'
                      }`}
                    >
                      <span className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${it.accent}`}>
                        <i className={`${it.icon} text-sm`}></i>
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-foreground-900 truncate">{it.contactName}</span>
                          <span className="text-[10px] text-foreground-400 whitespace-nowrap flex-shrink-0">{timeAgo(it.createdAt)}</span>
                        </span>
                        <span className="flex items-center gap-1.5 text-xs text-foreground-600 truncate">
                          <span className="font-medium">{it.title}</span>
                          {it.unread && (
                            <span className="w-2 h-2 rounded-full bg-primary-500 flex-shrink-0" title="Ação pendente"></span>
                          )}
                        </span>
                        <span className="block text-xs text-foreground-400 truncate mt-0.5">{it.preview}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Painel de leitura */}
        <div className="lg:col-span-2 bg-background-50 border border-background-200/70 rounded-xl overflow-hidden">
          {!selected ? (
            <div className="h-full min-h-[400px] flex flex-col items-center justify-center gap-3 text-foreground-400 p-8">
              <span className="w-16 h-16 rounded-full bg-background-100 flex items-center justify-center">
                <i className="ri-mail-open-line text-2xl text-foreground-300"></i>
              </span>
              <p className="text-sm font-medium text-foreground-500">Selecione um item do inbox</p>
              <p className="text-xs text-center max-w-xs">Escolha uma mensagem, tarefa, negócio ou contato na lista para ver os detalhes.</p>
            </div>
          ) : (
            <ReadingPane item={selected} />
          )}
        </div>
      </div>
      </div>
    </AdminLayout>
  );
}

function ReadingPane({ item }: { item: InboxItem }) {
  const kind = item.kind;
  return (
    <div className="flex flex-col">
      <div className="px-6 py-4 border-b border-background-200/70 flex items-center gap-3">
        <span className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 ${item.accent}`}>
          <i className={`${item.icon} text-lg`}></i>
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-heading font-semibold text-foreground-900 truncate">{item.contactName}</h2>
            <span className={`inline-flex px-1.5 py-0.5 rounded-full text-[9px] font-semibold whitespace-nowrap ${item.accent}`}>
              {KIND_LABELS[kind]}
            </span>
          </div>
          <p className="text-xs text-foreground-500">{formatDate(item.createdAt)} · {timeAgo(item.createdAt)}</p>
        </div>
        <Link
          to="/admin/crm"
          className="w-9 h-9 rounded-lg hover:bg-background-100 flex items-center justify-center transition-colors cursor-pointer"
          title="Abrir contato no CRM"
        >
          <i className="ri-external-link-line text-foreground-500"></i>
        </Link>
      </div>

      <div className="p-6 space-y-5">
        {kind === 'mensagem' && <MessageDetail item={item} />}
        {kind === 'tarefa' && <TaskDetail item={item} />}
        {kind === 'negocio' && <DealDetail item={item} />}
        {kind === 'contato' && <ContactDetail item={item} />}
      </div>
    </div>
  );
}

function MessageDetail({ item }: { item: InboxItem }) {
  const data = item.data as { type: string; content: string };
  return (
    <>
      <div>
        <h3 className="text-xs font-semibold text-foreground-900 mb-1">{item.title}</h3>
        <p className="text-sm text-foreground-700 whitespace-pre-wrap leading-relaxed">{data.content}</p>
      </div>
      <div className="pt-4 border-t border-background-100">
        <p className="text-xs text-foreground-400">Registrada no CRM · contato #{item.contactId}</p>
      </div>
    </>
  );
}

function TaskDetail({ item }: { item: InboxItem }) {
  const data = item.data as { due_date: string | null; status: string; notes: string | null };
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] text-foreground-400 mb-1">Status</p>
          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
            data.status === 'concluida' ? 'bg-green-100 text-green-700' : 'bg-accent-100 text-accent-700'
          }`}>
            {data.status === 'concluida' ? 'Concluída' : 'Pendente'}
          </span>
        </div>
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] text-foreground-400 mb-1">Vencimento</p>
          <p className="text-xs font-medium text-foreground-800">{formatDate(data.due_date)}</p>
        </div>
      </div>
      <div>
        <h3 className="text-xs font-semibold text-foreground-900 mb-1">Descrição</h3>
        <p className="text-sm text-foreground-700 whitespace-pre-wrap leading-relaxed">{data.notes || 'Sem descrição adicional.'}</p>
      </div>
      <div className="pt-4 border-t border-background-100">
        <p className="text-xs text-foreground-400">Tarefa #{item.contactId ? `do contato #${item.contactId}` : 'sem contato vinculado'}</p>
      </div>
    </>
  );
}

function DealDetail({ item }: { item: InboxItem }) {
  const data = item.data as { value: number; expected_close_date: string | null; notes: string | null; stage: { name: string } | null };
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] text-foreground-400 mb-1">Valor</p>
          <p className="text-lg font-bold text-foreground-900">{formatBRL(data.value)}</p>
        </div>
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] text-foreground-400 mb-1">Etapa</p>
          <p className="text-xs font-medium text-foreground-800">{data.stage?.name || 'Sem etapa'}</p>
        </div>
      </div>
      <div className="bg-background-100 rounded-lg p-3">
        <p className="text-[10px] text-foreground-400 mb-1">Previsão de fechamento</p>
        <p className="text-xs font-medium text-foreground-800">{formatDate(data.expected_close_date)}</p>
      </div>
      <div>
        <h3 className="text-xs font-semibold text-foreground-900 mb-1">Observações</h3>
        <p className="text-sm text-foreground-700 whitespace-pre-wrap leading-relaxed">{data.notes || 'Sem observações adicionais.'}</p>
      </div>
    </>
  );
}

function ContactDetail({ item }: { item: InboxItem }) {
  const data = item.data as {
    contact_type: string;
    email: string | null;
    phone: string | null;
    company: string | null;
    city: string | null;
    state: string | null;
    status: string;
    notes: string | null;
  };
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] text-foreground-400 mb-1">Tipo</p>
          <p className="text-xs font-medium text-foreground-800 capitalize">{data.contact_type}</p>
        </div>
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] text-foreground-400 mb-1">Status</p>
          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
            data.status === 'ativo' ? 'bg-green-100 text-green-700' : 'bg-foreground-100 text-foreground-500'
          }`}>
            {data.status === 'ativo' ? 'Ativo' : 'Inativo'}
          </span>
        </div>
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] text-foreground-400 mb-1">E-mail</p>
          <p className="text-xs font-medium text-foreground-800 break-all">{data.email || '—'}</p>
        </div>
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] text-foreground-400 mb-1">Telefone</p>
          <p className="text-xs font-medium text-foreground-800">{data.phone || '—'}</p>
        </div>
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] text-foreground-400 mb-1">Empresa</p>
          <p className="text-xs font-medium text-foreground-800">{data.company || '—'}</p>
        </div>
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] text-foreground-400 mb-1">Localização</p>
          <p className="text-xs font-medium text-foreground-800">{data.city || '—'}{data.state ? `, ${data.state}` : ''}</p>
        </div>
      </div>
      <div>
        <h3 className="text-xs font-semibold text-foreground-900 mb-1">Observações</h3>
        <p className="text-sm text-foreground-700 whitespace-pre-wrap leading-relaxed">{data.notes || 'Sem observações adicionais.'}</p>
      </div>
    </>
  );
}