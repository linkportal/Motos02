import { useState, type FormEvent } from 'react';
import type { ProductCategory } from '@/types/product';
import { useBrand } from '@/hooks/useBrand';
import { useTaxProfiles } from '@/hooks/useTaxProfiles';
import { marginPercent, markupPercent } from '@/utils/costing';
import { BRANDS } from '@/config/brands';
import { callManageProducts } from './api';
import type { AdminCustomField, AdminProduct, BomItem, AdminVariant, AdminSku } from './types';
import BomEditor from './BomEditor';
import CustomFieldsEditor from './CustomFieldsEditor';
import ImageUploader from './ImageUploader';
import VariantEditor from './VariantEditor';

interface ProductFormProps {
  product: AdminProduct | null;
  categories: ProductCategory[];
  customFields: AdminCustomField[];
  onClose: () => void;
  onSaved: (savedId?: number) => void;
}

interface FormState {
  name: string;
  reference: string;
  store_code: string;
  category_id: string;
  status: string;
  description: string;
  currency: string;
  price: string;
  stock: string;
  operation_model: string;
  replenish_min_stock: string;
  tax_profile_id: string;
  discount_enabled: boolean;
  discount_price: string;
  weight_kg: string;
  length_cm: string;
  width_cm: string;
  height_cm: string;
  bom: BomItem[];
  media: string[];
  custom_values: Record<number, string>;
  variants: AdminVariant[];
  skus: AdminSku[];
}

const TABS = [
  { id: 'geral', label: 'Geral', icon: 'ri-file-edit-line' },
  { id: 'preco', label: 'Preço & Estoque', icon: 'ri-money-dollar-circle-line' },
  { id: 'variantes', label: 'Variantes', icon: 'ri-git-branch-line' },
  { id: 'logistica', label: 'Logística & Montagem', icon: 'ri-truck-line' },
  { id: 'imagens', label: 'Imagens', icon: 'ri-image-line' },
  { id: 'tecnica', label: 'Ficha Técnica', icon: 'ri-file-list-3-line' },
] as const;

type TabId = (typeof TABS)[number]['id'];

const STATUS_OPTIONS = [
  { value: 'active', label: 'Ativo' },
  { value: 'inactive', label: 'Inativo' },
  { value: 'draft', label: 'Rascunho' },
];

const OPERATION_MODEL_OPTIONS = [
  { value: 'dropshipping', label: 'Dropshipping' },
  { value: 'own_stock', label: 'Estoque Próprio' },
];

const inputClass =
  'w-full px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400';

const labelClass = 'block text-xs font-medium text-foreground-600 mb-1.5';

function initialState(product: AdminProduct | null): FormState {
  return {
    name: product?.name || '',
    reference: product?.reference || '',
    store_code: product?.store_code || '',
    category_id: product?.category_id ? String(product.category_id) : '',
    status: product?.status || 'draft',
    description: product?.description || '',
    currency: product?.currency || 'BRL',
    price: product?.price != null ? String(product.price) : '',
    stock: product?.stock != null ? String(product.stock) : '',
    operation_model: product?.operation_model || 'dropshipping',
    replenish_min_stock: product?.replenish_min_stock != null ? String(product.replenish_min_stock) : '',
    tax_profile_id: product?.tax_profile_id != null ? String(product.tax_profile_id) : '',
    discount_enabled: product?.discount_enabled || false,
    discount_price: product?.discount_price != null ? String(product.discount_price) : '',
    weight_kg: product?.weight_kg != null ? String(product.weight_kg) : '',
    length_cm: product?.length_cm != null ? String(product.length_cm) : '',
    width_cm: product?.width_cm != null ? String(product.width_cm) : '',
    height_cm: product?.height_cm != null ? String(product.height_cm) : '',
    bom: product?.bom?.length ? product.bom : [],
    media: (product?.media || []).map((m) => m.url),
    custom_values: product?.custom_values || {},
    variants: product?.variants || [],
    skus: product?.skus || [],
  };
}

