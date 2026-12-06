import type { B2BCustomer, B2BPriceItem } from '@/hooks/useB2B';

interface B2BDashboardProps {
  customers: B2BCustomer[];
  priceItems: B2BPriceItem[];
  loading: boolean;
  onOpenCustomer: (c: B2BCustomer) => void;
}

function fmtBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

interface KpiCardProps {
  label: string;
  value: string;
  hint: string;
  icon: string;
  tone: 'primary' | 'accent' | 'secondary' | 'muted';
}

function KpiCard({ label, value, hint, icon, tone }: KpiCardProps) {
  const tones: Record<string, string> = {
    primary: 'bg-primary-100 text-primary-700',
    accent: 'bg-accent-100 text-accent-600',
    secondary: 'bg-secondary-100 text-secondary-700',
    muted: 'bg-background-200 text-foreground-500',
  };
  return (
    <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
      <div className="flex items-center gap-3">
        <span className={`w-10 h-10 flex items-center justify-center rounded-lg ${tones[tone]}`}>
          <i className={`${icon} text-base`}></i>
        </span>
        <div className="min-w-0">
          <p className="text-[11px] text-foreground-500 whitespace-nowrap">{label}</p>
          <p className="font-heading font-bold text-xl text-foreground-900 leading-tight whitespace-nowrap">{value}</p>
        </div>
      </div>
      <p className="text-[10px] text-foreground-400 mt-2">{hint}</p>
    </div>
  );
}

