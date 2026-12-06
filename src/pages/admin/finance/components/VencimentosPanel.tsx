import { useMemo, useState } from 'react';
import type {
  Receivable,
  Payable,
  FinanceInstallment,
} from '@/hooks/useFinance';
import { fmtMoney, fmtDate, installmentDisplayStatus } from '@/hooks/useFinance';

interface VencimentosPanelProps {
  receivables: Receivable[];
  payables: Payable[];
  receivableInstallments: FinanceInstallment[];
  payableInstallments: FinanceInstallment[];
  onPay: (kind: 'receivable' | 'payable', inst: FinanceInstallment, titleLabel: string) => void;
}

interface ReminderRow {
  key: string;
  kind: 'receivable' | 'payable';
  installment: FinanceInstallment;
  titleLabel: string;
  partyName: string;
  sourceType: string | null;
  sourceId: string | null;
  overdue: boolean;
  dueDays: number;
  totalCount: number;
  remaining: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function sourceLabel(type: string | null, id: string | null): string | null {
  if (!type || !id) return null;
  if (type === 'order') return `Pedido #${String(id).padStart(6, '0')}`;
  if (type === 'purchase_order') return `OC #${id}`;
  return null;
}

function daysUntil(due: string | null, todayMs: number): number {
  if (!due) return Number.POSITIVE_INFINITY;
  const dueMs = new Date(due + 'T00:00:00').getTime();
  if (Number.isNaN(dueMs)) return Number.POSITIVE_INFINITY;
  return Math.round((dueMs - todayMs) / DAY_MS);
}

export default function VencimentosPanel({
  receivables,
  payables,
  receivableInstallments,
  payableInstallments,
  onPay,
}: VencimentosPanelProps) {
  const [open, setOpen] = useState(true);

  const rows = useMemo<ReminderRow[]>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayMs = today.getTime();
    const horizonMs = todayMs + 7 * DAY_MS;

    const out: ReminderRow[] = [];

    for (const r of receivables) {
      if (r.status === 'cancelled') continue;
      const insts = receivableInstallments.filter((i) => i.receivable_id === r.id);
      for (const inst of insts) {
        if (inst.status === 'paid') continue;
        const display = installmentDisplayStatus(inst);
        const due = daysUntil(inst.due_date, todayMs);
        const isOverdue = display === 'overdue';
        const isSoon = !isOverdue && due <= 7;
        if (!isOverdue && !isSoon) continue;
        out.push({
          key: `r-${inst.id}`,
          kind: 'receivable',
          installment: inst,
          titleLabel: r.description,
          partyName: r.customer_name || 'Sem cliente',
          sourceType: r.source_type,
          sourceId: r.source_id,
          overdue: isOverdue,
          dueDays: due,
          totalCount: insts.length,
          remaining: inst.amount - inst.paid_amount,
        });
      }
    }

    for (const p of payables) {
      if (p.status === 'cancelled') continue;
      const insts = payableInstallments.filter((i) => i.payable_id === p.id);
      for (const inst of insts) {
        if (inst.status === 'paid') continue;
        const display = installmentDisplayStatus(inst);
        const due = daysUntil(inst.due_date, todayMs);
        const isOverdue = display === 'overdue';
        const isSoon = !isOverdue && due <= 7;
        if (!isOverdue && !isSoon) continue;
        out.push({
          key: `p-${inst.id}`,
          kind: 'payable',
          installment: inst,
          titleLabel: p.description,
          partyName: p.supplier_name || 'Sem fornecedor',
          sourceType: p.source_type,
          sourceId: p.source_id,
          overdue: isOverdue,
          dueDays: due,
          totalCount: insts.length,
          remaining: inst.amount - inst.paid_amount,
        });
      }
    }

    out.sort((a, b) => a.dueDays - b.dueDays);
    return out;
  }, [receivables, payables, receivableInstallments, payableInstallments]);

  const overdueCount = rows.filter((r) => r.overdue).length;
  const soonCount = rows.filter((r) => !r.overdue).length;

  return (
    <div className="mb-6 bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-4 py-4 text-left hover:bg-background-100/60 transition-colors cursor-pointer"
      >
        <span className={`w-10 h-10 rounded-lg flex items-center justify-center ${
          overdueCount > 0 ? 'bg-red-100 text-red-600' : 'bg-accent-100 text-accent-600'
        }`}>
          <i className="ri-alarm-line"></i>
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-heading font-semibold text-foreground-900 text-sm">
            Lembretes de vencimento
          </span>
          <span className="block text-xs text-foreground-500">
            {rows.length === 0
              ? 'Nenhuma parcela vencida ou vencendo nos próximos 7 dias'
              : `${overdueCount} vencida(s) • ${soonCount} a vencer nos próximos 7 dias`}
          </span>
        </span>
        {overdueCount > 0 && (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700 whitespace-nowrap">
            {overdueCount} atrasada{overdueCount > 1 ? 's' : ''}
          </span>
        )}
        <span className="w-5 h-5 flex items-center justify-center text-foreground-400">
          <i className={`ri-arrow-down-s-line transition-transform ${open ? 'rotate-180' : ''}`}></i>
        </span>
      </button>

      {open && (
        <div className="border-t border-background-200/70">
          {rows.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-foreground-500">
              Tudo em dia por aqui! 🎉 Nenhuma parcela vencida ou vencendo nos próximos 7 dias.
            </div>
          ) : (
            <div className="divide-y divide-background-100">
              {rows.map((row) => {
                const src = sourceLabel(row.sourceType, row.sourceId);
                return (
                  <div key={row.key} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                      row.kind === 'receivable' ? 'bg-accent-100 text-accent-600' : 'bg-primary-100 text-primary-600'
                    }`}>
                      <i className={row.kind === 'receivable' ? 'ri-bank-card-line' : 'ri-bill-line'}></i>
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground-900 truncate">{row.titleLabel}</span>
                        {src && (
                          <span className="px-1.5 py-0.5 rounded-md bg-background-100 text-foreground-500 text-[10px] font-semibold whitespace-nowrap">
                            {src}
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-foreground-500 truncate">
                        {row.kind === 'receivable' ? 'A receber' : 'A pagar'} • {row.partyName} •{' '}
                        parcela {row.installment.installment_number} de {row.totalCount}
                      </span>
                    </span>
                    <span className="hidden md:block text-xs text-foreground-500 whitespace-nowrap">
                      vence {fmtDate(row.installment.due_date)}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                      row.overdue ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {row.overdue
                        ? row.dueDays === 0 ? 'Vence hoje' : `${Math.abs(row.dueDays)} dia(s) de atraso`
                        : row.dueDays === 0 ? 'Vence hoje' : `Vence em ${row.dueDays} dia(s)`}
                    </span>
                    <span className="text-sm font-bold text-foreground-900 whitespace-nowrap">
                      {fmtMoney(row.remaining)}
                    </span>
                    <button
                      onClick={() => onPay(row.kind, row.installment, row.titleLabel)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        row.kind === 'receivable'
                          ? 'bg-accent-500 text-background-50 hover:bg-accent-600'
                          : 'bg-primary-500 text-background-50 hover:bg-primary-600'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 flex items-center justify-center">
                        <i className={row.kind === 'receivable' ? 'ri-hand-coin-line text-xs' : 'ri-arrow-right-line text-xs'}></i>
                      </span>
                      {row.kind === 'receivable' ? 'Receber' : 'Pagar'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}