export default function ProductForm({ product, categories, customFields, onClose, onSaved }: ProductFormProps) {
  const { brand } = useBrand();
  const { profiles: taxProfiles } = useTaxProfiles();
  const [tab, setTab] = useState<TabId>('geral');
  const [form, setForm] = useState<FormState>(() => {
    const init = initialState(product);
    // Produto novo: usa a loja selecionada no painel; edição: mantém a plataforma original
    return { ...init, store_code: init.store_code || brand };
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  const cubageM3 = (() => {
    const l = Number(form.length_cm) || 0;
    const w = Number(form.width_cm) || 0;
    const h = Number(form.height_cm) || 0;
    if (l && w && h) return (l * w * h) / 1_000_000;
    return null;
  })();

  const salePrice = Number(form.price) || 0;
  const realCost = Number(product?.cost_price) || 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim()) {
      setError('Informe o nome do produto.');
      setTab('geral');
      return;
    }

    setSaving(true);

    const productPayload = {
      name: form.name.trim(),
      reference: form.reference.trim() || null,
      category_id: form.category_id ? Number(form.category_id) : null,
      status: form.status,
      description: form.description,
      currency: form.currency || 'BRL',
      price: form.price === '' ? 0 : Number(form.price),
      stock: form.stock === '' ? null : Number(form.stock),
      operation_model: form.operation_model || 'dropshipping',
      replenish_min_stock: form.replenish_min_stock === '' ? null : Number(form.replenish_min_stock),
      tax_profile_id: form.tax_profile_id === '' ? null : Number(form.tax_profile_id),
      discount_enabled: form.discount_enabled,
      discount_price: form.discount_price === '' ? null : Number(form.discount_price),
      weight_kg: form.weight_kg === '' ? null : Number(form.weight_kg),
      length_cm: form.length_cm === '' ? null : Number(form.length_cm),
      width_cm: form.width_cm === '' ? null : Number(form.width_cm),
      height_cm: form.height_cm === '' ? null : Number(form.height_cm),
      bom: form.bom
        .filter((r) => r.name.trim())
        .map((r) => ({
          name: r.name.trim(),
          reference: r.reference.trim(),
          quantity: Number(r.quantity) || 1,
          unit_cost: r.unit_cost === null || r.unit_cost === undefined ? null : Number(r.unit_cost),
          notes: r.notes.trim(),
        })),
      media: form.media
        .map((url) => url.trim())
        .filter(Boolean)
        .map((url) => ({ url, type: 'image' })),
    };

    const customValuesPayload = customFields.map((f) => ({
      field_id: f.id,
      value: form.custom_values[f.id] || '',
    }));

    const result = await callManageProducts({
      action: product ? 'update_product' : 'create_product',
      id: product?.id,
      product: productPayload,
      custom_values: customValuesPayload,
      variants: form.variants
        .filter((v) => v.name.trim())
        .map((v) => ({
          name: v.name.trim(),
          options: v.options.filter((o) => o.trim()),
        })),
      skus: form.skus
        .filter((s) => s.label.trim())
        .map((s) => ({
          label: s.label.trim(),
          options: s.options,
          price: s.price === '' ? null : Number(s.price),
          stock: s.stock === '' ? null : Number(s.stock),
        })),
      store_code: form.store_code || brand,
    });

    if (!result.ok) {
      setError(result.error || 'Erro ao salvar produto.');
      setSaving(false);
      return;
    }

    onSaved(result.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 md:p-6">
      <div className="bg-background-50 w-full max-w-3xl rounded-xl my-4">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-background-200/70">
          <div>
            <h2 className="font-heading font-semibold text-foreground-900">
              {product ? 'Editar Produto' : 'Novo Produto'}
            </h2>
            <p className="text-xs text-foreground-400 mt-0.5">
              {product ? `ID ${product.id} — preencha os campos e salve` : 'Preencha os dados do produto'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"
          >
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-4 flex gap-1 border-b border-background-200/70 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-t-lg border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'border-primary-500 text-primary-700'
                  : 'border-transparent text-foreground-500 hover:text-foreground-800'
              }`}
            >
              <span className="w-4 h-4 flex items-center justify-center">
                <i className={t.icon}></i>
              </span>
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-5 max-h-[65vh] overflow-y-auto space-y-5">
          {error && (
            <div className="bg-accent-50 border border-accent-200 rounded-lg p-3 text-xs text-accent-700">
              {error}
            </div>
          )}

          {tab === 'geral' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Nome do Produto *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => set('name', e.target.value)}
                    className={inputClass}
                    placeholder="Ex: Volt R1"
                  />
                </div>
                <div>
                  <label className={labelClass}>Referência / Código</label>
                  <input
                    type="text"
                    value={form.reference}
                    onChange={(e) => set('reference', e.target.value)}
                    className={inputClass}
                    placeholder="Ex: VOLT-R1-2024"
                  />
                  <p className="text-[10px] text-foreground-400 mt-1">
                    Código interno do produto (opcional). Usado para identificar o item no controle de estoque.
                  </p>
                </div>
              </div>
              <div>
                <label className={labelClass}>Departamento</label>
                <select
                  value={form.store_code}
                  onChange={(e) => set('store_code', e.target.value)}
                  className={`${inputClass} cursor-pointer`}
                >
                  {BRANDS.map((b) => (
                    <option key={b.key} value={b.key}>{b.name}</option>
                  ))}
                </select>
                <p className="text-[10px] text-foreground-400 mt-1">
                  A loja onde este produto aparece. Alterar aqui move o produto para outro departamento.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Categoria</label>
                  <select
                    value={form.category_id}
                    onChange={(e) => set('category_id', e.target.value)}
                    className={`${inputClass} cursor-pointer`}
                  >
                    <option value="">Sem categoria</option>
                    {categories.map((c) => (
                      <option key={c.id} value={String(c.id)}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Status (ativo/inativo)</label>
                  <select
                    value={form.status}
                    onChange={(e) => set('status', e.target.value)}
                    className={`${inputClass} cursor-pointer`}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                  <p className="text-[10px] text-foreground-400 mt-1">
                    Apenas produtos &quot;Ativos&quot; aparecem na loja.
                  </p>
                </div>
                <div>
                  <label className={labelClass}>Modelo de Operação</label>
                  <select
                    value={form.operation_model}
                    onChange={(e) => set('operation_model', e.target.value)}
                    className={`${inputClass} cursor-pointer`}
                  >
                    {OPERATION_MODEL_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <p className="text-[10px] text-foreground-400 mt-1">
                    <strong className="text-foreground-600">Dropshipping:</strong> fornecedor envia direto ao cliente.{' '}
                    <strong className="text-foreground-600">Estoque Próprio:</strong> você estoca e entrega; na venda o
                    estoque baixa e o sistema repõe do fornecedor.
                  </p>
                </div>
              </div>
              <div>
                <label className={labelClass}>Descrição</label>
                <textarea
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  rows={4}
                  maxLength={500}
                  className={`${inputClass} resize-none`}
                  placeholder="Descreva o produto..."
                />
                <p className="text-[10px] text-foreground-400 mt-1">{form.description.length}/500</p>
              </div>
            </div>
          )}

          {tab === 'preco' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Preço de Venda (R$) *</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.price}
                    onChange={(e) => set('price', e.target.value)}
                    className={inputClass}
                    placeholder="0,00"
                  />
                </div>
                <div>
                  <label className={labelClass}>Estoque</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={form.stock}
                    onChange={(e) => set('stock', e.target.value)}
                    className={inputClass}
                    placeholder="0"
                  />
                </div>
              </div>
              {form.operation_model === 'own_stock' && (
                <div className="p-3 bg-secondary-50 rounded-lg border border-secondary-200/70">
                  <label className={`${labelClass} text-secondary-800`}>Estoque mínimo (reposição automática)</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={form.replenish_min_stock}
                    onChange={(e) => set('replenish_min_stock', e.target.value)}
                    className={inputClass}
                    placeholder="Ex: 3"
                  />
                  <p className="text-[10px] text-secondary-700 mt-1">
                    Quando o estoque cair abaixo desse mínimo após uma venda, o sistema gera automaticamente a OC de
                    reposição ao fornecedor primário (enviada se houver saldo no caixa/bancos, senão fica rascunho).
                  </p>
                </div>
              )}
              <div className="flex items-center gap-3 bg-background-100 rounded-lg p-3">
                <input
                  type="checkbox"
                  id="discount_enabled"
                  checked={form.discount_enabled}
                  onChange={(e) => set('discount_enabled', e.target.checked)}
                  className="w-4 h-4 accent-primary-500 cursor-pointer"
                />
                <label htmlFor="discount_enabled" className="text-sm text-foreground-700 cursor-pointer">
                  Habilitar preço promocional
                </label>
              </div>
              {form.discount_enabled && (
                <div>
                  <label className={labelClass}>Preço Promocional (R$)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.discount_price}
                    onChange={(e) => set('discount_price', e.target.value)}
                    className={inputClass}
                    placeholder="0,00"
                  />
                  <p className="text-[10px] text-foreground-400 mt-1">
                    Se informado e menor que o preço, a loja exibe o preço promocional em destaque.
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-background-200/70">
                <label className={labelClass}>Perfil Fiscal (imposto de venda)</label>
                <select
                  value={form.tax_profile_id}
                  onChange={(e) => set('tax_profile_id', e.target.value)}
                  className={`${inputClass} cursor-pointer`}
                >
                  <option value="">Sem perfil fiscal</option>
                  {taxProfiles.map((tp) => (
                    <option key={tp.id} value={String(tp.id)}>
                      {tp.name} {tp.regime === 'importado' ? '(Importado)' : '(Nacional)'}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-foreground-400 mt-1">
                  Define NCM, CST, ICMS, IPI, PIS/COFINS e ISS usados na venda deste produto.
                </p>
              </div>

              {realCost > 0 && (
                <div className="px-3 py-3 rounded-lg bg-secondary-50 border border-secondary-200/70 space-y-2 text-sm">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-secondary-800">
                    <span className="w-4 h-4 flex items-center justify-center"><i className="ri-scales-3-line"></i></span>
                    Custo real (custo médio das entradas)
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-foreground-600">Custo por unidade</span>
                    <span className="font-medium text-foreground-800">{realCost.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                  </div>
                  {salePrice > 0 && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-foreground-600">Margem sobre a venda</span>
                        <span className={`font-medium ${marginPercent(salePrice, realCost) >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                          {marginPercent(salePrice, realCost).toFixed(1)}%
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-foreground-600">Markup sobre o custo</span>
                        <span className="text-foreground-800">{markupPercent(salePrice, realCost).toFixed(1)}%</span>
                      </div>
                    </>
                  )}
                  <p className="text-[10px] text-secondary-500 pt-1 border-t border-secondary-200/70">
                    Atualizado automaticamente ao receber Ordens de Compra / Importações.
                  </p>
                </div>
              )}
            </div>
          )}

          {tab === 'variantes' && (
            <div>
              <VariantEditor
                variants={form.variants}
                skus={form.skus}
                onChange={(variants, skus) => {
                  set('variants', variants);
                  set('skus', skus);
                }}
              />
              {form.skus.length > 0 && (
                <div className="mt-4 p-3 bg-secondary-50 rounded-lg text-xs text-secondary-800">
                  <p className="font-medium mb-0.5 flex items-center gap-1.5">
                    <span className="w-4 h-4 flex items-center justify-center">
                      <i className="ri-information-line text-[10px]"></i>
                    </span>
                    Dica de preço por variante
                  </p>
                  <p>
                    Quando houver variantes com preço próprio, o preço da variante é usado no lugar do preço
                    base no checkout. Deixe o preço base para servir de referência.
                  </p>
                </div>
              )}
            </div>
          )}

          {tab === 'logistica' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Peso (kg)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.weight_kg}
                    onChange={(e) => set('weight_kg', e.target.value)}
                    className={inputClass}
                    placeholder="Ex: 118"
                  />
                  <p className="text-[10px] text-foreground-400 mt-1">
                    Usado no cálculo de frete do checkout.
                  </p>
                </div>
                <div>
                  <label className={labelClass}>Cubagem</label>
                  <div className="px-3 py-2 text-sm text-foreground-600 bg-background-100 rounded-lg">
                    {cubageM3 ? `${cubageM3.toFixed(2)} m³` : 'Informe as dimensões abaixo'}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Comprimento (cm)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={form.length_cm}
                    onChange={(e) => set('length_cm', e.target.value)}
                    className={inputClass}
                    placeholder="Ex: 195"
                  />
                </div>
                <div>
                  <label className={labelClass}>Largura (cm)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={form.width_cm}
                    onChange={(e) => set('width_cm', e.target.value)}
                    className={inputClass}
                    placeholder="Ex: 75"
                  />
                </div>
                <div>
                  <label className={labelClass}>Altura (cm)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={form.height_cm}
                    onChange={(e) => set('height_cm', e.target.value)}
                    className={inputClass}
                    placeholder="Ex: 112"
                  />
                </div>
              </div>
              <div className="pt-4 border-t border-background-200/70">
                <BomEditor bom={form.bom} onChange={(bom) => set('bom', bom)} />
              </div>
            </div>
          )}

          {tab === 'imagens' && (
            <ImageUploader
              value={form.media}
              onChange={(media) => set('media', media)}
              productName={form.name.trim() || undefined}
            />
          )}

          {tab === 'tecnica' && (
            <CustomFieldsEditor
              fields={customFields}
              values={form.custom_values}
              onChange={(fieldId, value) => set('custom_values', { ...form.custom_values, [fieldId]: value })}
            />
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-background-200/70">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              {saving ? (
                <>
                  <span className="w-4 h-4 flex items-center justify-center animate-spin">
                    <i className="ri-loader-4-line"></i>
                  </span>
                  Salvando...
                </>
              ) : (
                <>
                  <span className="w-4 h-4 flex items-center justify-center">
                    <i className="ri-check-line"></i>
                  </span>
                  {product ? 'Salvar Alterações' : 'Criar Produto'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}