export default function B2BDashboard({ customers, priceItems, loading, onOpenCustomer }: B2BDashboardProps) {
  const activeCustomers = customers.filter((c) => c.status === 'active');
  const pendingCustomers = customers.filter((c) => c.status === 'pending');

  const itemsByCustomer = new Map<number, number>();
  for (const p of priceItems) {
    itemsByCustomer.set(p.customer_id, (itemsByCustomer.get(p.customer_id) || 0) + 1);
  }

  const customersWithoutTable = activeCustomers.filter((c) => !itemsByCustomer.get(c.id));
  const customersNoContact = customers.filter((c) => !c.email && !c.phone);
  const avgDiscount = priceItems.length > 0
    ? priceItems.reduce((s, p) => s + p.discount_percentage, 0) / priceItems.length
    : 0;

  if (loading) {
    return (
      <div className="py-16 text-center">
        <span className="w-9 h-9 flex items-center justify-center mx-auto mb-2">
          <i className="ri-loader-4-line text-xl text-foreground-400 animate-spin"></i>
        </span>
        <p className="text-sm text-foreground-500">Carregando clientes atacadistas...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Clientes ativos" value={String(activeCustomers.length)} hint={`${customers.length} cadastrados no total`} icon="ri-building-2-line" tone="primary" />
        <KpiCard label="Itens negociados" value={String(priceItems.length)} hint="Preços acordados por cliente" icon="ri-price-tag-3-line" tone="secondary" />
        <KpiCard label="Desconto médio" value={`${avgDiscount.toFixed(1)}%`} hint="Média das condições negociadas" icon="ri-percent-line" tone="accent" />
        <KpiCard label="Aguardando análise" value={String(pendingCustomers.length)} hint="Cadastros pendentes de crédito" icon="ri-time-line" tone="muted" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Clientes sem tabela de preço */}
        <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-background-200/70 bg-accent-50">
            <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-accent-100 text-accent-600">
              <i className="ri-alert-line text-sm"></i>
            </span>
            <div>
              <p className="font-heading font-semibold text-sm text-foreground-900">Clientes sem tabela de preço</p>
              <p className="text-[11px] text-foreground-500">{customersWithoutTable.length} cliente(s) ativo(s) sem condição negociada</p>
            </div>
          </div>
          <div className="divide-y divide-background-100 max-h-80 overflow-y-auto">
            {customersWithoutTable.length === 0 ? (
              <p className="text-xs text-foreground-400 px-4 py-6 text-center">Todos os clientes ativos têm tabela de preço.</p>
            ) : (
              customersWithoutTable.map((c) => (
                <button
                  key={c.id}
                  onClick={() => onOpenCustomer(c)}
                  className="w-full text-left px-4 py-3 hover:bg-background-100/60 transition-colors cursor-pointer flex items-center gap-3"
                >
                  <span className="w-7 h-7 flex items-center justify-center rounded-md bg-accent-100 text-accent-600 flex-shrink-0">
                    <i className="ri-building-2-line text-xs"></i>
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground-800 truncate">{c.name}</p>
                    <p className="text-[10px] text-foreground-400 truncate">{[c.city, c.state].filter(Boolean).join(' · ') || 'Sem localização'}</p>
                  </div>
                  <i className="ri-arrow-right-line text-foreground-400"></i>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Clientes sem contato */}
        <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-background-200/70 bg-secondary-50">
            <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-secondary-100 text-secondary-700">
              <i className="ri-contacts-line text-sm"></i>
            </span>
            <div>
              <p className="font-heading font-semibold text-sm text-foreground-900">Cadastros pendentes / sem contato</p>
              <p className="text-[11px] text-foreground-500">Clientes sem e-mail e telefone para negociação</p>
            </div>
          </div>
          <div className="divide-y divide-background-100 max-h-80 overflow-y-auto">
            {customersNoContact.length === 0 && pendingCustomers.length === 0 ? (
              <p className="text-xs text-foreground-400 px-4 py-6 text-center">Nenhuma pendência de cadastro.</p>
            ) : (
              [...customersNoContact, ...pendingCustomers.filter((p) => !customersNoContact.some((n) => n.id === p.id))]
                .slice(0, 10)
                .map((c) => (
                  <button
                    key={c.id}
                    onClick={() => onOpenCustomer(c)}
                    className="w-full text-left px-4 py-3 hover:bg-background-100/60 transition-colors cursor-pointer flex items-center gap-3"
                  >
                    <span className="w-7 h-7 flex items-center justify-center rounded-md bg-secondary-100 text-secondary-700 flex-shrink-0">
                      <i className={c.status === 'pending' ? 'ri-time-line text-xs' : 'ri-error-warning-line text-xs'}></i>
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-foreground-800 truncate">{c.name}</p>
                      <p className="text-[10px] text-foreground-400 truncate">
                        {c.status === 'pending' ? 'Aguardando análise de crédito' : 'Sem e-mail e telefone'}
                      </p>
                    </div>
                    <i className="ri-arrow-right-line text-foreground-400"></i>
                  </button>
                ))
            )}
          </div>
        </div>
      </div>

      {/* Resumo por cliente */}
      <div className="bg-background-50 border border-background-200/70 rounded-lg overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-background-200/70 bg-primary-50">
          <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-primary-100 text-primary-700">
            <i className="ri-team-line text-sm"></i>
          </span>
          <p className="font-heading font-semibold text-sm text-foreground-900">Resumo por cliente</p>
        </div>
        <div className="divide-y divide-background-100">
          {customers.length === 0 ? (
            <p className="text-xs text-foreground-400 px-4 py-6 text-center">Nenhum cliente atacadista cadastrado.</p>
          ) : (
            customers.slice(0, 10).map((c) => (
              <div key={c.id} className="px-4 py-3 flex items-center gap-3">
                <span className="w-8 h-8 flex items-center justify-center rounded-md bg-primary-100 text-primary-700 flex-shrink-0">
                  <i className="ri-building-2-line text-sm"></i>
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-foreground-800 truncate">{c.name}</p>
                  <p className="text-[10px] text-foreground-400 truncate">
                    {c.payment_terms || 'Pagamento a combinar'}
                    {c.min_order_value > 0 ? ` · pedido mín. ${fmtBRL(c.min_order_value)}` : ''}
                  </p>
                </div>
                <span className="text-[10px] font-semibold text-secondary-700 bg-secondary-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                  {itemsByCustomer.get(c.id) || 0} itens
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}