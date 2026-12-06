import { useEffect, useState } from 'react';
import { usePurchaseOptions } from '@/hooks/usePurchaseOptions';
import {
  CURRENCY_OPTIONS,
  NO_CHANNEL_LABEL,
  channelIcon,
  loadPurchaseChannelMetas,
  type PurchaseChannelMeta,
} from '@/lib/purchaseChannels';

export interface SupplierFormData {
  name: string;
  country: string;
  platform: string;
  currency: string;
  channel_key: string;
  rating: number;
  logo: string;
  contact_email: string;
  contact_phone: string;
  website_url: string;
  notes: string;
  source_type: string;
  supplier_type: string;
}

/** Padrão de cadastro novo: Brasil, real (BRL) e sem canal. */
export const emptySupplierForm: SupplierFormData = {
  name: '',
  country: 'Brasil',
  platform: 'Direto',
  currency: 'BRL',
  channel_key: '',
  rating: 0,
  logo: '',
  contact_email: '',
  contact_phone: '',
  website_url: '',
  notes: '',
  source_type: 'dropshipping_china',
  supplier_type: '',
};

export const countryOptions = [
  'Brasil',
  'China',
  'EUA',
  'Hong Kong',
  'Índia',
  'Japão',
  'Coreia do Sul',
  'Alemanha',
  'Turquia',
  'Outro',
];

export const sourceTypeOptions = [
  { value: 'dropshipping_china', label: 'Dropshipping da China', hint: 'Fornecedor de e-commerce chinês (Alibaba, AliExpress, etc.)' },
  { value: 'importado', label: 'Importado (geral)', hint: 'Importação direta de outro país' },
  { value: 'nacional', label: 'Nacional (Brasil)', hint: 'Fornecedor ou fábrica nacional' },
];

export function sourceTypeLabel(value?: string | null): string {
  return sourceTypeOptions.find((o) => o.value === value)?.label || 'Não definido';
}

interface SupplierFormProps {
  value: SupplierFormData;
  onChange: (value: SupplierFormData) => void;
}

const inputCls =
  'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400';
const labelCls = 'block text-xs font-semibold text-foreground-700 mb-1.5';

