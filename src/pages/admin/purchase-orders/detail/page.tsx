import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import PurchaseOrderFormSection from '@/components/feature/PurchaseOrderFormSection';
import { usePurchaseOrders, formatCurrency, type PurchaseOrderItem } from '@/hooks/usePurchaseOrders';
import { usePurchaseStatuses } from '@/hooks/usePurchaseStatuses';
import { usePurchaseKinds } from '@/hooks/usePurchaseKinds';
import { useSuppliers } from '@/hooks/useSuppliers';
import { supplierDisplayName } from '@/lib/draftSupplier';
import ReceiveGoodsModal from '../components/ReceiveGoodsModal';

const NEXT_STATUS: Record<string, string | null> = {
  rascunho: 'enviada',
  enviada: 'confirmada',
  confirmada: 'em_producao',
  em_producao: 'em_transito',
  em_transito: 'chegou_porto',
  chegou_porto: 'na_alfandega',
  na_alfandega: 'liberada',
  liberada: 'transporte_nacional',
  transporte_nacional: 'entregue',
  entregue: null,
  cancelada: null,
};

const TRACKING_STEPS = [
  { status: 'preparing', label: 'Preparação', icon: 'ri-box-3-line' },
  { status: 'em_transito', label: 'Em Trânsito', icon: 'ri-ship-line' },
  { status: 'chegou_porto', label: 'Chegou no Porto', icon: 'ri-anchor-line' },
  { status: 'na_alfandega', label: 'Na Alfândega', icon: 'ri-file-search-line' },
  { status: 'liberada', label: 'Liberada', icon: 'ri-check-line' },
  { status: 'transporte_nacional', label: 'Transp. Nacional', icon: 'ri-truck-line' },
  { status: 'entregue', label: 'Entregue', icon: 'ri-check-double-line' },
];

