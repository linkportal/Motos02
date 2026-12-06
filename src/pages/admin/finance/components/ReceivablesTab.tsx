import { useMemo, useState } from 'react';
import type { Receivable, PaymentCondition, FinanceAccount, FinanceInstallment } from '@/hooks/useFinance';
import {
  fmtMoney,
  fmtDate,
  FINANCE_STATUS_LABELS,
  FINANCE_STATUS_COLORS,
  INSTALLMENT_STATUS_COLORS,
  installmentDisplayStatus,
} from '@/hooks/useFinance';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import { FinanceLoading, FinanceError } from './FinanceStates';

interface ReceivablesTabProps {
  receivables: Receivable[];
  conditions: PaymentCondition[];
  accounts: FinanceAccount[];
  loading: boolean;
  error: string | null;
  expandedId: number | null;
  onToggle: (id: number) => void;
  getInst: (id: number) => FinanceInstallment[];
  onPay: (inst: FinanceInstallment, titleLabel: string) => void;
  onUndo: (inst: FinanceInstallment) => void;
  onEdit: (r: Receivable) => void;
  onDelete: (r: Receivable) => void;
  onRetry: () => void;
}

function sourceLabel(type: string | null, id: string | null): string {
  if (!type || !id) return '—';
  if (type === 'order') return `Pedido #${String(id).padStart(6, '0')}`;
  if (type === 'purchase_order') return `OC #${id}`;
  return '—';
}

