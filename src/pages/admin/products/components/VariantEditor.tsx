import { useState } from 'react';
import type { AdminVariant, AdminSku } from './types';

interface VariantEditorProps {
  variants: AdminVariant[];
  skus: AdminSku[];
  onChange: (variants: AdminVariant[], skus: AdminSku[]) => void;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function splitOptions(input: string): string[] {
  return input
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function cartesianProduct(optionLists: string[][]): string[][] {
  return optionLists.reduce<string[][]>(
    (acc, list) => acc.flatMap((combo) => list.map((opt) => [...combo, opt])),
    [[]]
  );
}

/**
 * Regenera a grade de SKUs a partir das opções das variantes.
 * Preserva preço/estoque já preenchidos quando a combinação coincide.
 */
function buildSkus(variants: AdminVariant[], currentSkus: AdminSku[]): AdminSku[] {
  const optionLists = variants.map((v) => v.options);
  if (optionLists.length === 0) return [];

  const known = new Map<string, AdminSku>();
  currentSkus.forEach((s) => {
    const key = s.options.join('|');
    if (s.options.length === optionLists.length && !known.has(key)) {
      known.set(key, s);
    }
  });

  const combos = cartesianProduct(optionLists);
  const labels = variants.map((v) => v.name);

  return combos.map((options) => {
    const key = options.join('|');
    const existing = known.get(key);
    const label = options.map((opt, i) => `${labels[i] || ''}: ${opt}`).join(' / ');
    return {
      key: existing?.key || uid('sku'),
      label,
      options,
      price: existing?.price ?? '',
      stock: existing?.stock ?? '',
    };
  });
}

export default function VariantEditor({ variants, skus, onChange }: VariantEditorProps) {
  const [openVariant, setOpenVariant] = useState<string | null>(null);

  const updateVariants = (nextVariants: AdminVariant[]) => {
    const nextSkus = buildSkus(nextVariants, skus);
    onChange(nextVariants, nextSkus);
  };

  const addVariant = () => {
    const variant: AdminVariant = { key: uid('var'), name: '', options: [] };
    setOpenVariant(variant.key);
    updateVariants([...variants, variant]);
  };

  const removeVariant = (key: string) => {
    const next = variants.filter((v) => v.key !== key);
    updateVariants(next);
  };

  const updateVariant = (key: string, patch: Partial<AdminVariant>) => {
    const next = variants.map((v) => (v.key === key ? { ...v, ...patch } : v));
    updateVariants(next);
  };

  const updateSku = (key: string, patch: Partial<AdminSku>) => {
    const next = skus.map((s) => (s.key === key ? { ...s, ...patch } : s));
    onChange(variants, next);
  };

  const removeSku = (key: string) => {
    onChange(variants, skus.filter((s) => s.key !== key));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground-700 mb-0.5">
            Crie variantes para gerar combinações (SKUs)
          </p>
          <p className="text-xs text-foreground-500">
            Ex: Cor (Preto, Vermelho) e Tamanho (S, M, L). Cada combinação vira um SKU com preço e estoque próprios.
          </p>
        </div>
        <button
          type="button"
          onClick={addVariant}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-secondary-500 text-background-50 rounded-lg hover:bg-secondary-600 transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
        >
          <span className="w-4 h-4 flex items-center justify-center">
            <i className="ri-add-line"></i>
          </span>
          Adicionar variante
        </button>
      </div>

      {variants.length === 0 ? (
        <div className="text-center py-8 bg-background-100 rounded-lg">
          <span className="w-10 h-10 flex items-center justify-center mx-auto mb-2 rounded-full bg-background-50">
            <i className="ri-git-branch-line text-foreground-400 text-lg"></i>
          </span>
          <p className="text-xs text-foreground-400">
            Nenhuma variante definida. Use &quot;Adicionar variante&quot; para começar.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {variants.map((variant, vIdx) => (
            <div key={variant.key} className="border border-background-200/70 rounded-lg overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-background-100">
                <span className="text-xs font-semibold text-foreground-600 uppercase tracking-wide flex items-center gap-1.5">
                  <span className="w-4 h-4 flex items-center justify-center rounded bg-background-50">
                    <i className="ri-list-check-2 text-[10px]"></i>
                  </span>
                  Variante {vIdx + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setOpenVariant(openVariant === variant.key ? null : variant.key)}
                    className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-background-50 cursor-pointer"
                    title={openVariant === variant.key ? 'Recolher' : 'Expandir'}
                  >
                    <i className={`${openVariant === variant.key ? 'ri-arrow-up-s-line' : 'ri-arrow-down-s-line'} text-sm`}></i>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeVariant(variant.key)}
                    className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-accent-500 hover:bg-background-50 cursor-pointer"
                    title="Remover variante"
                  >
                    <i className="ri-delete-bin-line text-xs"></i>
                  </button>
                </div>
              </div>

              {openVariant === variant.key && (
                <div className="p-3 space-y-3">
                  <div>
                    <label className="block text-[10px] font-medium text-foreground-500 mb-1 uppercase tracking-wide">
                      Nome da variante
                    </label>
                    <input
                      type="text"
                      value={variant.name}
                      onChange={(e) => updateVariant(variant.key, { name: e.target.value })}
                      placeholder="Ex: Cor"
                      className="w-full px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-foreground-500 mb-1 uppercase tracking-wide">
                      Opções (separadas por vírgula)
                    </label>
                    <input
                      type="text"
                      value={variant.options.join(', ')}
                      onChange={(e) => updateVariant(variant.key, { options: splitOptions(e.target.value) })}
                      placeholder="Ex: Preto, Vermelho, Azul"
                      className="w-full px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
                    />
                    <p className="text-[10px] text-foreground-400 mt-1">
                      {variant.options.length > 0
                        ? `${variant.options.length} opção(ões): ${variant.options.join(', ')}`
                        : 'Nenhuma opção ainda'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Grade de SKUs */}
      {skus.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-semibold text-foreground-700 uppercase tracking-wide flex items-center gap-1.5">
              <span className="w-4 h-4 flex items-center justify-center">
                <i className="ri-barcode-line"></i>
              </span>
              Combinações (SKUs) — {skus.length}
            </h4>
            <span className="text-[10px] text-foreground-400">
              Defina preço e estoque de cada opção
            </span>
          </div>
          <div className="border border-background-200/70 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-background-100 text-left">
                    <th className="px-3 py-2 text-[10px] uppercase tracking-wide text-foreground-500 font-semibold whitespace-nowrap">Opção</th>
                    <th className="px-3 py-2 text-[10px] uppercase tracking-wide text-foreground-500 font-semibold whitespace-nowrap">Preço (R$)</th>
                    <th className="px-3 py-2 text-[10px] uppercase tracking-wide text-foreground-500 font-semibold whitespace-nowrap">Estoque</th>
                    <th className="px-3 py-2 w-8"></th>
                  </tr>
                </thead>
                <tbody>
                  {skus.map((sku) => (
                    <tr key={sku.key} className="border-t border-background-100">
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={sku.label}
                          onChange={(e) => updateSku(sku.key, { label: e.target.value })}
                          className="w-full min-w-[180px] px-2.5 py-1.5 text-xs bg-background-50 border border-background-200/70 rounded-md focus:outline-none focus:border-primary-400 text-foreground-800"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={sku.price}
                          onChange={(e) => updateSku(sku.key, { price: e.target.value })}
                          placeholder="0,00"
                          className="w-full min-w-[100px] px-2.5 py-1.5 text-xs bg-background-50 border border-background-200/70 rounded-md focus:outline-none focus:border-primary-400 text-foreground-800"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={sku.stock}
                          onChange={(e) => updateSku(sku.key, { stock: e.target.value })}
                          placeholder="0"
                          className="w-full min-w-[80px] px-2.5 py-1.5 text-xs bg-background-50 border border-background-200/70 rounded-md focus:outline-none focus:border-primary-400 text-foreground-800"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => removeSku(sku.key)}
                          className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-accent-500 cursor-pointer"
                          title="Remover SKU"
                        >
                          <i className="ri-close-line text-xs"></i>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {variants.length > 0 && skus.length === 0 && (
        <p className="text-xs text-accent-600">
          Preencha as opções das variantes para gerar as combinações de SKU.
        </p>
      )}
    </div>
  );
}