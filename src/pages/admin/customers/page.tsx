import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import ChannelScopeBar from '@/components/feature/ChannelScopeBar';
import { useChannelScope } from '@/hooks/useChannelScope';
import { formatBRL } from '@/types/crm';
import {
  ORIGIN_LABELS,
  ORIGIN_STYLES,
  useUnifiedCustomers,
  type CustomerOrigin,
  type UnifiedCustomer,
} from '@/hooks/useCustomers';

const ORIGIN_LINK: Record<CustomerOrigin, string> = {
  loja: '/admin/orders?tab=customers',
  crm: '/admin/crm?view=grid',
  b2b: '/admin/b2b?view=grid',
};

const ORIGIN_ICON: Record<CustomerOrigin, string> = {
  loja: 'ri-store-2-line',
  crm: 'ri-contacts-book-line',
  b2b: 'ri-building-2-line',
};

function statusLabel(value: string): string {
  const v = (value || '').toLowerCase();
  if (!v || v === 'active') return 'ativo';
  if (v === 'inactive') return 'inativo';
  return v;
}

function fmtDate(value: string): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
}

export default function AdminCustomers() {
  const { customers, channelsInUse, countries, currencies, loading, error, refetch } = useUnifiedCustomers();
  // Aberto pelo painel do canal: já chega filtrado por ele.
  const scope = useChannelScope();

  const [originFilter, setOriginFilter] = useState<'all' | CustomerOrigin>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [currencyFilter, setCurrencyFilter] = useState<string>('all');

  const rows = useMemo(() => {
    const contactSet = new Set(scope.contactIds);
    return customers.filter((c) => {
        // Filtro de canal: só os contatos que foram importados por ELE.
        if (scope.channelId && (c.origin !== 'crm' || !contactSet.has(Number(c.sourceId)))) return false;
        if (originFilter !== 'all' && c.origin !== originFilter) return false;
        if (channelFilter === 'none' && c.channelKey) return false;
        if (channelFilter !== 'all' && channelFilter !== 'none' && c.channelKey !== channelFilter) return false;
        if (countryFilter !== 'all' && c.country !== countryFilter) return false;
        if (currencyFilter !== 'all' && c.currency !== currencyFilter) return false;
        return true;
      });
  }, [customers, originFilter, channelFilter, countryFilter, currencyFilter, scope.channelId, scope.contactIds]);

  const totals = useMemo(
    () => ({
      total: rows.length,
      loja: rows.filter((c) => c.origin === 'loja').length,
      crm: rows.filter((c) => c.origin === 'crm').length,
      b2b: rows.filter((c) => c.origin === 'b2b').length,
      noChannel: rows.filter((c) => !c.channelKey).length,
      revenue: rows.reduce((sum, c) => sum + c.orderTotal, 0),
    }),
    [rows]
  );

  const chipCls = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
      active ? 'bg-primary-500 text-background-50' : 'bg-background-100 text-foreground-600 hover:bg-background-200/70'
    }`;

  const selectCls =
    'px-3 py-1.5 text-xs bg-background-50 border border-background-200/70 rounded-md focus:outline-none focus:border-primary-400 text-foreground-800 cursor-pointer';

  const columns: GridColumn<UnifiedCustomer>[] = [
    {
      key: 'name',
      label: 'Cliente',
      width: 220,
      sortable: true,
      sortValue: (c) => c.name,
      render: (c) => (
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
            <i className="ri-user-line text-primary-600 text-xs"></i>
          </span>
          <span className="text-sm font-semibold text-foreground-800 whitespace-nowrap">{c.name}</span>
        </div>
      ),
    },
    {
      key: 'contact',
      label: 'Contato',
      width: 200,
      sortable: true,
      sortValue: (c) => c.email || c.phone || c.document || '',
      render: (c) => (
        <span className="text-foreground-600 whitespace-nowrap">
          {c.email || c.phone || c.document || 'sem contato'}
        </span>
      ),
    },
    {
      key: 'carrinho',
      label: 'Carrinho',
      width: 90,
      sortable: true,
      sortValue: (c) => (c.hasCart ? 1 : 0),
      render: (c) =>
        c.hasCart ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-accent-100 text-accent-700 whitespace-nowrap">
            Abandonado
          </span>
        ) : (
          <span className="text-foreground-300">—</span>
        ),
    },
    {
      key: 'origin',
      label: 'Origem',
      width: 100,
      sortable: true,
      sortValue: (c) => ORIGIN_LABELS[c.origin],
      render: (c) => (
        <Link
          to={ORIGIN_LINK[c.origin]}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap hover:underline ${ORIGIN_STYLES[c.origin]}`}
          title={`Cliente do módulo ${ORIGIN_LABELS[c.origin]} — abrir os filtros de lá`}
        >
          <span className="w-3 h-3 flex items-center justify-center">
            <i className={`${ORIGIN_ICON[c.origin]} text-[11px]`}></i>
          </span>
          {ORIGIN_LABELS[c.origin]}
        </Link>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      width: 90,
      sortable: true,
      sortValue: (c) => statusLabel(c.status),
      render: (c) => (
        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
          statusLabel(c.status) === 'ativo' ? 'bg-green-100 text-green-700' : 'bg-background-100 text-foreground-500'
        }`}>
          {statusLabel(c.status)}
        </span>
      ),
    },
    {
      key: 'channel',
      label: 'Canal',
      width: 160,
      sortable: true,
      sortValue: (c) => c.channelName,
      render: (c) =>
        c.channelKey ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-secondary-100 text-secondary-800 whitespace-nowrap">
            <span className="w-3 h-3 flex items-center justify-center"><i className="ri-store-2-line text-[11px]"></i></span>
            {c.channelName}
          </span>
        ) : (
          <span className="text-[11px] text-foreground-400 whitespace-nowrap">Sem canal</span>
        ),
    },
    {
      key: 'country',
      label: 'País',
      width: 110,
      sortable: true,
      sortValue: (c) => c.country,
      render: (c) => (
        <span className={`inline-flex px-1.5 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
          c.country === 'Brasil' ? 'bg-primary-100 text-primary-700' : 'bg-secondary-100 text-secondary-800'
        }`}>
          {c.country || 'Brasil'}
        </span>
      ),
    },
    {
      key: 'currency',
      label: 'Moeda',
      width: 80,
      sortable: true,
      sortValue: (c) => c.currency,
      render: (c) => <span className="text-foreground-600 whitespace-nowrap">{c.currency || 'BRL'}</span>,
    },
    {
      key: 'city',
      label: 'Localização',
      width: 140,
      sortable: true,
      sortValue: (c) => c.city,
      render: (c) => (
        <span className="text-foreground-600 whitespace-nowrap">
          {c.city ? `${c.city}${c.state ? `, ${c.state}` : ''}` : '—'}
        </span>
      ),
    },
    {
      key: 'orderCount',
      label: 'Pedidos',
      width: 90,
      align: 'right',
      sortable: true,
      sortValue: (c) => c.orderCount,
      render: (c) =>
        c.orderCount > 0 ? (
          <span className="text-sm font-semibold text-foreground-800 tabular-nums">{c.orderCount}</span>
        ) : (
          <span className="text-foreground-300">—</span>
        ),
    },
    {
      key: 'orderTotal',
      label: 'Total',
      width: 120,
      align: 'right',
      sortable: true,
      sortValue: (c) => c.orderTotal,
      render: (c) =>
        c.orderTotal > 0 ? (
          <span className="text-foreground-700 whitespace-nowrap tabular-nums">{formatBRL(c.orderTotal)}</span>
        ) : (
          <span className="text-foreground-300">—</span>
        ),
    },
    {
      key: 'createdAt',
      label: 'Cadastro',
      width: 100,
      sortable: true,
      sortValue: (c) => (c.createdAt ? new Date(c.createdAt).getTime() : 0),
      render: (c) => <span className="text-foreground-500 whitespace-nowrap">{fmtDate(c.createdAt)}</span>,
    },
  ];

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 max-w-[1400px]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">Clientes</h1>
            <p className="text-sm text-foreground-500">
              Um cadastro só com as três origens numa única tabela. As colunas <strong className="font-semibold text-foreground-700">Origem</strong> e{' '}
              <strong className="font-semibold text-foreground-700">Status</strong> dizem de onde o cliente veio (Loja, CRM ou B2B) — e cada origem
              tem a sua view com filtros próprios. Os totais ficam em Lembretes de Clientes.
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={refetch}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className={`w-4 h-4 flex items-center justify-center ${loading ? 'animate-spin' : ''}`}>
                <i className={loading ? 'ri-loader-4-line' : 'ri-refresh-line'}></i>
              </span>
              Atualizar
            </button>
            <Link
              to="/admin/clientes/lembretes"
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-alarm-line"></i></span>
              Lembretes
            </Link>
            <Link
              to="/admin/crm?view=grid"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
              Novo cliente
            </Link>
          </div>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2 px-3 py-2.5 rounded-lg text-sm bg-red-50 text-red-700 border border-red-200">
            <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
              <i className="ri-error-warning-line"></i>
            </span>
            <span className="flex-1 leading-relaxed">{error}</span>
            <button onClick={refetch} className="text-red-500 hover:text-red-700 cursor-pointer flex-shrink-0 whitespace-nowrap">
              Tentar novamente
            </button>
          </div>
        )}

        <ChannelScopeBar scope={scope} keys={['contacts']} />

        <Grid
          columns={columns}
          rows={rows}
          rowKey={(c) => c.key}
          showIndex={false}
          density="normal"
          loading={loading}
          searchable
          searchPlaceholder="Buscar por nome, e-mail, telefone, documento ou cidade..."
          searchKeys={(c) => [c.name, c.email, c.phone, c.document, c.city, c.state, c.channelName]}
          initialSort={{ key: 'name', direction: 'asc' }}
          emptyMessage="Nenhum cliente encontrado"
          emptyHint="Ajuste os filtros ou cadastre um cliente no CRM."
          filters={
            <>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-foreground-500 pr-1">
                <span className="w-4 h-4 flex items-center justify-center"><i className="ri-filter-3-line"></i></span>
                Views
              </span>
              <button type="button" className={chipCls(originFilter === 'all')} onClick={() => setOriginFilter('all')}>
                Todas
              </button>
              {(Object.keys(ORIGIN_LABELS) as CustomerOrigin[]).map((origin) => (
                <button
                  key={origin}
                  type="button"
                  className={chipCls(originFilter === origin)}
                  onClick={() => setOriginFilter(origin)}
                >
                  {ORIGIN_LABELS[origin]}
                </button>
              ))}

              <span className="w-px h-5 bg-background-200/70 mx-1"></span>

              <select value={channelFilter} onChange={(e) => setChannelFilter(e.target.value)} className={selectCls}>
                <option value="all">Todos os canais</option>
                <option value="none">Sem canal</option>
                {channelsInUse.map((c) => (
                  <option key={c.key} value={c.key}>{c.name}</option>
                ))}
              </select>

              <select value={countryFilter} onChange={(e) => setCountryFilter(e.target.value)} className={selectCls}>
                <option value="all">Todos os países</option>
                {countries.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <select value={currencyFilter} onChange={(e) => setCurrencyFilter(e.target.value)} className={selectCls}>
                <option value="all">Todas as moedas</option>
                {currencies.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </>
          }
          footer={
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{rows.length} {rows.length === 1 ? 'cliente' : 'clientes'}</span>
              <span className="text-foreground-300">|</span>
              <span>Loja {totals.loja}</span>
              <span className="text-foreground-300">|</span>
              <span>CRM {totals.crm}</span>
              <span className="text-foreground-300">|</span>
              <span>B2B {totals.b2b}</span>
              <span className="text-foreground-300">|</span>
              <span>Sem canal {totals.noChannel}</span>
              <span className="text-foreground-300">|</span>
              <span className="font-semibold text-foreground-600">Total {formatBRL(totals.revenue)}</span>
            </span>
          }
        />
      </div>
    </AdminLayout>
  );
}