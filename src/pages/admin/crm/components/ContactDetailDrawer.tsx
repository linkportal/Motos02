import { useState } from 'react';
import {
  CONTACT_TYPE_LABELS,
  CONTACT_SOURCE_LABELS,
  INTERACTION_TYPE_LABELS,
  INTERACTION_TYPE_ICONS,
  formatBRL,
  type CrmContact,
  type CrmOrderSummary,
} from '@/types/crm';
import { useContactRelations } from '@/hooks/useCrm';
import WhatsAppComposer from './WhatsAppComposer';

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending_payment: 'Pagamento Pendente',
  paid: 'Pago',
  processing: 'Em Processamento',
  shipped: 'Enviado',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
  refunded: 'Reembolsado',
};

const ORDER_STATUS_CLASSES: Record<string, string> = {
  pending_payment: 'bg-yellow-100 text-yellow-700',
  paid: 'bg-green-100 text-green-700',
  processing: 'bg-accent-100 text-accent-700',
  shipped: 'bg-secondary-100 text-secondary-700',
  delivered: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
  refunded: 'bg-foreground-100 text-foreground-600',
};

const INTERACTION_TYPES = ['nota', 'ligacao', 'whatsapp', 'email', 'reuniao', 'outro'];

interface ContactDetailDrawerProps {
  contact: CrmContact;
  orders: CrmOrderSummary[];
  onClose: () => void;
  onEdit: () => void;
  onToggleStatus: (id: number, status: string) => Promise<void>;
}

