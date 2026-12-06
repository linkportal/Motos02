import { useMemo, useState } from 'react';
import AdminLayout from '@/components/feature/AdminLayout';
import { useOutreachQueue, type OutreachOC, type ContactPatch } from '@/hooks/useOutreachQueue';
import OutreachCard from './components/OutreachCard';
import ContactEditModal from './components/ContactEditModal';

type Tab = 'pending' | 'sent' | 'all';

export default function AdminOutreach() {
  const { items, loading, error, reload, markAsSent, markAsDraft, saveContact } = useOutreachQueue();
  const [tab, setTab] = useState<Tab>('pending');
  const [contactTarget, setContactTarget] = useState<OutreachOC | null>(null);

  const pending = useMemo(() => items.filter((o) => o.status === 'rascunho'), [items]);
  const sent = useMemo(() => items.filter((o) => o.status !== 'rascunho'), [items]);
  const semContato = pending.filter((o) => !o.supplier_email && !o.supplier_phone).length;
  const dropshipping = pending.filter((o) => o.source_order_id).length;

  const list = tab === 'pending' ? pending : tab === 'sent' ? sent : items;

  const handleSaveContact = async (supplierId: number, patch: ContactPatch) => {
    await saveContact(supplierId, patch);
  };

  const tabs: { value: Tab; label: string; count: number }[] = [
    { value: 'pending', label: 'Pendentes de envio', count: pending.length },
    { value: 'sent', label: 'Enviadas', count: sent.length },
    { value: 'all', label: 'Todas', count: items.length },
  ];

  return (
    <AdminLayout>
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-5xl">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
          <div>
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">Fila de Acionamento</h1>
            <p className="text-sm text-foreground-500">
              Ordens de compra (dropshipping e manuais) pendentes de envio ao fornecedor — acione em 1 clique.
            </p>
          </div>
          <button
            onClick={reload}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors whitespace-nowrap cursor-pointer self-start sm:self-auto"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-refresh-line"></i></span>
            Atualizar
          </button>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] uppercase tracking-wide text-foreground-400">Pendentes de envio</p>
              <span className="w-7 h-7 rounded-lg bg-accent-100 flex items-center justify-center text-accent-700">
                <i className="ri-send-plane-line text-sm"></i>
              </span>
            </div>
            <p className="font-heading font-bold text-2xl text-foreground-900">{pending.length}</p>
            <p className="text-[11px] text-foreground-500 mt-1">{dropshipping} de dropshipping</p>
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] uppercase tracking-wide text-foreground-400">Sem contato</p>
              <span className="w-7 h-7 rounded-lg bg-secondary-100 flex items-center justify-center text-secondary-700">
                <i className="ri-contacts-book-line text-sm"></i>
              </span>
            </div>
            <p className="font-heading font-bold text-2xl text-foreground-900">{semContato}</p>
            <p className="text-[11px] text-foreground-500 mt-1">fornecedores para completar</p>
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] uppercase tracking-wide text-foreground-400">Enviadas</p>
              <span className="w-7 h-7 rounded-lg bg-primary-100 flex items-center justify-center text-primary-700">
                <i className="ri-check-double-line text-sm"></i>
              </span>
            </div>
            <p className="font-heading font-bold text-2xl text-foreground-900">{sent.length}</p>
            <p className="text-[11px] text-foreground-500 mt-1">já acionadas ao fornecedor</p>
          </div>
        </div>

        {semContato > 0 && tab === 'pending' && (
          <div className="mb-4 px-4 py-3 rounded-lg text-sm bg-accent-50 border border-accent-200/70 text-accent-800 flex items-start gap-2">
            <span className="w-4 h-4 flex items-center justify-center mt-0.5 flex-shrink-0"><i className="ri-alert-line"></i></span>
            <span>
              <strong className="font-semibold">{semContato}</strong> OC(s) com fornecedor sem e-mail nem telefone.
              Sem contato não dá para acionar — use <strong>Completar contato</strong> no cartão para cadastrar agora.
            </span>
          </div>
        )}

        {/* Abas */}
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          {tabs.map((t) => (
            <button
              key={t.value}
              onClick={() => setTab(t.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === t.value ? 'bg-primary-500 text-background-50' : 'bg-background-100 text-foreground-600 hover:bg-background-200'
              }`}
            >
              {t.label} <span className="opacity-70">({t.count})</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="flex items-center gap-2 text-sm text-foreground-500">
              <span className="w-4 h-4 flex items-center justify-center animate-spin"><i className="ri-loader-4-line"></i></span>
              Carregando fila...
            </div>
          </div>
        ) : error ? (
          <div className="bg-background-50 border border-background-200/70 rounded-xl py-16 text-center">
            <span className="w-12 h-12 mx-auto rounded-full flex items-center justify-center bg-red-50 text-red-500 mb-3">
              <i className="ri-error-warning-line text-2xl"></i>
            </span>
            <p className="font-heading font-semibold text-foreground-900 mb-1">Não foi possível carregar a fila</p>
            <p className="text-sm text-foreground-500 mb-4">{error}</p>
            <button
              onClick={reload}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-refresh-line"></i></span>
              Tentar novamente
            </button>
          </div>
        ) : list.length === 0 ? (
          <div className="bg-background-50 border border-background-200/70 rounded-xl py-16 text-center">
            <span className="w-12 h-12 mx-auto rounded-full flex items-center justify-center bg-green-50 text-green-500 mb-3">
              <i className="ri-checkbox-circle-line text-2xl"></i>
            </span>
            <p className="font-heading font-semibold text-foreground-900 mb-1">
              {tab === 'pending' ? 'Nada pendente no momento' : 'Nenhuma OC aqui'}
            </p>
            <p className="text-sm text-foreground-500">
              {tab === 'pending'
                ? 'Quando uma venda de dropshipping for paga (ou você gerar uma OC), ela aparece aqui para acionar o fornecedor.'
                : 'Nenhuma ordem de compra encontrada neste filtro.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {list.map((oc) => (
              <OutreachCard
                key={oc.id}
                oc={oc}
                onSent={markAsSent}
                onReopen={markAsDraft}
                onEditContact={setContactTarget}
              />
            ))}
          </div>
        )}
      </div>

      {contactTarget && (
        <ContactEditModal oc={contactTarget} onSave={handleSaveContact} onClose={() => setContactTarget(null)} />
      )}
    </AdminLayout>
  );
}