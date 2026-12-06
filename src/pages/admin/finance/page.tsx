import { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import ConfirmDialog from '@/components/base/ConfirmDialog';
import {
  useFinance,
  installmentDisplayStatus,
  type FinanceInstallment,
  type FinanceAccount,
  type PaymentCondition,
  type Receivable,
  type Payable,
} from '@/hooks/useFinance';
import TitleFormModal, { type TitleFormValue } from './components/TitleFormModal';
import PaymentActionModal from './components/PaymentActionModal';
import AccountFormModal from './components/AccountFormModal';
import ConditionFormModal from './components/ConditionFormModal';
import TransactionModal from './components/TransactionModal';
import ReceivablesTab from './components/ReceivablesTab';
import PayablesTab from './components/PayablesTab';
import AccountsTab from './components/AccountsTab';
import ConditionsTab from './components/ConditionsTab';
import TransactionsTab from './components/TransactionsTab';
import VencimentosPanel from './components/VencimentosPanel';
import FinanceDashboard from './components/FinanceDashboard';

type TabKey = 'dashboard' | 'lembretes' | 'receber' | 'pagar' | 'bancos' | 'condicoes' | 'movimentacoes';

interface DeleteTarget {
  kind: 'receivable' | 'payable' | 'account' | 'condition';
  id: number;
  label: string;
}

function receivableToForm(r: Receivable): TitleFormValue {
  return {
    id: r.id,
    description: r.description,
    name: r.customer_name || '',
    email: r.customer_email || '',
    total_amount: r.total_amount,
    payment_condition_id: r.payment_condition_id,
    account_id: r.account_id,
    first_due_date: r.first_due_date || '',
    notes: r.notes || '',
  };
}

function payableToForm(p: Payable): TitleFormValue {
  return {
    id: p.id,
    description: p.description,
    name: p.supplier_name || '',
    email: '',
    total_amount: p.total_amount,
    payment_condition_id: p.payment_condition_id,
    account_id: p.account_id,
    first_due_date: p.first_due_date || '',
    notes: p.notes || '',
  };
}

export default function AdminFinance() {
  const finance = useFinance();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryTab = searchParams.get('tab');
  const initialTab: TabKey = ['dashboard', 'receber', 'pagar', 'bancos', 'condicoes', 'movimentacoes', 'lembretes'].includes(queryTab as TabKey)
    ? (queryTab as TabKey)
    : 'receber';
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [expandedR, setExpandedR] = useState<number | null>(null);
  const [expandedP, setExpandedP] = useState<number | null>(null);

  // Sincroniza aba com URL quando query param mudar (ex: clique no menu lateral)
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [titleModal, setTitleModal] = useState<{ kind: 'receivable' | 'payable'; editing: TitleFormValue | null } | null>(null);
  const [payModal, setPayModal] = useState<{ kind: 'receivable' | 'payable'; installment: FinanceInstallment; titleLabel: string } | null>(null);
  const [accountModal, setAccountModal] = useState<{ editing: FinanceAccount | null } | null>(null);
  const [conditionModal, setConditionModal] = useState<{ editing: PaymentCondition | null } | null>(null);
  const [txModal, setTxModal] = useState(false);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  const balances = finance.accountBalances();

  // ---------- KPIs ----------
  const kpis = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sumRemaining = (parentIds: Set<number>, insts: FinanceInstallment[]) =>
      insts.filter((i) => parentIds.has(i.parentId)).reduce((s, i) => s + (i.amount - i.paid_amount), 0);

    const receivIds = new Set(finance.receivables.filter((r) => r.status === 'open' || r.status === 'partial').map((r) => r.id));
    const payableIds = new Set(finance.payables.filter((p) => p.status === 'open' || p.status === 'partial').map((p) => p.id));

    const rInst = finance.receivableInstallments.map((i) => ({ ...i, parentId: i.receivable_id ?? 0 }));
    const pInst = finance.payableInstallments.map((i) => ({ ...i, parentId: i.payable_id ?? 0 }));

    const toReceive = sumRemaining(receivIds, rInst);
    const toPay = sumRemaining(payableIds, pInst);

    const overdue = [...rInst, ...pInst]
      .filter((i) => i.status !== 'paid' && installmentDisplayStatus(i) === 'overdue')
      .reduce((s, i) => s + (i.amount - i.paid_amount), 0);

    const bankBalance = balances.reduce((s, b) => s + b.balance, 0);
    return { toReceive, toPay, overdue, bankBalance };
  }, [finance, balances]);

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      if (deleting.kind === 'receivable') await finance.deleteReceivable(deleting.id);
      if (deleting.kind === 'payable') await finance.deletePayable(deleting.id);
      if (deleting.kind === 'account') await finance.deleteAccount(deleting.id);
      if (deleting.kind === 'condition') await finance.deleteCondition(deleting.id);
      setDeleting(null);
    } catch (e) {
      setDeleting(null);
      console.error(e);
    }
  };

  return (
    <AdminLayout>
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl">
        <div className="mb-6">
          <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">Financeiro</h1>
          <p className="text-sm text-foreground-500">
            Contas a receber e a pagar com parcelamento, bancos e condições de pagamento
          </p>
        </div>

        {/* Dashboard */}
        {tab === 'dashboard' && (
          <FinanceDashboard
            receivables={finance.receivables}
            payables={finance.payables}
            receivableInstallments={finance.receivableInstallments}
            payableInstallments={finance.payableInstallments}
            balances={balances}
            kpis={kpis}
            onOpenTab={(t) => setSearchParams(t === 'receber' ? {} : { tab: t })}
          />
        )}

        {/* Lembretes: lista de vencimentos */}
        {tab === 'lembretes' && (
          <VencimentosPanel
            receivables={finance.receivables}
            payables={finance.payables}
            receivableInstallments={finance.receivableInstallments}
            payableInstallments={finance.payableInstallments}
            onPay={(kind, inst, label) => setPayModal({ kind, installment: inst, titleLabel: label })}
          />
        )}

        {/* Conteúdo */}
        {tab === 'receber' && (
          <ReceivablesTab
            receivables={finance.receivables}
            conditions={finance.conditions}
            accounts={finance.accounts}
            loading={finance.loading}
            error={finance.error}
            expandedId={expandedR}
            onToggle={(id) => setExpandedR(expandedR === id ? null : id)}
            getInst={finance.getReceivableInst}
            onPay={(inst, label) => setPayModal({ kind: 'receivable', installment: inst, titleLabel: label })}
            onUndo={(inst) => finance.undoInstallment('receivable', inst.id)}
            onEdit={(r) => setTitleModal({ kind: 'receivable', editing: receivableToForm(r) })}
            onDelete={(r) => setDeleting({ kind: 'receivable', id: r.id, label: r.description })}
            onRetry={finance.refetch}
          />
        )}

        {tab === 'pagar' && (
          <PayablesTab
            payables={finance.payables}
            conditions={finance.conditions}
            accounts={finance.accounts}
            loading={finance.loading}
            error={finance.error}
            expandedId={expandedP}
            onToggle={(id) => setExpandedP(expandedP === id ? null : id)}
            getInst={finance.getPayableInst}
            onPay={(inst, label) => setPayModal({ kind: 'payable', installment: inst, titleLabel: label })}
            onUndo={(inst) => finance.undoInstallment('payable', inst.id)}
            onEdit={(p) => setTitleModal({ kind: 'payable', editing: payableToForm(p) })}
            onDelete={(p) => setDeleting({ kind: 'payable', id: p.id, label: p.description })}
            onRetry={finance.refetch}
          />
        )}

        {tab === 'bancos' && (
          <AccountsTab
            balances={balances}
            loading={finance.loading}
            error={finance.error}
            onNew={() => setAccountModal({ editing: null })}
            onEdit={(a) => setAccountModal({ editing: a })}
            onDelete={(a) => setDeleting({ kind: 'account', id: a.id, label: a.name })}
            onTransaction={(a) => setTxModal(true)}
            onRetry={finance.refetch}
          />
        )}

        {tab === 'condicoes' && (
          <ConditionsTab
            conditions={finance.conditions}
            loading={finance.loading}
            error={finance.error}
            onNew={() => setConditionModal({ editing: null })}
            onEdit={(c) => setConditionModal({ editing: c })}
            onDelete={(c) => setDeleting({ kind: 'condition', id: c.id, label: c.name })}
            onRetry={finance.refetch}
          />
        )}

        {tab === 'movimentacoes' && (
          <TransactionsTab
            transactions={finance.transactions}
            accounts={finance.accounts}
            loading={finance.loading}
            error={finance.error}
            onNew={() => setTxModal(true)}
            onRetry={finance.refetch}
          />
        )}
      </div>

      {/* Modais */}
      {titleModal && (
        <TitleFormModal
          kind={titleModal.kind}
          editing={titleModal.editing}
          conditions={finance.conditions}
          accounts={finance.accounts}
          saving={finance.saving}
          onClose={() => setTitleModal(null)}
          onSubmit={(data) =>
            titleModal.editing
              ? titleModal.kind === 'receivable'
                ? finance.updateReceivable({ id: titleModal.editing.id, ...data })
                : finance.updatePayable({ id: titleModal.editing.id, ...data })
              : titleModal.kind === 'receivable'
                ? finance.createReceivable(data)
                : finance.createPayable(data)
          }
        />
      )}

      {payModal && (
        <PaymentActionModal
          kind={payModal.kind}
          installment={payModal.installment}
          titleLabel={payModal.titleLabel}
          accounts={finance.accounts}
          saving={finance.saving}
          onClose={() => setPayModal(null)}
          onConfirm={(accountId) =>
            payModal.kind === 'receivable'
              ? finance.payInstallment('receivable', payModal.installment.id, accountId)
              : finance.payInstallment('payable', payModal.installment.id, accountId)
          }
        />
      )}

      {accountModal && (
        <AccountFormModal
          editing={accountModal.editing}
          saving={finance.saving}
          onClose={() => setAccountModal(null)}
          onSubmit={(data) =>
            accountModal.editing
              ? finance.updateAccount({ id: accountModal.editing.id, ...data })
              : finance.createAccount(data)
          }
        />
      )}

      {conditionModal && (
        <ConditionFormModal
          editing={conditionModal.editing}
          saving={finance.saving}
          onClose={() => setConditionModal(null)}
          onSubmit={(data) =>
            conditionModal.editing
              ? finance.updateCondition({ id: conditionModal.editing.id, ...data })
              : finance.createCondition(data)
          }
        />
      )}

      {txModal && (
        <TransactionModal
          accounts={finance.accounts}
          saving={finance.saving}
          onClose={() => setTxModal(false)}
          onSubmit={finance.manualTransaction}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={`Excluir ${deleting.kind === 'receivable' ? 'recebimento' : deleting.kind === 'payable' ? 'pagamento' : deleting.kind === 'account' ? 'conta' : 'condição'}`}
          message={`Tem certeza que deseja excluir "${deleting.label}"? As parcelas e movimentações relacionadas também serão removidas.`}
          confirmLabel="Excluir"
          onConfirm={handleDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </AdminLayout>
  );
}