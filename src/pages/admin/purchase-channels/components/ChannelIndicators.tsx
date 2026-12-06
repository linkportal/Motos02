import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { usePurchaseChannels } from '@/hooks/usePurchaseChannels';
import { useChannelSites } from '@/hooks/useChannelSites';

/**
 * TOTAIS DE CANAIS — o único quadro de resumo dos Canais.
 *
 * Aqui ficam juntos os números do cadastro do canal e os do acesso dele
 * (chave de API e assuntos). A grade de Canais fica 100% tabela.
 */
export default function ChannelIndicators() {
  const { channels, load } = usePurchaseChannels();
  const siteStore = useChannelSites();

  useEffect(() => {
    load();
    siteStore.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const total = channels.length;
    const active = channels.filter((c) => c.active).length;
    const sales = channels.filter((c) => c.kind === 'sales' || c.kind === 'both').length;
    const purchase = channels.filter((c) => c.kind === 'purchase' || c.kind === 'both').length;
    const suppliers = channels.reduce((s, c) => s + c.supplier_count, 0);
    const clients = channels.reduce((s, c) => s + (c.client_count || 0), 0);
    const noPlace = channels.filter((c) => !c.country || !c.currency);
    const noSupplier = channels.filter((c) => c.active && c.supplier_count === 0);

    const withKey = siteStore.sites.filter((s) => s.hasKey).length;
    const pending = siteStore.sites.filter((s) => s.affectedTables.length === 0).length;

    return {
      total,
      active,
      sales,
      purchase,
      suppliers,
      clients,
      noPlace,
      noSupplier,
      withKey,
      pending,
    };
  }, [channels, siteStore.sites]);

  const cards = [
    { label: 'Canais', value: stats.total, hint: `${stats.active} ativos`, icon: 'ri-store-2-line', accent: 'bg-primary-100 text-primary-700' },
    { label: 'De vendas', value: stats.sales, hint: 'onde a loja vende', icon: 'ri-shopping-bag-3-line', accent: 'bg-primary-100 text-primary-700' },
    { label: 'De compras', value: stats.purchase, hint: 'onde a loja compra', icon: 'ri-shopping-basket-2-line', accent: 'bg-secondary-100 text-secondary-700' },
    { label: 'Fornecedores', value: stats.suppliers, hint: 'ligados a um canal', icon: 'ri-team-line', accent: 'bg-accent-100 text-accent-700' },
    { label: 'Clientes', value: stats.clients, hint: 'ligados a um canal', icon: 'ri-user-star-line', accent: 'bg-secondary-100 text-secondary-700' },
    { label: 'Com chave', value: stats.withKey, hint: 'prontos para sincronizar', icon: 'ri-key-2-line', accent: 'bg-green-100 text-green-700' },
    { label: 'Assuntos pendentes', value: stats.pending, hint: stats.pending > 0 ? 'canais sem tabela afetada' : 'tudo definido', icon: 'ri-list-check-2', accent: 'bg-accent-100 text-accent-700' },
  ];

  return (
    <section className="mb-8">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-7 h-7 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center flex-shrink-0">
          <i className="ri-store-2-line text-sm"></i>
        </span>
        <div className="min-w-0">
          <h2 className="font-heading font-semibold text-foreground-900 text-sm">Totais de Canais</h2>
          <p className="text-[11px] text-foreground-400">O resumo de todos os canais: cadastro, acesso e assuntos.</p>
        </div>
        <Link
          to="/admin/channels"
          className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-primary-600 hover:text-primary-700 whitespace-nowrap cursor-pointer"
        >
          Abrir a tabela
          <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-arrow-right-line"></i></span>
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((card) => (
          <div key={card.label} className="bg-background-50 border border-background-200/70 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] uppercase tracking-wide text-foreground-400">{card.label}</p>
              <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${card.accent}`}>
                <i className={`${card.icon} text-sm`}></i>
              </span>
            </div>
            <p className="font-heading font-bold text-2xl text-foreground-900">{card.value}</p>
            <p className="text-[11px] text-foreground-500 mt-1">{card.hint}</p>
          </div>
        ))}
      </div>

      {(stats.noPlace.length > 0 || stats.noSupplier.length > 0) && (
        <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
            <p className="text-[11px] font-semibold text-foreground-500 mb-2 flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 flex items-center justify-center text-accent-600"><i className="ri-flag-line"></i></span>
              Canais sem país ou moeda ({stats.noPlace.length})
            </p>
            {stats.noPlace.length === 0 ? (
              <p className="text-xs text-foreground-400">Todos os canais têm país e moeda definidos.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {stats.noPlace.map((c) => (
                  <Link
                    key={c.id}
                    to="/admin/channels"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-accent-100 text-accent-800 hover:bg-accent-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
            <p className="text-[11px] font-semibold text-foreground-500 mb-2 flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 flex items-center justify-center text-accent-600"><i className="ri-alert-line"></i></span>
              Canais ativos sem fornecedor ({stats.noSupplier.length})
            </p>
            {stats.noSupplier.length === 0 ? (
              <p className="text-xs text-foreground-400">Todos os canais ativos têm fornecedor ligado.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {stats.noSupplier.map((c) => (
                  <Link
                    key={c.id}
                    to="/admin/suppliers?view=grid"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-background-100 text-foreground-600 hover:bg-background-200/70 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}