import type { ShippingOption } from '@/hooks/useShipping';

interface ShippingOptionsProps {
  options: ShippingOption[];
  selected: ShippingOption | null;
  loading: boolean;
  error: string;
  warning?: string;
  onSelect: (option: ShippingOption) => void;
}

export default function ShippingOptions({ options, selected, loading, error, warning, onSelect }: ShippingOptionsProps) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 py-1.5">
        <span className="w-3.5 h-3.5 flex items-center justify-center animate-spin">
          <i className="ri-loader-4-line text-xs text-foreground-400"></i>
        </span>
        <span className="text-xs text-foreground-500">Calculando frete...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-1.5 space-y-1.5">
        <p className="text-xs text-accent-600">{error}</p>
        {options.length === 0 && (
          <p className="text-xs text-foreground-400">
            Não foi possível calcular o frete automaticamente. O valor será ajustado manualmente pela loja.
          </p>
        )}
      </div>
    );
  }

  if (options.length === 0) {
    return (
      <div className="py-1.5">
        <span className="text-xs text-foreground-400">Digite o CEP para ver as opções de frete.</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {warning && (
        <div className="flex items-start gap-2 p-2 rounded-md bg-accent-50 border border-accent-200/60">
          <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i className="ri-error-warning-line text-xs text-accent-600"></i>
          </span>
          <p className="text-[10px] text-accent-700 leading-relaxed">{warning}</p>
        </div>
      )}
      {options.map((opt) => {
        const isSelected = selected?.id === opt.id;
        return (
          <label
            key={opt.id}
            className={`flex items-center justify-between gap-3 p-2.5 rounded-lg border cursor-pointer transition-colors ${
              isSelected
                ? 'border-primary-400 bg-primary-50'
                : 'border-background-200/70 hover:border-background-300/60'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <input
                type="radio"
                name="shipping_option"
                checked={isSelected}
                onChange={() => onSelect(opt)}
                className="accent-primary-500 shrink-0 cursor-pointer"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-foreground-800 truncate">{opt.name}</p>
                <p className="text-[10px] text-foreground-400 whitespace-nowrap">
                  {opt.company}
                  {opt.delivery_time != null ? ` · ${opt.delivery_time} dias úteis` : ''}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-foreground-800 whitespace-nowrap">
              R$ {opt.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </label>
        );
      })}
    </div>
  );
}