export default function SupplierForm({ value, onChange }: SupplierFormProps) {
  const [channels, setChannels] = useState<PurchaseChannelMeta[]>([]);
  const { supplierTypes } = usePurchaseOptions();

  useEffect(() => {
    let alive = true;
    loadPurchaseChannelMetas()
      .then((list) => {
        if (alive) setChannels(list.filter((c) => c.kind === 'purchase' || c.kind === 'both'));
      })
      .catch(() => {
        if (alive) setChannels([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const update = <K extends keyof SupplierFormData>(field: K, v: SupplierFormData[K]) =>
    onChange({ ...value, [field]: v });

  const selectedChannel = channels.find((c) => c.id === value.channel_key) || null;

  /** Ao escolher o canal, país e moeda vêm dele — e continuam editáveis. */
  const handleChannelChange = (key: string) => {
    if (!key) {
      onChange({ ...value, channel_key: '', platform: 'Direto' });
      return;
    }
    const channel = channels.find((c) => c.id === key);
    if (!channel) {
      onChange({ ...value, channel_key: key });
      return;
    }
    onChange({
      ...value,
      channel_key: key,
      platform: channel.id === 'direto' ? 'Direto' : channel.name,
      country: channel.country || value.country,
      currency: channel.currency || value.currency,
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className={labelCls}>Nome do Fornecedor *</label>
        <input
          type="text"
          value={value.name}
          onChange={(e) => update('name', e.target.value)}
          placeholder="Ex: Green Power Motors Ltda."
          className={inputCls}
        />
      </div>

      <div>
        <label className={labelCls}>Canal deste fornecedor</label>
        <select
          value={value.channel_key}
          onChange={(e) => handleChannelChange(e.target.value)}
          className={`${inputCls} cursor-pointer`}
        >
          <option value="">{NO_CHANNEL_LABEL}</option>
          {channels.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <p className="text-[11px] text-foreground-400 mt-1.5">
          Um canal pode ter vários fornecedores. Fornecedor direto (fábrica que não usa canal)
          use o canal <strong className="font-semibold text-foreground-600">Direto</strong>.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelCls}>País *</label>
          <select value={value.country} onChange={(e) => update('country', e.target.value)} className={`${inputCls} cursor-pointer`}>
            {!countryOptions.includes(value.country) && value.country && (
              <option value={value.country}>{value.country}</option>
            )}
            {countryOptions.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls}>Moeda *</label>
          <select value={value.currency} onChange={(e) => update('currency', e.target.value)} className={`${inputCls} cursor-pointer`}>
            {!CURRENCY_OPTIONS.some((o) => o.value === value.currency) && value.currency && (
              <option value={value.currency}>{value.currency}</option>
            )}
            {CURRENCY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {selectedChannel ? (
        <div className="rounded-lg border border-background-200/70 bg-background-100/60 px-3 py-2.5">
          <p className="text-[11px] font-semibold text-foreground-700 flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 flex items-center justify-center text-primary-600">
              <i className={`${channelIcon(selectedChannel)} text-sm`}></i>
            </span>
            Herdado do canal: {selectedChannel.name}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-[11px] text-foreground-500">
            <span>País: <strong className="font-semibold text-foreground-700">{selectedChannel.country || '—'}</strong></span>
            <span>Moeda: <strong className="font-semibold text-foreground-700">{selectedChannel.currency}</strong></span>
            <span className="text-foreground-400">pode ajustar acima se este fornecedor for diferente</span>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-background-200/70 bg-background-100/60 px-3 py-2.5">
          <p className="text-[11px] text-foreground-500 flex items-start gap-1.5">
            <span className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0 mt-0.5 text-foreground-400">
              <i className="ri-information-line text-sm"></i>
            </span>
            Sem canal: o fornecedor veio do site/CRM ou é atendido direto. País e moeda são informados aqui,
            no cadastro. Padrão: Brasil / BRL.
          </p>
        </div>
      )}

      <div>
        <label className={labelCls}>Tipo de Fornecedor</label>
        <select
          value={value.supplier_type}
          onChange={(e) => update('supplier_type', e.target.value)}
          className={`${inputCls} cursor-pointer`}
        >
          <option value="">Não definido</option>
          {value.supplier_type && !supplierTypes.some((t) => t.value === value.supplier_type) && (
            <option value={value.supplier_type}>{value.supplier_type}</option>
          )}
          {supplierTypes.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
        <p className="text-[11px] text-foreground-400 mt-1">
          Fabricante, distribuidor, importador... A lista é editável em Configurações → Compras.
        </p>
      </div>

      <div>
        <label className={labelCls}>Origem do Fornecedor</label>
        <select value={value.source_type} onChange={(e) => update('source_type', e.target.value)} className={`${inputCls} cursor-pointer`}>
          {sourceTypeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <p className="text-[11px] text-foreground-400 mt-1">
          {sourceTypeOptions.find((o) => o.value === value.source_type)?.hint}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelCls}>Avaliação (0 a 5)</label>
          <input
            type="number"
            min="0"
            max="5"
            step="0.1"
            value={value.rating}
            onChange={(e) => update('rating', parseFloat(e.target.value) || 0)}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>URL do Logo</label>
          <input
            type="text"
            value={value.logo}
            onChange={(e) => update('logo', e.target.value)}
            placeholder="https://..."
            className={inputCls}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelCls}>Email de Contato</label>
          <input
            type="email"
            value={value.contact_email}
            onChange={(e) => update('contact_email', e.target.value)}
            placeholder="contato@exemplo.com"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Telefone</label>
          <input
            type="text"
            value={value.contact_phone}
            onChange={(e) => update('contact_phone', e.target.value)}
            placeholder="+55 11 99999-9999"
            className={inputCls}
          />
        </div>
      </div>

      <div>
        <label className={labelCls}>Site</label>
        <input
          type="text"
          value={value.website_url}
          onChange={(e) => update('website_url', e.target.value)}
          placeholder="https://www.exemplo.com"
          className={inputCls}
        />
      </div>

      <div>
        <label className={labelCls}>Observações</label>
        <textarea
          value={value.notes}
          onChange={(e) => update('notes', e.target.value)}
          placeholder="Notas internas sobre este fornecedor..."
          rows={3}
          className={`${inputCls} resize-none`}
        />
      </div>
    </div>
  );
}