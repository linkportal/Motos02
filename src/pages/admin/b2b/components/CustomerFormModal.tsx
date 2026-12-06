import { useEffect, useState } from 'react';
import type { B2BCustomer } from '@/hooks/useB2B';
import {
  CURRENCY_OPTIONS,
  NO_CHANNEL_LABEL,
  loadPurchaseChannelMetas,
  type PurchaseChannelMeta,
} from '@/lib/purchaseChannels';

interface CustomerFormModalProps {
  editing: B2BCustomer | null;
  saving: boolean;
  onClose: () => void;
  onSave: (data: Record<string, unknown>) => void;
}

const inputCls = 'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900';

const STATUSES: { value: string; label: string }[] = [
  { value: 'active', label: 'Ativo' },
  { value: 'pending', label: 'Aguardando análise' },
  { value: 'inactive', label: 'Inativo' },
];

export default function CustomerFormModal({ editing, saving, onClose, onSave }: CustomerFormModalProps) {
  const [name, setName] = useState(editing?.name || '');
  const [document, setDocument] = useState(editing?.document || '');
  const [contactName, setContactName] = useState(editing?.contact_name || '');
  const [email, setEmail] = useState(editing?.email || '');
  const [phone, setPhone] = useState(editing?.phone || '');
  const [city, setCity] = useState(editing?.city || '');
  const [state, setState] = useState(editing?.state || '');
  const [country, setCountry] = useState(editing?.country || 'Brasil');
  const [currency, setCurrency] = useState(editing?.currency || 'BRL');
  const [channelKey, setChannelKey] = useState(editing?.channel_key || '');
  const [channels, setChannels] = useState<PurchaseChannelMeta[]>([]);
  const [address, setAddress] = useState(editing?.address || '');
  const [paymentTerms, setPaymentTerms] = useState(editing?.payment_terms || '');
  const [creditLimit, setCreditLimit] = useState<number>(editing?.credit_limit ?? 0);
  const [minOrderValue, setMinOrderValue] = useState<number>(editing?.min_order_value ?? 0);
  const [status, setStatus] = useState(editing?.status || 'active');
  const [notes, setNotes] = useState(editing?.notes || '');
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadPurchaseChannelMetas()
      .then((list) => {
        if (alive) setChannels(list.filter((c) => c.kind === 'sales' || c.kind === 'both'));
      })
      .catch(() => {
        if (alive) setChannels([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  /** Escolher o canal traz país e moeda dele (continuam editáveis). */
  const handleChannelChange = (key: string) => {
    setChannelKey(key);
    const channel = channels.find((c) => c.id === key);
    if (!channel) return;
    if (channel.country) setCountry(channel.country);
    if (channel.currency) setCurrency(channel.currency);
  };

  const handleSave = () => {
    if (!name.trim()) {
      setErr('Informe o nome do cliente.');
      return;
    }
    setErr(null);
    onSave({
      id: editing?.id,
      name: name.trim(),
      document: document.trim(),
      contact_name: contactName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      city: city.trim(),
      state: state.trim(),
      country: country.trim(),
      currency,
      channel_key: channelKey,
      address: address.trim(),
      payment_terms: paymentTerms.trim(),
      credit_limit: creditLimit,
      min_order_value: minOrderValue,
      status,
      notes: notes.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-background-50 rounded-xl w-full max-w-2xl my-8 shadow-lg border border-background-200/70" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-semibold text-foreground-900 text-base flex items-center gap-2">
            <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-primary-100 text-primary-600">
              <i className="ri-building-2-line text-sm"></i>
            </span>
            {editing ? 'Editar cliente atacadista' : 'Novo cliente atacadista'}
          </h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {err && (
            <div className="px-3 py-2.5 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {err}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Razão social / Nome *</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Distribuidora Rodas do Sul LTDA" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">CNPJ / CPF</label>
              <input type="text" value={document} onChange={(e) => setDocument(e.target.value)} placeholder="00.000.000/0000-00" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Pessoa de contato</label>
              <input type="text" value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Nome do responsável" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">E-mail</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="comercial@empresa.com.br" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Telefone / WhatsApp</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+55 11 99999-9999" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Cidade</label>
              <input type="text" value={city} onChange={(e) => setCity(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">UF / Estado</label>
              <input type="text" value={state} onChange={(e) => setState(e.target.value)} placeholder="Ex: SP" className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Canal deste cliente</label>
              <select value={channelKey} onChange={(e) => handleChannelChange(e.target.value)} className={`${inputCls} cursor-pointer`}>
                <option value="">{NO_CHANNEL_LABEL}</option>
                {channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <p className="text-[11px] text-foreground-400 mt-1">Um canal pode ter vários clientes. Sem canal = cliente que veio do site ou do CRM.</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">País</label>
              <input type="text" value={country} onChange={(e) => setCountry(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Moeda</label>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={`${inputCls} cursor-pointer`}>
                {!CURRENCY_OPTIONS.some((o) => o.value === currency) && currency && (
                  <option value={currency}>{currency}</option>
                )}
                {CURRENCY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Endereço</label>
              <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rua, número, bairro" className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Condição de pagamento negociada</label>
              <input type="text" value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} placeholder="Ex: 28/56 dias ou À vista (PIX)" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Limite de crédito (R$)</label>
              <input type="number" min="0" step="0.01" value={creditLimit} onChange={(e) => setCreditLimit(Number(e.target.value) || 0)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Pedido mínimo (R$)</label>
              <input type="number" min="0" step="0.01" value={minOrderValue} onChange={(e) => setMinOrderValue(Number(e.target.value) || 0)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputCls} cursor-pointer`}>
                {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Observações</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={300} placeholder="Notas sobre esse cliente..." className={`${inputCls} resize-none`} />
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-background-200/70 flex items-center justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
            {saving ? 'Salvando...' : editing ? 'Atualizar' : 'Cadastrar'}
          </button>
        </div>
      </div>
    </div>
  );
}