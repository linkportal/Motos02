import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import { ORIGIN_LABELS, ORIGIN_STYLES, useUnifiedCustomers, type CustomerOrigin } from '@/hooks/useCustomers';

/**
 * LEMBRETES DE CLIENTES — os totais e as pendências do cadastro único de
 * clientes. A tela de Clientes fica 100% tabela; todo resumo mora aqui.
 */
export default function AdminCustomerReminders() {
  const { customers, stats, loading, error, refetch } = useUnifiedCustomers();

  const cards = [
    { label: 'Clientes', value: stats.total, hint: `${stats.withOrders} já compraram`, accent: 'text-foreground-900' },
    { label: 'Da loja', value: stats.byOrigin.loja, hint: 'criaram conta no site', accent: 'text-primary-700' },
    { label: 'Do CRM', value: stats.byOrigin.crm, hint: 'contatos e leads', accent: 'text-secondary-700' },
    { label: 'Atacado', value: stats.byOrigin.b2b, hint: 'clientes B2B', accent: 'text-accent-700' },
    { label: 'Sem canal', value: stats.noChannel, hint: 'vieram do site ou do CRM', accent: stats.noChannel > 0 ? 'text-accent-700' : 'text-foreground-900' },
  ];

  const semContato = useMemo(
    () => customers.filter((c) => !c.email && !c.phone).slice(0, 8),
    [customers]
  );

  const semCanal = useMemo(
    () => customers.filter((c) => !c.channelKey).slice(0, 8),
    [customers]
  );

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 max-w-5xl">
        <div className="mb-6">
          <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">Lembretes de Clientes</h1>
          <p className="text-sm text-foreground-500">
            Os totais do cadastro único de clientes e o que falta completar. A tabela em si fica limpa, só com as colunas.
          </p>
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

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
          {cards.map((card) => (
            <div key={card.label} className="bg-background-50 border border-background-200/70 rounded-lg p-4">
              <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-1">{card.label}</p>
              <p className={`text-xl font-bold ${card.accent}`}>{card.value}</p>
              <p className="text-[10px] text-foreground-400 mt-0.5">{card.hint}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-7 h-7 rounded-lg bg-accent-100 text-accent-700 flex items-center justify-center flex-shrink-0">
                <i className="ri-store-2-line text-sm"></i>
              </span>
              <h2 className="font-heading font-semibold text-foreground-900 text-sm">Clientes sem canal</h2>
            </div>
            {loading ? (
              <p className="text-sm text-foreground-400 py-4">Carregando...</p>
            ) : semCanal.length === 0 ? (
              <p className="text-sm text-foreground-500 py-4">Todos os clientes estão ligados a um canal.</p>
            ) : (
              <div className="space-y-1.5">
                {semCanal.map((c) => (
                  <Link
                    key={c.key}
                    to="/admin/clientes"
                    className="flex items-center gap-2 p-2 rounded-lg hover:bg-background-100 transition-colors cursor-pointer"
                  >
                    <span className={`inline-flex px-1.5 py-0.5 rounded-full text-[9px] font-semibold whitespace-nowrap ${ORIGIN_STYLES[c.origin]}`}>
                      {ORIGIN_LABELS[c.origin]}
                    </span>
                    <span className="flex-1 min-w-0 text-sm text-foreground-700 truncate">{c.name}</span>
                    <span className="w-3.5 h-3.5 flex items-center justify-center text-foreground-300">
                      <i className="ri-arrow-right-s-line"></i>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-7 h-7 rounded-lg bg-accent-100 text-accent-700 flex items-center justify-center flex-shrink-0">
                <i className="ri-mail-line text-sm"></i>
              </span>
              <h2 className="font-heading font-semibold text-foreground-900 text-sm">Clientes sem contato</h2>
            </div>
            {loading ? (
              <p className="text-sm text-foreground-400 py-4">Carregando...</p>
            ) : semContato.length === 0 ? (
              <p className="text-sm text-foreground-500 py-4">Todos os clientes têm e-mail ou telefone.</p>
            ) : (
              <div className="space-y-1.5">
                {semContato.map((c) => (
                  <Link
                    key={c.key}
                    to="/admin/clientes"
                    className="flex items-center gap-2 p-2 rounded-lg hover:bg-background-100 transition-colors cursor-pointer"
                  >
                    <span className={`inline-flex px-1.5 py-0.5 rounded-full text-[9px] font-semibold whitespace-nowrap ${ORIGIN_STYLES[c.origin]}`}>
                      {ORIGIN_LABELS[c.origin]}
                    </span>
                    <span className="flex-1 min-w-0 text-sm text-foreground-700 truncate">{c.name}</span>
                    <span className="w-3.5 h-3.5 flex items-center justify-center text-foreground-300">
                      <i className="ri-arrow-right-s-line"></i>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {(Object.keys(ORIGIN_LABELS) as CustomerOrigin[]).map((origin) => (
            <Link
              key={origin}
              to="/admin/clientes"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${ORIGIN_STYLES[origin]} hover:opacity-80`}
            >
              View {ORIGIN_LABELS[origin]} na tabela
              <span className="w-3 h-3 flex items-center justify-center"><i className="ri-arrow-right-up-line"></i></span>
            </Link>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
}