export default function ReceivablesTab({
  receivables,
  conditions,
  accounts,
  loading,
  error,
  getInst,
  onPay,
  onUndo,
  onEdit,
  onDelete,
  onRetry,
}: ReceivablesTabProps) {
  const [statusFilter, setStatusFilter] = useState('all');

  const conditionName = (id: number | null) => (id ? conditions.find((c) => c.id === id)?.name || '—' : '—');
  const accountName = (id: number | null) => (id ? accounts.find((a) => a.id === id)?.name || '—' : '—');

  const filtered = useMemo(
    () => receivables.filter((r) => statusFilter === 'all' || r.status === statusFilter),
    [receivables, statusFilter]
  );

  const columns: GridColumn<Receivable>[] = [
    { key: 'description', label: 'Descrição', width: 220, sortable: true, sortValue: (r) => r.description, render: (r) => (
      <span className="font-medium text-foreground-900 whitespace-nowrap">{r.description}</span>
    ) },
    { key: 'customer', label: 'Cliente', width: 180, sortable: true, sortValue: (r) => r.customer_name || '', render: (r) => (
      <span className="text-foreground-600 whitespace-nowrap">{r.customer_name || '—'}</span>
    ) },
    { key: 'condition', label: 'Condição', width: 130, sortable: true, sortValue: (r) => conditionName(r.payment_condition_id), render: (r) => (
      <span className="text-foreground-600 whitespace-nowrap">{conditionName(r.payment_condition_id)}</span>
    ) },
    { key: 'first_due', label: '1º venc.', width: 100, sortable: true, sortValue: (r) => r.first_due_date || '', render: (r) => (
      <span className="text-foreground-600 whitespace-nowrap">{fmtDate(r.first_due_date)}</span>
    ) },
    { key: 'account', label: 'Conta', width: 130, sortable: true, sortValue: (r) => accountName(r.account_id), render: (r) => (
      <span className="text-foreground-600 whitespace-nowrap">{accountName(r.account_id)}</span>
    ) },
    { key: 'source', label: 'Origem', width: 120, render: (r) => (
      <span className="text-foreground-500 whitespace-nowrap">{sourceLabel(r.source_type, r.source_id)}</span>
    ) },
    { key: 'amount', label: 'Valor', width: 120, align: 'right', sortable: true, sortValue: (r) => r.total_amount, render: (r) => (
      <span className="tabular-nums font-semibold text-foreground-900 whitespace-nowrap">{fmtMoney(r.total_amount)}</span>
    ) },
    { key: 'received', label: 'Recebido', width: 110, align: 'right', sortable: true, sortValue: (r) => getInst(r.id).filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount, 0), render: (r) => (
      <span className="tabular-nums text-green-700 whitespace-nowrap">{fmtMoney(getInst(r.id).filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount, 0))}</span>
    ) },
    { key: 'status', label: 'Status', width: 100, sortable: true, sortValue: (r) => r.status, render: (r) => (
      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${FINANCE_STATUS_COLORS[r.status] || 'bg-secondary-100 text-secondary-800'}`}>
        {FINANCE_STATUS_LABELS[r.status] || r.status}
      </span>
    ) },
  ];

  if (loading) return <FinanceLoading label="Carregando contas a receber..." />;
  if (error) return <FinanceError message={error} onRetry={onRetry} />;

  const counts = {
    all: receivables.length,
    open: receivables.filter((r) => r.status === 'open').length,
    partial: receivables.filter((r) => r.status === 'partial').length,
    paid: receivables.filter((r) => r.status === 'paid').length,
    cancelled: receivables.filter((r) => r.status === 'cancelled').length,
  };

  return (
    <div>
      <div className="mb-4 inline-flex items-center gap-1 flex-wrap bg-background-100 rounded-full p-1 w-fit">
        {([
          { key: 'all', label: 'Todas', badge: counts.all },
          { key: 'open', label: 'Em aberto', badge: counts.open },
          { key: 'partial', label: 'Parcial', badge: counts.partial },
          { key: 'paid', label: 'Pagas', badge: counts.paid },
          { key: 'cancelled', label: 'Canceladas', badge: counts.cancelled },
        ] as { key: string; label: string; badge: number }[]).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setStatusFilter(t.key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === t.key ? 'bg-background-50 text-primary-700' : 'text-foreground-500 hover:text-foreground-700'
            }`}
          >
            {t.label}
            <span className={`px-1.5 rounded-full text-[10px] font-semibold ${statusFilter === t.key ? 'bg-primary-100 text-primary-700' : 'bg-background-200/70 text-foreground-500'}`}>{t.badge}</span>
          </button>
        ))}
      </div>
      <Grid
      columns={columns}
      rows={filtered}
      rowKey={(r) => r.id}
      density="ultra"
      searchable
      searchPlaceholder="Buscar por descrição ou cliente..."
      searchKeys={(r) => [r.description, r.customer_name || '', r.customer_email || '']}
      initialSort={{ key: 'first_due', direction: 'asc' }}
      emptyMessage="Nenhuma conta a receber"
      emptyHint="As contas a receber aparecem aqui conforme são geradas pelos pedidos."
      onEditRow={() => undefined}
      editTitle={(r) => r.description}
      renderEdit={(r, close) => {
        const insts = getInst(r.id);
        const totalPaid = insts.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount, 0);
        const paidCount = insts.filter((i) => i.status === 'paid').length;
        return (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div><p className="text-foreground-400">Cliente</p><p className="text-foreground-800 font-medium">{r.customer_name || '—'}</p></div>
              <div><p className="text-foreground-400">1º vencimento</p><p className="text-foreground-800 font-medium">{fmtDate(r.first_due_date)}</p></div>
              <div><p className="text-foreground-400">Conta</p><p className="text-foreground-800 font-medium">{accountName(r.account_id)}</p></div>
              <div><p className="text-foreground-400">Valor total</p><p className="text-foreground-800 font-semibold">{fmtMoney(r.total_amount)}</p></div>
              <div><p className="text-foreground-400">Recebido</p><p className="text-green-700 font-semibold">{fmtMoney(totalPaid)}</p></div>
              <div><p className="text-foreground-400">E-mail</p><p className="text-foreground-800 font-medium break-all">{r.customer_email || '—'}</p></div>
            </div>

            {insts.length > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs text-foreground-500 mb-2">
                  <span>Parcelas</span>
                  <span>{paidCount} de {insts.length} recebidas</span>
                </div>
                <div className="space-y-2">
                  {insts.map((inst) => {
                    const st = installmentDisplayStatus(inst);
                    return (
                      <div key={inst.id} className="flex flex-wrap items-center gap-3 px-3 py-2 rounded-lg bg-background-100">
                        <span className="w-7 h-7 rounded-full bg-background-50 border border-background-200/70 flex items-center justify-center text-xs font-semibold text-foreground-700">{inst.installment_number}</span>
                        <span className="text-sm text-foreground-700 whitespace-nowrap">vence {fmtDate(inst.due_date)}</span>
                        <span className="text-sm font-semibold text-foreground-900 whitespace-nowrap">{fmtMoney(inst.amount)}</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${INSTALLMENT_STATUS_COLORS[st]}`}>
                          {st === 'paid' ? 'Recebida' : st === 'overdue' ? 'Vencida' : 'Pendente'}
                        </span>
                        <span className="flex-1" />
                        {st === 'paid' ? (
                          <button onClick={() => onUndo(inst)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-foreground-600 border border-background-200/70 rounded-md hover:bg-background-50 cursor-pointer whitespace-nowrap">
                            <i className="ri-arrow-go-back-line text-xs"></i> Estornar
                          </button>
                        ) : (
                          <button onClick={() => onPay(inst, r.description)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-background-50 bg-accent-500 hover:bg-accent-600 rounded-md cursor-pointer whitespace-nowrap">
                            <i className="ri-hand-coin-line text-xs"></i> Receber
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {r.notes && <p className="text-xs text-foreground-500 bg-accent-100/50 rounded-lg p-3">{r.notes}</p>}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button onClick={() => { onEdit(r); close(); }} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-foreground-600 border border-background-200/70 rounded-md hover:bg-background-100 cursor-pointer whitespace-nowrap">
                <i className="ri-pencil-line text-xs"></i> Editar
              </button>
              <button onClick={() => { onDelete(r); close(); }} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 border border-red-200 rounded-md hover:bg-red-50 cursor-pointer whitespace-nowrap">
                <i className="ri-delete-bin-line text-xs"></i> Excluir
              </button>
            </div>
          </div>
        );
      }}
      />
    </div>
  );
}