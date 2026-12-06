import type { ProductSku, ProductVariant } from '@/hooks/useProductVariants';

interface VariantPickerProps {
  variants: ProductVariant[];
  skus: ProductSku[];
  selected: Record<string, string>;
  onSelect: (name: string, value: string) => void;
}

const normalize = (v: string) => v.trim().toLowerCase();

/** Encontra o SKU que corresponde exatamente às opções escolhidas. */
export function findSku(
  variants: ProductVariant[],
  skus: ProductSku[],
  selected: Record<string, string>
): ProductSku | null {
  if (!variants.length || !skus.length) return null;
  const wanted = variants.map((v) => normalize(selected[v.name] || ''));
  if (wanted.some((w) => !w)) return null;

  const byOptions = skus.find((sku) => {
    if (sku.options.length !== wanted.length) return false;
    return sku.options.every((opt, i) => normalize(opt) === wanted[i]);
  });
  if (byOptions) return byOptions;

  const joined = wanted.join(' / ');
  return (
    skus.find((sku) => normalize(sku.label || '') === joined || normalize(sku.label || '') === wanted.join('/')) ||
    null
  );
}

export default function VariantPicker({ variants, skus, selected, onSelect }: VariantPickerProps) {
  if (!variants.length) return null;

  const chosenCount = variants.filter((v) => Boolean(selected[v.name])).length;
  const missing = chosenCount < variants.length;

  return (
    <div className="space-y-4 mb-6">
      {variants.map((variant) => {
        const current = selected[variant.name];
        return (
          <div key={variant.id}>
            <div className="flex items-center gap-2 mb-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground-500">
                {variant.name}
              </p>
              {current && <span className="text-[11px] text-foreground-400">· {current}</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              {variant.options.map((option) => {
                const active = normalize(current || '') === normalize(option);
                return (
                  <button
                    key={`${variant.id}-${option}`}
                    type="button"
                    onClick={() => onSelect(variant.name, option)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-primary-500 border-primary-500 text-background-50'
                        : 'bg-background-50 border-background-200/70 text-foreground-700 hover:border-primary-300 hover:text-primary-700'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {missing && (
        <p className="text-[11px] text-foreground-400">
          Selecione {variants.length - chosenCount === 1 ? 'a opção faltante' : 'as opções'} para ver o preço exato.
        </p>
      )}
      {!missing && !findSku(variants, skus, selected) && (
        <p className="text-[11px] text-red-600">Essa combinação não está disponível.</p>
      )}
    </div>
  );
}