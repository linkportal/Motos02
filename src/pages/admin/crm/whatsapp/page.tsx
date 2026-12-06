import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import { useWhatsApp } from '@/hooks/useWhatsApp';
import { useWhatsAppEvents } from '@/hooks/useWhatsAppEvents';
import { useWhatsAppConversations } from '@/hooks/useWhatsAppConversations';
import ConversationList from '@/pages/admin/crm/whatsapp/components/ConversationList';
import ThreadPanel from '@/pages/admin/crm/whatsapp/components/ThreadPanel';
import AutomationPanel from '@/pages/admin/crm/whatsapp/components/AutomationPanel';

export default function WhatsAppWorkspace() {
  const config = useWhatsApp();
  const events = useWhatsAppEvents();
  const chat = useWhatsAppConversations();

  const [testNumber, setTestNumber] = useState('');
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const connected = config.enabled && config.provider !== 'none' && config.hasToken;

  useEffect(() => {
    if (chat.totalUnread > 0) document.title = `(${chat.totalUnread}) WhatsApp · CRM`;
    return () => {
      document.title = 'WhatsApp';
    };
  }, [chat.totalUnread]);

  const handleTest = async () => {
    if (!testNumber.trim()) {
      setTestError('Informe o número com DDD e país.');
      return;
    }
    setTesting(true);
    setTestError(null);
    setTestMsg(null);
    try {
      await config.testSend(testNumber.trim());
      setTestMsg('Mensagem de teste enviada. Confira o celular.');
    } catch (e) {
      setTestError(e instanceof Error ? e.message : 'Falha ao enviar o teste.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <AdminLayout>
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-heading text-2xl font-bold text-foreground-900">WhatsApp</h1>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap ${
                  connected
                    ? 'bg-green-50 text-green-700 border-green-200'
                    : 'bg-accent-50 text-accent-700 border-accent-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-current"></span>
                {connected ? 'Conectado' : 'Não conectado'}
              </span>
              {chat.totalUnread > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary-500 text-background-50 whitespace-nowrap">
                  {chat.totalUnread} não lida{chat.totalUnread > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <p className="text-sm text-foreground-500 mt-0.5">
              Conversa em duas vias com clientes e fornecedores, direto do CRM.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                chat.reload();
                config.refetch();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-background-200/70 rounded-lg text-foreground-600 hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-3.5 h-3.5 flex items-center justify-center">
                <i className={chat.loading ? 'ri-loader-4-line animate-spin' : 'ri-refresh-line'}></i>
              </span>
              Atualizar
            </button>
            <Link
              to="/admin/crm/inbox"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-background-200/70 rounded-lg text-foreground-600 hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-inbox-line"></i></span>
              Inbox
            </Link>
            <Link
              to="/admin/channels"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-settings-3-line"></i></span>
              Configurar conexão
            </Link>
          </div>
        </div>

        {/* Teste de envio real */}
        <div className="bg-background-50 border border-background-200/70 rounded-xl px-4 py-3 mb-4">
          <div className="flex flex-col md:flex-row md:items-center gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-green-100 text-green-700 flex items-center justify-center flex-shrink-0">
                <i className="ri-whatsapp-line text-sm"></i>
              </span>
              <p className="text-xs text-foreground-600">
                {connected
                  ? 'Envie uma mensagem de teste para confirmar que o número está funcionando.'
                  : 'Conecte um número em Canais (Z-API ou Evolution por QR Code) para começar.'}
              </p>
            </div>
            <div className="flex items-center gap-2 md:ml-auto w-full md:w-auto">
              <input
                type="text"
                value={testNumber}
                onChange={(e) => setTestNumber(e.target.value)}
                placeholder="+55 11 99999-9999"
                disabled={!connected}
                className="flex-1 md:w-52 px-3 py-2 text-sm bg-background-100 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={handleTest}
                disabled={!connected || testing}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-background-200/70 rounded-lg text-foreground-700 hover:bg-background-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className={`w-3.5 h-3.5 flex items-center justify-center ${testing ? 'animate-spin' : ''}`}>
                  <i className={testing ? 'ri-loader-4-line' : 'ri-send-plane-line'}></i>
                </span>
                Testar envio
              </button>
            </div>
          </div>
          {testMsg && <p className="text-[11px] text-green-700 mt-2">{testMsg}</p>}
          {testError && <p className="text-[11px] text-red-600 mt-2">{testError}</p>}
        </div>

        {chat.error && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-red-50 border border-red-200 flex items-center gap-2">
            <i className="ri-error-warning-line text-red-500 text-xs"></i>
            <p className="text-[11px] text-red-700 flex-1">{chat.error}</p>
            <button
              onClick={() => chat.setError(null)}
              className="text-red-500 hover:text-red-700 cursor-pointer"
            >
              <i className="ri-close-line text-xs"></i>
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
          <div className="lg:col-span-1 min-w-0">
            <ConversationList
              conversations={chat.conversations}
              activeId={chat.activeId}
              loading={chat.loading}
              onSelect={chat.openThread}
            />
          </div>
          <div className="lg:col-span-2 min-w-0">
            <ThreadPanel
              conversation={chat.active}
              messages={chat.messages}
              loading={chat.threadLoading}
              sending={chat.sending}
              error={chat.error}
              connected={connected}
              onSend={(text) => (chat.active ? chat.sendMessage(chat.active, text) : Promise.resolve(false))}
              onClearError={() => chat.setError(null)}
            />
          </div>
        </div>

        <AutomationPanel
          events={events.events}
          loading={events.loading}
          saving={events.saving}
          error={events.error}
          notice={events.notice}
          onUpdate={events.update}
          onSave={events.save}
          onDismissNotice={() => events.setNotice(null)}
        />
      </div>
    </AdminLayout>
  );
}