import type { FinanceAccount } from '@/hooks/useFinance';
import { fmtMoney, type AccountBalance } from '@/hooks/useFinance';
import { FinanceLoading, FinanceError, FinanceEmpty } from './FinanceStates';

interface AccountsTabProps {
  balances: AccountBalance[];
  loading: boolean;
  error: string | null;
  onNew: () => void;
  onEdit: (a: FinanceAccount) => void;
  onDelete: (a: FinanceAccount) => void;
  onTransaction: (a: FinanceAccount) => void;
  onRetry: () => void;
}

export default function AccountsTab({
  balances,
  loading,
  error,
  onNew,
  onEdit,
  onDelete,
  onTransaction,
  onRetry,
}: AccountsTabProps) {
  const typeLabel = (t: string) =>
    ({ corrente: 'Conta Corrente', poupanca: 'Poupança', caixa: 'Caixa', investimento: 'Investimento' }[t] || t);

  if (loading) return <FinanceLoading label="Carregando contas..." />;
  if (error) return <FinanceError message={error} onRetry={onRetry} />;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-foreground-500">
          {balances.length} conta{balances.length !== 1 ? 's' : ''} cadastrada{balances.length !== 1 ? 's' : ''}
        </p>
        <button
          onClick={onNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
          Nova Conta
        </button>
      </div>

      {balances.length === 0 ? (
        <FinanceEmpty
          icon="ri-bank-line"
          title="Nenhuma conta cadastrada ainda."
          hint="Cadastre uma conta bancária para acompanhar saldo e movimentações."
          action={
            <button
              onClick={onNew}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
              Nova Conta
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {balances.map(({ account, balance, inflow, outflow }) => (
            <div key={account.id} className="bg-background-50 border border-background-200/70 rounded-lg p-4 flex flex-col">
              <div className="flex items-start justify-between mb-3">
                <span className="w-10 h-10 rounded-lg bg-secondary-100 flex items-center justify-center text-secondary-700">
                  <i className="ri-bank-line"></i>
                </span>
                <span className="flex items-center gap-1">
                  <button
                    onClick={() => onTransaction(account)}
                    title="Lançar movimentação"
                    className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-background-100 text-foreground-500 cursor-pointer"
                  >
                    <i className="ri-arrow-left-right-line"></i>
                  </button>
                  <button
                    onClick={() => onEdit(account)}
                    title="Editar"
                    className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-background-100 text-foreground-500 cursor-pointer"
                  >
                    <i className="ri-pencil-line"></i>
                  </button>
                  <button
                    onClick={() => onDelete(account)}
                    title="Excluir"
                    className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-red-50 text-red-500 cursor-pointer"
                  >
                    <i className="ri-delete-bin-line"></i>
                  </button>
                </span>
              </div>

              <h4 className="font-heading font-bold text-foreground-900 text-base mb-0.5">{account.name}</h4>
              <p className="text-xs text-foreground-500 mb-4">
                {account.bank_name || 'Banco'} • {typeLabel(account.account_type)}
                {account.account_number ? ` • ${account.account_number}` : ''}
              </p>

              <div className="mt-auto pt-4 border-t border-background-100">
                <p className="text-xs text-foreground-500 mb-1">Saldo atual</p>
                <p className={`font-heading font-bold text-2xl ${balance < 0 ? 'text-red-600' : 'text-foreground-900'}`}>
                  {fmtMoney(balance)}
                </p>
                <div className="flex items-center gap-4 mt-2 text-xs">
                  <span className="text-green-600 font-medium flex items-center gap-1">
                    <span className="w-3 h-3 flex items-center justify-center"><i className="ri-arrow-down-line"></i></span>
                    {fmtMoney(inflow)}
                  </span>
                  <span className="text-red-600 font-medium flex items-center gap-1">
                    <span className="w-3 h-3 flex items-center justify-center"><i className="ri-arrow-up-line"></i></span>
                    {fmtMoney(outflow)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}