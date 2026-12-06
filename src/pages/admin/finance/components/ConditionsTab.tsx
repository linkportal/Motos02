import type { PaymentCondition } from '@/hooks/useFinance';
import { FinanceLoading, FinanceError, FinanceEmpty } from './FinanceStates';

interface ConditionsTabProps {
  conditions: PaymentCondition[];
  loading: boolean;
  error: string | null;
  onNew: () => void;
  onEdit: (c: PaymentCondition) => void;
  onDelete: (c: PaymentCondition) => void;
  onRetry: () => void;
}

export default function ConditionsTab({
  conditions,
  loading,
  error,
  onNew,
  onEdit,
  onDelete,
  onRetry,
}: ConditionsTabProps) {
  if (loading) return <FinanceLoading label="Carregando condições..." />;
  if (error) return <FinanceError message={error} onRetry={onRetry} />;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-foreground-500">
          {conditions.length} condição{conditions.length !== 1 ? 'ões' : ''} de pagamento
        </p>
        <button
          onClick={onNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
          Nova Condição
        </button>
      </div>

      {conditions.length === 0 ? (
        <FinanceEmpty
          icon="ri-percent-line"
          title="Nenhuma condição cadastrada."
          hint="Crie condições de pagamento (parcelamento e juros) para usar nos títulos."
          action={
            <button
              onClick={onNew}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
              Nova Condição
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {conditions.map((c) => (
            <div key={c.id} className="bg-background-50 border border-background-200/70 rounded-lg p-4 flex flex-col">
              <div className="flex items-start justify-between mb-3">
                <span className="w-10 h-10 rounded-lg bg-accent-100 flex items-center justify-center text-accent-700">
                  <i className="ri-install-line"></i>
                </span>
                <span className="flex items-center gap-1">
                  <button
                    onClick={() => onEdit(c)}
                    title="Editar"
                    className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-background-100 text-foreground-500 cursor-pointer"
                  >
                    <i className="ri-pencil-line"></i>
                  </button>
                  <button
                    onClick={() => onDelete(c)}
                    title="Excluir"
                    className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-red-50 text-red-500 cursor-pointer"
                  >
                    <i className="ri-delete-bin-line"></i>
                  </button>
                </span>
              </div>

              <div className="flex items-center gap-2 mb-1">
                <h4 className="font-heading font-bold text-foreground-900 text-base">{c.name}</h4>
                {c.is_default && (
                  <span className="px-1.5 py-0.5 rounded-full bg-primary-100 text-primary-700 text-[10px] font-semibold">
                    Padrão
                  </span>
                )}
              </div>
              <p className="text-sm text-foreground-700 font-semibold">
                {c.installments}x
                {c.installments > 1 && (
                  <span className="text-foreground-500 font-normal"> • juros {Number(c.interest_rate) || 0}% a.m.</span>
                )}
              </p>
              {c.description && (
                <p className="text-xs text-foreground-500 mt-1.5">{c.description}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}