function orderTotal(order: CrmOrderSummary): number {
  return (order.subtotal_items || 0) + (order.shipping_total || 0) + (order.tax_total || 0) - (order.discount_price || 0);
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function ContactDetailDrawer({ contact, orders, onClose, onEdit, onToggleStatus }: ContactDetailDrawerProps) {
  const relations = useContactRelations(contact.id);
  const [waOpen, setWaOpen] = useState(false);
  const [interactionType, setInteractionType] = useState('nota');
  const [interactionText, setInteractionText] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const initials = contact.name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const showMsg = (type: 'success' | 'error', text: string) => {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 4000);
  };

  const handleAddInteraction = async () => {
    if (!interactionText.trim()) return;
    setBusy(true);
    try {
      await relations.addInteraction(interactionType, interactionText.trim());
      setInteractionText('');
      showMsg('success', 'Interação registrada!');
    } catch (e) {
      showMsg('error', e instanceof Error ? e.message : 'Erro ao registrar.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddTask = async () => {
    if (!newTaskTitle.trim()) return;
    setBusy(true);
    try {
      await relations.addTask({ title: newTaskTitle.trim() });
      setNewTaskTitle('');
      showMsg('success', 'Tarefa criada!');
    } catch (e) {
      showMsg('error', e instanceof Error ? e.message : 'Erro ao criar tarefa.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose}></div>
      <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-background-50 border-l border-background-200/70 shadow-lg flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-background-200/70 flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
            <span className="font-heading font-bold text-primary-700 text-base">{initials}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-heading font-semibold text-foreground-900 truncate">{contact.name}</h2>
              <span className={`inline-flex px-1.5 py-0.5 rounded-full text-[9px] font-semibold whitespace-nowrap ${
                contact.status === 'ativo' ? 'bg-green-100 text-green-700' : 'bg-foreground-100 text-foreground-500'
              }`}>
                {contact.status === 'ativo' ? 'Ativo' : 'Inativo'}
              </span>
            </div>
            <p className="text-xs text-foreground-500 truncate">
              {CONTACT_TYPE_LABELS[contact.contact_type]}
              {contact.contact_type === 'fornecedor' ? ' · ' : ''}
              {contact.source ? CONTACT_SOURCE_LABELS[contact.source] || contact.source : ''}
            </p>
          </div>
          <button
            onClick={() => setWaOpen(true)}
            className="w-9 h-9 rounded-lg bg-green-500 hover:bg-green-600 flex items-center justify-center transition-colors cursor-pointer"
            title="Enviar WhatsApp"
          >
            <i className="ri-whatsapp-line text-white"></i>
          </button>
          <button
            onClick={onEdit}
            className="w-9 h-9 rounded-lg hover:bg-background-100 flex items-center justify-center transition-colors cursor-pointer"
            title="Editar contato"
          >
            <i className="ri-pencil-line text-foreground-600"></i>
          </button>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-lg hover:bg-background-100 flex items-center justify-center transition-colors cursor-pointer"
            title="Fechar"
          >
            <i className="ri-close-line text-foreground-600"></i>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {actionMsg && (
            <div className={`px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
              actionMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
            }`}>
              <span className="w-4 h-4 flex items-center justify-center">
                <i className={actionMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i>
              </span>
              {actionMsg.text}
            </div>
          )}

          {/* Info */}
          <section>
            <h3 className="text-[10px] uppercase tracking-wide text-foreground-400 font-semibold mb-3">Informações de Contato</h3>
            <div className="grid grid-cols-2 gap-3">
              {contact.email && (
                <div className="bg-background-100 rounded-lg p-3">
                  <p className="text-[10px] text-foreground-400 mb-1 flex items-center gap-1">
                    <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-mail-line"></i></span>
                    E-mail
                  </p>
                  <p className="text-xs text-foreground-700 break-all">{contact.email}</p>
                </div>
              )}
              {contact.phone && (
                <div className="bg-background-100 rounded-lg p-3">
                  <p className="text-[10px] text-foreground-400 mb-1 flex items-center gap-1">
                    <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-phone-line"></i></span>
                    Telefone
                  </p>
                  <p className="text-xs text-foreground-700 break-all">{contact.phone}</p>
                </div>
              )}
              {contact.company && (
                <div className="bg-background-100 rounded-lg p-3">
                  <p className="text-[10px] text-foreground-400 mb-1 flex items-center gap-1">
                    <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-building-line"></i></span>
                    Empresa
                  </p>
                  <p className="text-xs text-foreground-700">{contact.company}</p>
                </div>
              )}
              {(contact.city || contact.state) && (
                <div className="bg-background-100 rounded-lg p-3">
                  <p className="text-[10px] text-foreground-400 mb-1 flex items-center gap-1">
                    <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-map-pin-line"></i></span>
                    Localização
                  </p>
                  <p className="text-xs text-foreground-700">{contact.city || '—'}{contact.state ? `, ${contact.state}` : ''}</p>
                </div>
              )}
              {contact.address && (
                <div className="bg-background-100 rounded-lg p-3 col-span-2">
                  <p className="text-[10px] text-foreground-400 mb-1 flex items-center gap-1">
                    <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-home-line"></i></span>
                    Endereço
                  </p>
                  <p className="text-xs text-foreground-700">{contact.address}</p>
                </div>
              )}
            </div>
            {contact.notes && (
              <div className="mt-3 bg-accent-100/60 rounded-lg p-3">
                <p className="text-[10px] text-accent-900 mb-1 flex items-center gap-1">
                  <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-sticky-note-line"></i></span>
                  Observações
                </p>
                <p className="text-xs text-accent-900 leading-relaxed">{contact.notes}</p>
              </div>
            )}
          </section>

          {/* Pedidos */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[10px] uppercase tracking-wide text-foreground-400 font-semibold">Pedidos ({orders.length})</h3>
            </div>
            {orders.length === 0 ? (
              <p className="text-xs text-foreground-400 bg-background-100 rounded-lg p-3">Nenhum pedido identificado para este contato.</p>
            ) : (
              <div className="space-y-2">
                {orders.map((o) => (
                  <div key={o.id} className="bg-background-100 rounded-lg p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground-800">Pedido #{o.id}</p>
                      <p className="text-[10px] text-foreground-400">{formatDate(o.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`inline-flex px-1.5 py-0.5 rounded-full text-[9px] font-semibold whitespace-nowrap ${ORDER_STATUS_CLASSES[o.status] || 'bg-foreground-100 text-foreground-600'}`}>
                        {ORDER_STATUS_LABELS[o.status] || o.status}
                      </span>
                      <span className="text-xs font-semibold text-foreground-800 whitespace-nowrap">{formatBRL(orderTotal(o))}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Negócios */}
          <section>
            <h3 className="text-[10px] uppercase tracking-wide text-foreground-400 font-semibold mb-3">Negócios no Funil ({relations.deals.length})</h3>
            {relations.deals.length === 0 ? (
              <p className="text-xs text-foreground-400 bg-background-100 rounded-lg p-3">Sem negócios vinculados.</p>
            ) : (
              <div className="space-y-2">
                {relations.deals.map((d) => (
                  <div key={d.id} className="bg-background-100 rounded-lg p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground-800 truncate">{d.title}</p>
                      <p className="text-[10px] text-foreground-400">
                        {d.stage?.name || 'Sem etapa'}
                        {d.expected_close_date ? ` · Prev. ${formatDate(d.expected_close_date)}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-foreground-800 whitespace-nowrap flex-shrink-0">{formatBRL(d.value)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Tarefas */}
          <section>
            <h3 className="text-[10px] uppercase tracking-wide text-foreground-400 font-semibold mb-3">Tarefas ({relations.tasks.length})</h3>
            <div className="space-y-2 mb-3">
              {relations.tasks.length === 0 && (
                <p className="text-xs text-foreground-400 bg-background-100 rounded-lg p-3">Sem tarefas para este contato.</p>
              )}
              {relations.tasks.map((t) => (
                <div key={t.id} className="bg-background-100 rounded-lg p-3 flex items-center gap-2">
                  <button
                    onClick={() => relations.toggleTask(t.id, t.status === 'concluida' ? 'pendente' : 'concluida')}
                    className={`w-5 h-5 rounded flex items-center justify-center cursor-pointer transition-colors ${
                      t.status === 'concluida' ? 'bg-green-500' : 'border border-foreground-300 hover:bg-background-200'
                    }`}
                    title={t.status === 'concluida' ? 'Reabrir' : 'Concluir'}
                  >
                    {t.status === 'concluida' && <i className="ri-check-line text-white text-xs"></i>}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs ${t.status === 'concluida' ? 'line-through text-foreground-400' : 'text-foreground-800'}`}>{t.title}</p>
                    {t.due_date && <p className="text-[10px] text-foreground-400">Vence {formatDate(t.due_date)}</p>}
                  </div>
                  <button
                    onClick={() => relations.deleteTask(t.id)}
                    className="w-6 h-6 flex items-center justify-center rounded hover:bg-red-50 text-foreground-400 hover:text-red-500 cursor-pointer"
                  >
                    <i className="ri-delete-bin-line text-sm"></i>
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleAddTask(); }}
                placeholder="Nova tarefa para este contato..."
                className="flex-1 px-3 py-2 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
              />
              <button
                onClick={handleAddTask}
                disabled={busy}
                className="px-3 py-2 text-xs font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="w-3.5 h-3.5 inline-flex items-center justify-center mr-1"><i className="ri-add-line"></i></span>
                Add
              </button>
            </div>
          </section>

          {/* Interações */}
          <section>
            <h3 className="text-[10px] uppercase tracking-wide text-foreground-400 font-semibold mb-3">Interações ({relations.interactions.length})</h3>
            <div className="bg-background-100 rounded-lg p-3 mb-3 space-y-2">
              <div className="flex items-center gap-2">
                <select
                  value={interactionType}
                  onChange={(e) => setInteractionType(e.target.value)}
                  className="px-2 py-2 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
                >
                  {INTERACTION_TYPES.map((t) => (
                    <option key={t} value={t}>{INTERACTION_TYPE_LABELS[t]}</option>
                  ))}
                </select>
                <button
                  onClick={handleAddInteraction}
                  disabled={busy || !interactionText.trim()}
                  className="px-3 py-2 text-xs font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Registrar
                </button>
              </div>
              <textarea
                value={interactionText}
                onChange={(e) => setInteractionText(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Registre uma ligação, nota, reunião..."
                className="w-full px-3 py-2 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400 resize-none"
              ></textarea>
            </div>

            <div className="space-y-0">
              {relations.interactions.length === 0 && (
                <p className="text-xs text-foreground-400">Nenhuma interação registrada ainda.</p>
              )}
              {relations.interactions.map((i, idx) => (
                <div key={i.id} className={`flex gap-3 pb-4 ${idx < relations.interactions.length - 1 ? 'border-l-2 border-background-200 ml-2 pl-4' : 'ml-2 pl-4'}`}>
                  <span className="w-7 h-7 rounded-full bg-secondary-100 flex items-center justify-center flex-shrink-0 -ml-[22px] border-2 border-background-50">
                    <i className={`${INTERACTION_TYPE_ICONS[i.type] || 'ri-chat-1-line'} text-secondary-700 text-xs`}></i>
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold text-foreground-500 uppercase tracking-wide">
                        {INTERACTION_TYPE_LABELS[i.type] || i.type}
                        <span className="text-foreground-300 ml-1.5 normal-case">· {formatDate(i.created_at)}</span>
                      </p>
                      <button
                        onClick={() => relations.deleteInteraction(i.id)}
                        className="w-5 h-5 flex items-center justify-center rounded hover:bg-red-50 text-foreground-300 hover:text-red-500 cursor-pointer"
                      >
                        <i className="ri-close-line text-xs"></i>
                      </button>
                    </div>
                    <p className="text-xs text-foreground-700 mt-0.5 whitespace-pre-wrap">{i.content}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-background-200/70 flex items-center justify-between gap-3">
          <button
            onClick={() => onToggleStatus(contact.id, contact.status === 'ativo' ? 'inativo' : 'ativo')}
            className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              contact.status === 'ativo'
                ? 'text-foreground-500 border border-background-200 hover:bg-background-100'
                : 'text-green-600 border border-green-200 hover:bg-green-50'
            }`}
          >
            {contact.status === 'ativo' ? 'Desativar' : 'Reativar'}
          </button>
          <button
            onClick={() => setWaOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-whatsapp-line"></i></span>
            Enviar WhatsApp
          </button>
        </div>
      </aside>

      {waOpen && (
        <WhatsAppComposer
          contact={contact}
          onClose={() => setWaOpen(false)}
          onLogInteraction={async (type, content) => {
            await relations.addInteraction(type, content);
          }}
        />
      )}
    </>
  );
}