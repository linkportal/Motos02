import { useMemo } from 'react';
import {
  fmtMoney,
  fmtDate,
  installmentDisplayStatus,
  type Receivable,
  type Payable,
  type FinanceInstallment,
  type AccountBalance,
} from '@/hooks/useFinance';

interface FinanceDashboardProps {
  receivables: Receivable[];
  payables: Payable[];
  receivableInstallments: FinanceInstallment[];
  payableInstallments: FinanceInstallment[];
  balances: AccountBalance[];
  kpis: { toReceive: number; toPay: number; overdue: number; bankBalance: number };
  onOpenTab: (tab: string) => void;
}

export default function FinanceDashboard({
  receivables,
  payables,
  receivableInstallments,
  payableInstallments,
  balances,
  kpis,
  onOpenTab,
}: FinanceDashboardProps) {
  const upcoming = useMemo(() => {
    const rInst = receivableInstallments.map((i) => ({ ...i, kind: 'receber' as const }));
    const pInst = payableInstallments.map((i) => ({ ...i, kind: 'pagar' as const }));
    return [...rInst, ...pInst]
      .filter((i) => i.status !== 'paid')
      .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''))
      .slice(0, 6);
  }, [receivableInstallments, payableInstallments]);

  const monthFlow = useMemo(() => {
    const now = new Date();
    const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const inMonth = receivableInstallments.filter((i) => i.status === 'paid' && (i.paid_at || i.due_date || '').startsWith(prefix));
    const outMonth = payableInstallments.filter((i) => i.status === 'paid' && (i.paid_at || i.due_date || '').startsWith(prefix));
    const received = inMonth.reduce((s, i) => s + i.amount, 0);
    const paid = outMonth.reduce((s, i) => s + i.amount, 0);
    return { received, paid };
  }, [receivableInstallments, payableInstallments]);

  const maxBalance = Math.max(1, ...balances.map((b) => Math.abs(b.balance)));

  const cards = [
    { label: 'A Receber (em aberto)', value: fmtMoney(kpis.toReceive), icon: 'ri-bank-card-line', accent: 'bg-accent-100 text-accent-700', tab: 'receber' },
    { label: 'A Pagar (em aberto)', value: fmtMoney(kpis.toPay), icon: 'ri-bill-line', accent: 'bg-primary-100 text-primary-700', tab: 'pagar' },
    { label: 'Vencidos', value: fmtMoney(kpis.overdue), icon: 'ri-alert-line', accent: kpis.overdue > 0 ? 'bg-red-100 text-red-700' : 'bg-secondary-100 text-secondary-700', tab: 'lembretes' },
    { label: 'Saldo em Contas', value: fmtMoney(kpis.bankBalance), icon: 'ri-bank-line', accent: 'bg-secondary-100 text-secondary-700', tab: 'bancos' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((k) => (
          <button
            key={k.label}
            onClick={() => onOpenTab(k.tab)}
            className="bg-background-50 border border-background-200/70 rounded-lg p-4 flex items-center gap-3 text-left hover:border-primary-300 transition-colors cursor-pointer"
          >
            <span className={`w-11 h-11 rounded-lg flex items-center justify-center ${k.accent}`}>
              <i className={k.icon}></i>
            </span>
            <span className="min-w-0">
              <span className="block text-xs text-foreground-500 truncate">{k.label}</span>
              <span className="block font-heading font-bold text-lg text-foreground-900 whitespace-nowrap">{k.value}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-heading font-semibold text-foreground-900 text-sm">Fluxo de Caixa por Conta</h2>
            <button onClick={() => onOpenTab('bancos')} className="text-xs font-medium text-primary-600 hover:text-primary-700 cursor-pointer whitespace-nowrap">
              Ver bancos
            </button>
          </div>
          {balances.length === 0 ? (
            <p className="text-sm text-foreground-500 py-8 text-center">Nenhuma conta cadastrada ainda.</p>
          ) : (
            <div className="space-y-4">
              {balances.map(({ account, balance }) => (
                <div key={account.id}>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-medium text-foreground-700 truncate">{account.name}</p>
                    <span className={`text-sm font-semibold whitespace-nowrap ${balance < 0 ? 'text-red-600' : 'text-foreground-800'}`}>
                      {fmtMoney(balance)}
                    </span>
                  </div>
                  <div className="h-2 bg-background-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${balance < 0 ? 'bg-red-500' : 'bg-accent-500'}`}
                      style={{ width: `${Math.round((Math.abs(balance) / maxBalance) * 100)}%` }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <h2 className="font-heading font-semibold text-foreground-900 text-sm mb-4">Fluxo do Mês</h2>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-lg bg-accent-100 text-accent-600 flex items-center justify-center">
                <i className="ri-arrow-down-line"></i>
              </span>
              <span className="min-w-0">
                <span className="block text-xs text-foreground-500">Recebido no mês</span>
                <span className="block font-heading font-bold text-green-700 whitespace-nowrap">{fmtMoney(monthFlow.received)}</span>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-lg bg-primary-100 text-primary-600 flex items-center justify-center">
                <i className="ri-arrow-up-line"></i>
              </span>
              <span className="min-w-0">
                <span className="block text-xs text-foreground-500">Pago no mês</span>
                <span className="block font-heading font-bold text-red-600 whitespace-nowrap">{fmtMoney(monthFlow.paid)}</span>
              </span>
            </div>
            <div className="pt-3 border-t border-background-100 flex items-center justify-between">
              <span className="text-xs text-foreground-500">Saldo do mês</span>
              <span className={`font-heading font-bold whitespace-nowrap ${monthFlow.received - monthFlow.paid < 0 ? 'text-red-600' : 'text-foreground-900'}`}>
                {fmtMoney(monthFlow.received - monthFlow.paid)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading font-semibold text-foreground-900 text-sm">Próximos Vencimentos</h2>
          <button onClick={() => onOpenTab('lembretes')} className="text-xs font-medium text-primary-600 hover:text-primary-700 cursor-pointer whitespace-nowrap">
            Ver lembretes
          </button>
        </div>
        {upcoming.length === 0 ? (
          <p className="text-sm text-foreground-500 py-6 text-center">Nenhum vencimento em aberto.</p>
        ) : (
          <div className="divide-y divide-background-100">
            {upcoming.map((i) => {
              const st = installmentDisplayStatus(i as FinanceInstallment);
              return (
                <div key={`${i.kind}-${i.id}`} className="flex items-center gap-3 py-2.5">
                  <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${i.kind === 'receber' ? 'bg-accent-100 text-accent-700' : 'bg-primary-100 text-primary-700'}`}>
                    <i className={i.kind === 'receber' ? 'ri-bank-card-line' : 'ri-bill-line'}></i>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm text-foreground-800 truncate">
                      {i.kind === 'receber' ? 'Receber' : 'Pagar'} · parcela {i.installment_number}
                    </span>
                    <span className="block text-xs text-foreground-400">vence {fmtDate(i.due_date)}</span>
                  </span>
                  <span className="text-sm font-semibold text-foreground-900 whitespace-nowrap">{fmtMoney(i.amount - i.paid_amount)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${st === 'overdue' ? 'bg-red-100 text-red-700' : 'bg-secondary-100 text-secondary-700'}`}>
                    {st === 'overdue' ? 'Vencida' : 'Pendente'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}