export default function PurchaseOrderDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { orders, loading, updateOrderStatus, updateOrderFull, addTracking, refetch } = usePurchaseOrders();
  const { labels, badgeOf } = usePurchaseStatuses();
  const { kindOf } = usePurchaseKinds();
  const { suppliers } = useSuppliers();
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [updating, setUpdating] = useState(false);

  // Add tracking modal
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [trackingStatus, setTrackingStatus] = useState('');
  const [trackingLocation, setTrackingLocation] = useState('');
  const [trackingDesc, setTrackingDesc] = useState('');
  const [trackingDate, setTrackingDate] = useState(new Date().toISOString().slice(0, 16));
  const [trackingDiNumber, setTrackingDiNumber] = useState('');
  const [trackingCustomsStatus, setTrackingCustomsStatus] = useState('');

  // Edit modal
  const [showEditModal, setShowEditModal] = useState(false);
  // Receive goods modal
  const [showReceiveModal, setShowReceiveModal] = useState(false);

  const order = orders.find((o) => o.id === Number(id));

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-96">
          <span className="w-10 h-10 flex items-center justify-center">
            <i className="ri-loader-4-line text-2xl text-foreground-400 animate-spin"></i>
          </span>
        </div>
      </AdminLayout>
    );
  }

  if (!order) {
    return (
      <AdminLayout>
        <div className="flex flex-col items-center justify-center h-96">
          <span className="w-12 h-12 flex items-center justify-center mb-4">
            <i className="ri-file-search-line text-3xl text-foreground-300"></i>
          </span>
          <p className="text-sm text-foreground-500 mb-4">Compra não encontrada</p>
          <button onClick={() => navigate('/admin/purchasing?view=grid')} className="px-4 py-2 bg-primary-500 text-background-50 text-sm rounded-lg cursor-pointer whitespace-nowrap">
            Ver Todas as Compras
          </button>
        </div>
      </AdminLayout>
    );
  }

  const nextStatus = NEXT_STATUS[order.status];

  const handleStatusUpdate = async () => {
    if (!nextStatus) return;
    setUpdating(true);
    setStatusMsg(null);
    try {
      await updateOrderStatus(order.id, nextStatus);
      setStatusMsg({ type: 'success', text: `Status atualizado para "${labels[nextStatus] || nextStatus}"!` });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao atualizar status' });
    } finally {
      setUpdating(false);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('Tem certeza que deseja cancelar esta ordem de compra?')) return;
    setUpdating(true);
    try {
      await updateOrderStatus(order.id, 'cancelada');
      setStatusMsg({ type: 'success', text: 'Ordem cancelada.' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao cancelar' });
    } finally {
      setUpdating(false);
    }
  };

  const handleAddTracking = async () => {
    if (!trackingStatus) return;
    setUpdating(true);
    try {
      await addTracking({
        purchase_order_id: order.id,
        status: trackingStatus,
        event_date: trackingDate ? new Date(trackingDate).toISOString() : undefined,
        location: trackingLocation || undefined,
        description: trackingDesc || undefined,
        customs_status: trackingCustomsStatus || undefined,
        di_number: trackingDiNumber || undefined,
      });
      setStatusMsg({ type: 'success', text: 'Evento de rastreamento adicionado!' });
      setShowTrackingModal(false);
      setTrackingStatus('');
      setTrackingLocation('');
      setTrackingDesc('');
      setTrackingDiNumber('');
      setTrackingCustomsStatus('');
    } catch (err) {
      setStatusMsg({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao adicionar tracking' });
    } finally {
      setUpdating(false);
    }
  };

  const completedSteps = new Set(order.trackings?.map((t) => t.status) || []);

  return (
    <AdminLayout>
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-5xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <button onClick={() => navigate('/admin/purchasing?view=grid')} className="inline-flex items-center gap-1.5 text-sm text-foreground-500 hover:text-foreground-700 transition-colors mb-2 cursor-pointer whitespace-nowrap">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-arrow-left-line"></i></span>
              Voltar
            </button>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-heading font-bold text-2xl text-foreground-900">
                {order.order_number || `Compra #${order.id}`}
              </h1>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${kindOf(order.kind).badge}`}>
                <span className="w-3 h-3 flex items-center justify-center"><i className={kindOf(order.kind).icon}></i></span>
                {kindOf(order.kind).label}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setShowReceiveModal(true)}
              disabled={['cancelada', 'entregue'].includes(order.status)}
              className="px-4 py-2.5 bg-accent-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-accent-600 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <span className="w-4 h-4 inline-flex items-center justify-center mr-1.5"><i className="ri-check-double-line"></i></span>
              Receber
            </button>
            <button
              onClick={() => setShowEditModal(true)}
              className="px-4 py-2.5 border border-background-200 text-foreground-600 text-sm font-medium rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 inline-flex items-center justify-center mr-1.5"><i className="ri-pencil-line"></i></span>
              Editar
            </button>
            {nextStatus && (
              <button
                onClick={handleStatusUpdate}
                disabled={updating}
                className="px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {updating ? '...' : `Avançar: ${labels[nextStatus] || nextStatus}`}
              </button>
            )}
            {!['entregue', 'cancelada'].includes(order.status) && (
              <button
                onClick={handleCancel}
                className="px-4 py-2.5 border border-red-200 text-red-600 text-sm font-medium rounded-lg hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancelar
              </button>
            )}
          </div>
        </div>

        {statusMsg && (
          <div className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
            statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
          }`}>
            <span className="w-4 h-4 flex items-center justify-center">
              <i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i>
            </span>
            {statusMsg.text}
            <button onClick={() => setStatusMsg(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer"><i className="ri-close-line"></i></button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Info */}
          <div className="lg:col-span-2 space-y-6">
            {/* Status Card */}
            <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading font-semibold text-foreground-900 text-sm">Status</h2>
                <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${badgeOf(order.status)}`}>
                  {labels[order.status] || order.status}
                </span>
              </div>

              {/* Tracking Timeline */}
              <div className="relative">
                {TRACKING_STEPS.map((step, idx) => {
                  const isCompleted = completedSteps.has(step.status) || 
                    TRACKING_STEPS.findIndex((s) => s.status === order.status) >= idx &&
                    !['rascunho', 'enviada', 'confirmada', 'em_producao', 'cancelada'].includes(order.status) &&
                    idx <= TRACKING_STEPS.findIndex((s) => s.status === 'entregue') &&
                    order.status === 'entregue';
                  const trackingEvent = order.trackings?.find((t) => t.status === step.status);

                  return (
                    <div key={step.status} className="flex gap-3 pb-4 last:pb-0">
                      <div className="flex flex-col items-center">
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                          isCompleted ? 'bg-primary-500 text-background-50' : 'bg-background-100 text-foreground-300'
                        }`}>
                          <i className={`${step.icon} text-sm`}></i>
                        </span>
                        {idx < TRACKING_STEPS.length - 1 && (
                          <div className={`w-0.5 flex-1 min-h-[20px] mt-1 ${isCompleted ? 'bg-primary-300' : 'bg-background-200'}`}></div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 pt-1">
                        <p className={`text-sm font-medium ${isCompleted ? 'text-foreground-900' : 'text-foreground-400'}`}>{step.label}</p>
                        {trackingEvent && (
                          <div className="mt-1 text-xs text-foreground-500">
                            {trackingEvent.location && <p className="flex items-center gap-1"><span className="w-3 h-3 flex items-center justify-center"><i className="ri-map-pin-line text-[10px]"></i></span> {trackingEvent.location}</p>}
                            {trackingEvent.description && <p className="mt-0.5">{trackingEvent.description}</p>}
                            {trackingEvent.event_date && (
                              <p className="text-[10px] text-foreground-400 mt-0.5">
                                {new Date(trackingEvent.event_date).toLocaleString('pt-BR')}
                              </p>
                            )}
                            {trackingEvent.di_number && (
                              <p className="mt-1 text-[10px] font-semibold text-primary-600">DI: {trackingEvent.di_number}</p>
                            )}
                            {trackingEvent.customs_status && (
                              <p className="text-[10px] text-yellow-600">Alfândega: {trackingEvent.customs_status}</p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                onClick={() => setShowTrackingModal(true)}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-primary-600 hover:text-primary-700 cursor-pointer whitespace-nowrap"
              >
                <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-add-line"></i></span>
                Adicionar Evento de Rastreamento
              </button>
            </div>

            {/* Items */}
            <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
              <h2 className="font-heading font-semibold text-foreground-900 text-sm mb-4">Itens da Ordem</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-background-100">
                      <th className="text-left py-2 text-[10px] uppercase tracking-wide text-foreground-400 font-medium">Produto</th>
                      <th className="text-right py-2 text-[10px] uppercase tracking-wide text-foreground-400 font-medium">Qtd</th>
                      <th className="text-right py-2 text-[10px] uppercase tracking-wide text-foreground-400 font-medium">Preço Unit.</th>
                      <th className="text-right py-2 text-[10px] uppercase tracking-wide text-foreground-400 font-medium">Total</th>
                      <th className="text-right py-2 text-[10px] uppercase tracking-wide text-foreground-400 font-medium">Recebido</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(order.items || []).map((item: PurchaseOrderItem) => (
                      <tr key={item.id} className="border-b border-background-100">
                        <td className="py-3 pr-4">
                          <p className="text-sm text-foreground-800">{item.product_name}</p>
                          {item.notes && <p className="text-[10px] text-foreground-400">{item.notes}</p>}
                        </td>
                        <td className="py-3 text-right">
                          <p className="text-sm text-foreground-700">{item.quantity}</p>
                        </td>
                        <td className="py-3 text-right">
                          <p className="text-sm text-foreground-700 whitespace-nowrap">{formatCurrency(item.unit_price, order.currency)}</p>
                        </td>
                        <td className="py-3 text-right">
                          <p className="text-sm font-semibold text-foreground-800 whitespace-nowrap">{formatCurrency(item.total_price, order.currency)}</p>
                        </td>
                        <td className="py-3 text-right">
                          <span className={`text-sm font-medium ${(item.received_quantity ?? 0) >= item.quantity ? 'text-green-600' : 'text-foreground-500'}`}>
                            {item.received_quantity ?? 0}/{item.quantity}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Supplier */}
            <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
              <h2 className="font-heading font-semibold text-foreground-900 text-sm mb-3">Fornecedor</h2>
              <p className="text-sm font-medium text-foreground-800">{supplierDisplayName(order.supplier, order.supplier_id ? `#${order.supplier_id}` : null)}</p>
              <p className="text-xs text-foreground-500">{order.supplier ? `${order.supplier.country} · ${order.supplier.platform}` : 'Compra sem fornecedor definido'}</p>
              {order.supplier?.contact_email && (
                <a href={`mailto:${order.supplier.contact_email}`} className="block text-xs text-primary-600 mt-2 hover:underline cursor-pointer">
                  {order.supplier.contact_email}
                </a>
              )}
            </div>

            {/* Financial */}
            <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
              <h2 className="font-heading font-semibold text-foreground-900 text-sm mb-3">Financeiro</h2>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-foreground-500">Subtotal</span>
                  <span className="text-foreground-700">{formatCurrency(order.subtotal, order.currency)}</span>
                </div>
                {order.shipping_cost > 0 && (
                  <div className="flex justify-between text-xs">
                    <span className="text-foreground-500">Frete</span>
                    <span className="text-foreground-700">{formatCurrency(order.shipping_cost, order.currency)}</span>
                  </div>
                )}
                {order.insurance_cost > 0 && (
                  <div className="flex justify-between text-xs">
                    <span className="text-foreground-500">Seguro</span>
                    <span className="text-foreground-700">{formatCurrency(order.insurance_cost, order.currency)}</span>
                  </div>
                )}
                {order.customs_cost > 0 && (
                  <div className="flex justify-between text-xs">
                    <span className="text-foreground-500">Desp. Aduaneiro</span>
                    <span className="text-foreground-700">{formatCurrency(order.customs_cost, order.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-semibold pt-2 border-t border-background-200/70">
                  <span className="text-foreground-800">Total</span>
                  <span className="text-foreground-900">{formatCurrency(order.total_amount, order.currency)}</span>
                </div>
              </div>
            </div>

            {/* Details */}
            <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
              <h2 className="font-heading font-semibold text-foreground-900 text-sm mb-3">Detalhes</h2>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-foreground-500">Moeda</span>
                  <span className="text-foreground-700">{order.currency}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-foreground-500">Data do Pedido</span>
                  <span className="text-foreground-700">{new Date(order.order_date + 'T00:00:00').toLocaleDateString('pt-BR')}</span>
                </div>
                {order.expected_delivery_date && (
                  <div className="flex justify-between">
                    <span className="text-foreground-500">Previsão Entrega</span>
                    <span className="text-foreground-700">{new Date(order.expected_delivery_date + 'T00:00:00').toLocaleDateString('pt-BR')}</span>
                  </div>
                )}
                {order.payment_terms && (
                  <div className="flex justify-between">
                    <span className="text-foreground-500">Pagamento</span>
                    <span className="text-foreground-700 text-right max-w-[140px]">{order.payment_terms}</span>
                  </div>
                )}
                {order.shipping_method && (
                  <div className="flex justify-between">
                    <span className="text-foreground-500">Envio</span>
                    <span className="text-foreground-700 text-right max-w-[140px]">{order.shipping_method}</span>
                  </div>
                )}
                {order.tracking_number && (
                  <div className="flex justify-between">
                    <span className="text-foreground-500">Rastreio</span>
                    <span className="text-foreground-700 font-mono text-[11px]">{order.tracking_number}</span>
                  </div>
                )}
              </div>
              {order.notes && (
                <div className="mt-3 pt-3 border-t border-background-200/70">
                  <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">Observações</p>
                  <p className="text-xs text-foreground-600 leading-relaxed">{order.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Add Tracking Modal */}
      {showTrackingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowTrackingModal(false)}>
          <div className="bg-background-50 rounded-xl p-6 w-full max-w-lg mx-4 shadow-lg border border-background-200/70" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-heading font-semibold text-foreground-900 mb-1">Adicionar Evento de Rastreamento</h3>
            <p className="text-xs text-foreground-500 mb-4">Registre um novo evento no histórico da importação</p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-foreground-700 mb-1">Status</label>
                <select value={trackingStatus} onChange={(e) => setTrackingStatus(e.target.value)} className="w-full px-3 py-2.5 text-sm border border-background-200/70 rounded-lg bg-background-50 text-foreground-900 focus:outline-none focus:border-primary-400 cursor-pointer">
                  <option value="">Selecionar...</option>
                  {TRACKING_STEPS.map((s) => (
                    <option key={s.status} value={s.status}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground-700 mb-1">Data e Hora</label>
                <input type="datetime-local" value={trackingDate} onChange={(e) => setTrackingDate(e.target.value)} className="w-full px-3 py-2.5 text-sm border border-background-200/70 rounded-lg bg-background-50 text-foreground-900 focus:outline-none focus:border-primary-400 cursor-pointer" />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground-700 mb-1">Local</label>
                <input type="text" value={trackingLocation} onChange={(e) => setTrackingLocation(e.target.value)} placeholder="Ex: Porto de Santos, SP" className="w-full px-3 py-2.5 text-sm border border-background-200/70 rounded-lg bg-background-50 text-foreground-900 focus:outline-none focus:border-primary-400 placeholder:text-foreground-400" />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground-700 mb-1">Descrição</label>
                <textarea value={trackingDesc} onChange={(e) => setTrackingDesc(e.target.value)} rows={3} placeholder="Detalhes do evento..." maxLength={500} className="w-full px-3 py-2.5 text-sm border border-background-200/70 rounded-lg bg-background-50 text-foreground-900 focus:outline-none focus:border-primary-400 placeholder:text-foreground-400 resize-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-foreground-700 mb-1">Nº DI</label>
                  <input type="text" value={trackingDiNumber} onChange={(e) => setTrackingDiNumber(e.target.value)} placeholder="DI-2026-..." className="w-full px-3 py-2.5 text-sm border border-background-200/70 rounded-lg bg-background-50 text-foreground-900 focus:outline-none focus:border-primary-400 placeholder:text-foreground-400" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground-700 mb-1">Status Alfândega</label>
                  <input type="text" value={trackingCustomsStatus} onChange={(e) => setTrackingCustomsStatus(e.target.value)} placeholder="Ex: Em fiscalização" className="w-full px-3 py-2.5 text-sm border border-background-200/70 rounded-lg bg-background-50 text-foreground-900 focus:outline-none focus:border-primary-400 placeholder:text-foreground-400" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 justify-end mt-4">
              <button onClick={() => setShowTrackingModal(false)} className="px-4 py-2 text-sm font-medium text-foreground-600 hover:bg-background-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap">Cancelar</button>
              <button onClick={handleAddTracking} disabled={!trackingStatus || updating} className="px-4 py-2 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50">
                {updating ? 'Salvando...' : 'Adicionar Evento'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto" onClick={() => setShowEditModal(false)}>
          <div className="bg-background-50 rounded-xl w-full max-w-3xl my-8 shadow-lg border border-background-200/70" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70">
              <div>
                <h3 className="font-heading font-semibold text-foreground-900 text-base">Editar Ordem de Compra</h3>
                <p className="text-xs text-foreground-500">{order.order_number || `OC #${order.id}`}</p>
              </div>
              <button
                onClick={() => setShowEditModal(false)}
                className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"
              >
                <i className="ri-close-line text-lg"></i>
              </button>
            </div>
            <div className="px-6 py-5 max-h-[70vh] overflow-y-auto">
              <PurchaseOrderFormSection
                suppliers={suppliers}
                initial={order}
                submitLabel="Salvar Alterações"
                onSave={(payload) => updateOrderFull(order.id, payload)}
                onSaved={() => {
                  setStatusMsg({ type: 'success', text: 'Ordem atualizada com sucesso!' });
                  setShowEditModal(false);
                }}
              />
            </div>
          </div>
        </div>
      )}
      {/* Receive Goods Modal */}
      {showReceiveModal && (
        <ReceiveGoodsModal
          order={order}
          onClose={() => setShowReceiveModal(false)}
          onDone={(text) => {
            setStatusMsg({ type: 'success', text });
            refetch();
          }}
        />
      )}
    </AdminLayout>
  );
}