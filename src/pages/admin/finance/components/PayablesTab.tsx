import { useMemo, useState } from 'react';
import type { Payable, PaymentCondition, FinanceAccount, FinanceInstallment } from '@/hooks/useFinance';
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

interface PayablesTabProps {
  payables: Payable[];
  conditions: PaymentCondition[];
  accounts: FinanceAccount[];
  loading: boolean;
  error: string | null;
  expandedId: number | null;
  onToggle: (id: number) => void;
  getInst: (id: number) => FinanceInstallment[];
  onPay: (inst: FinanceInstallment, titleLabel: string) => void;
  onUndo: (inst: FinanceInstallment) => void;
  onEdit: (p: Payable) => void;
  onDelete: (p: Payable) => void;
  onRetry: () => void;
}

function sourceLabel(type: string | null, id: string | null): string {
  if (!type || !id) return '—';
  if (type === 'order') return `Pedido #${String(id).padStart(6, '0')}`;
  if (type === 'purchase_order') return `OC #${id}`;
  return '—';
}

export default function PayablesTab({
  payables,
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
}: PayablesTabProps) {
  const [statusFilter, setStatusFilter] = useState('all');

  const conditionName = (id: number | null) => (id ? conditions.find((c) => c.id === id)?.name || '—' : '—');
  const accountName = (id: number | null) => (id ? accounts.find((a) => a.id === id)?.name || '—' : '—');

  const filtered = useMemo(
    () => payables.filter((p) => statusFilter === 'all' || p.status === statusFilter),
    [payables, statusFilter]
  );

  const columns: GridColumn<Payable>[] = [
    { key: 'description', label: 'Descrição', width: 220, sortable: true, sortValue: (p) => p.description, render: (p) => (
      <span className="font-medium text-foreground-900 whitespace-nowrap">{p.description}</span>
    ) },
    { key: 'supplier', label: 'Fornecedor', width: 180, sortable: true, sortValue: (p) => p.supplier_name || '', render: (p) => (
      <span className="text-foreground-600 whitespace-nowrap">{p.supplier_name || '—'}</span>
    ) },
    { key: 'condition', label: 'Condição', width: 130, sortable: true, sortValue: (p) => conditionName(p.payment_condition_id), render: (p) => (
      <span className="text-foreground-600 whitespace-nowrap">{conditionName(p.payment_condition_id)}</span>
    ) },
    { key: 'first_due', label: '1º venc.', width: 100, sortable: true, sortValue: (p) => p.first_due_date || '', render: (p) => (
      <span className="text-foreground-600 whitespace-nowrap">{fmtDate(p.first_due_date)}</span>
    ) },
    { key: 'account', label: 'Conta', width: 130, sortable: true, sortValue: (p) => accountName(p.account_id), render: (p) => (
      <span className="text-foreground-600 whitespace-nowrap">{accountName(p.account_id)}</span>
    ) },
    { key: 'source', label: 'Origem', width: 120, render: (p) => (
      <span className="text-foreground-500 whitespace-nowrap">{sourceLabel(p.source_type, p.source_id)}</span>
    ) },
    { key: 'amount', label: 'Valor', width: 120, align: 'right', sortable: true, sortValue: (p) => p.total_amount, render: (p) => (
      <span className="tabular-nums font-semibold text-foreground-900 whitespace-nowrap">{fmtMoney(p.total_amount)}</span>
    ) },
    { key: 'paid', label: 'Pago', width: 110, align: 'right', sortable: true, sortValue: (p) => getInst(p.id).filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount, 0), render: (p) => (
      <span className="tabular-nums text-green-700 whitespace-nowrap">{fmtMoney(getInst(p.id).filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount, 0))}</span>
    ) },
    { key: 'status', label: 'Status', width: 100, sortable: true, sortValue: (p) => p.status, render: (p) => (
      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${FINANCE_STATUS_COLORS[p.status] || 'bg-secondary-100 text-secondary-800'}`}>
        {FINANCE_STATUS_LABELS[p.status] || p.status}
      </span>
    ) },
  ];

  if (loading) return <FinanceLoading label="Carregando contas a pagar..." />;
  if (error) return <FinanceError message={error} onRetry={onRetry} />;

  const counts = {
    all: payables.length,
    open: payables.filter((p) => p.status === 'open').length,
    partial: payables.filter((p) => p.status === 'partial').length,
    paid: payables.filter((p) => p.status === 'paid').length,
    cancelled: payables.filter((p) => p.status === 'cancelled').length,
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
      rowKey={(p) => p.id}
      density="ultra"
      searchable
      searchPlaceholder="Buscar por descrição ou fornecedor..."
      searchKeys={(p) => [p.description, p.supplier_name || '']}
      initialSort={{ key: 'first_due', direction: 'asc' }}
      emptyMessage="Nenhuma conta a pagar"
      emptyHint="As contas a pagar aparecem aqui conforme são geradas pelas ordens de compra."
      onEditRow={() => undefined}
      editTitle={(p) => p.description}
      renderEdit={(p, close) => {
        const insts = getInst(p.id);
        const totalPaid = insts.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount, 0);
        const paidCount = insts.filter((i) => i.status === 'paid').length;
        return (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div><p className="text-foreground-400">Fornecedor</p><p className="text-foreground-800 font-medium">{p.supplier_name || '—'}</p></div>
              <div><p className="text-foreground-400">1º vencimento</p><p className="text-foreground-800 font-medium">{fmtDate(p.first_due_date)}</p></div>
              <div><p className="text-foreground-400">Conta</p><p className="text-foreground-800 font-medium">{accountName(p.account_id)}</p></div>
              <div><p className="text-foreground-400">Valor total</p><p className="text-foreground-800 font-semibold">{fmtMoney(p.total_amount)}</p></div>
              <div><p className="text-foreground-400">Pago</p><p className="text-green-700 font-semibold">{fmtMoney(totalPaid)}</p></div>
              <div><p className="text-foreground-400">Origem</p><p className="text-foreground-800 font-medium">{sourceLabel(p.source_type, p.source_id)}</p></div>
            </div>

            {insts.length > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs text-foreground-500 mb-2">
                  <span>Parcelas</span>
                  <span>{paidCount} de {insts.length} pagas</span>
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
                          {st === 'paid' ? 'Paga' : st === 'overdue' ? 'Vencida' : 'Pendente'}
                        </span>
                        <span className="flex-1" />
                        {st === 'paid' ? (
                          <button onClick={() => onUndo(inst)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-foreground-600 border border-background-200/70 rounded-md hover:bg-background-50 cursor-pointer whitespace-nowrap">
                            <i className="ri-arrow-go-back-line text-xs"></i> Estornar
                          </button>
                        ) : (
                          <button onClick={() => onPay(inst, p.description)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-background-50 bg-primary-500 hover:bg-primary-600 rounded-md cursor-pointer whitespace-nowrap">
                            <i className="ri-hand-coin-line text-xs"></i> Pagar
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {p.notes && <p className="text-xs text-foreground-500 bg-accent-100/50 rounded-lg p-3">{p.notes}</p>}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button onClick={() => { onEdit(p); close(); }} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-foreground-600 border border-background-200/70 rounded-md hover:bg-background-100 cursor-pointer whitespace-nowrap">
                <i className="ri-pencil-line text-xs"></i> Editar
              </button>
              <button onClick={() => { onDelete(p); close(); }} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 border border-red-200 rounded-md hover:bg-red-50 cursor-pointer whitespace-nowrap">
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