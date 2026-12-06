import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLayout from '@/components/feature/AdminLayout';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import PlatformBadge from '@/components/feature/PlatformBadge';
import { FallbackTransport } from '@/lib/db/transport/FallbackTransport';
import { extractErrorMessage } from '@/lib/db/utils';
import { useBrand } from '@/hooks/useBrand';
import { useChannelFilters } from '@/hooks/useChannelFilters';
import type { ProductCategory } from '@/types/product';

interface ChannelMeta {
  key: string;
  name: string;
  icon: string;
}

const CHANNELS: ChannelMeta[] = [
  { key: 'wix', name: 'Wix.com', icon: 'ri-windows-line' },
  { key: 'nuvemshop', name: 'Nuvemshop', icon: 'ri-shopping-bag-3-line' },
  { key: 'shopee', name: 'Shopee', icon: 'ri-shopping-bag-line' },
  { key: 'mercadolivre', name: 'Mercado Livre', icon: 'ri-store-2-line' },
];

function formatDateTime(iso?: string | null): string {
  if (!iso) return 'Nunca sincronizado';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminChannelFilters() {
  const { brand } = useBrand();
  const {
    lastSync,
    loading,
    saving,
    error,
    notice,
    setError,
    setNotice,
    load,
    isAllowed,
    toggleCell,
    setChannelAll,
    save,
  } = useChannelFilters();

  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [catsLoading, setCatsLoading] = useState(true);

  const loadCats = useCallback(async () => {
    setCatsLoading(true);
    try {
      const transport = new FallbackTransport();
      const rows = await transport.selectAll('product_categories', {
        order: 'sort_order',
        ascending: true,
      });
      const all = (rows || []) as ProductCategory[];
      setCategories(all.filter((c) => !c.store_code || c.store_code === brand));
    } catch (e) {
      setError(extractErrorMessage(e));
    } finally {
      setCatsLoading(false);
    }
  }, [brand, setError]);

  useEffect(() => {
    loadCats();
  }, [loadCats]);

  const catIds = useMemo(() => categories.map((c) => c.id), [categories]);

  const sums = useMemo(() => {
    const out: Record<string, { yes: number; no: number; total: number }> = {};
    for (const ch of CHANNELS) {
      let yes = 0;
      for (const c of categories) {
        if (isAllowed(ch.key, c.id)) yes++;
      }
      out[ch.key] = { yes, no: categories.length - yes, total: categories.length };
    }
    return out;
  }, [categories, isAllowed]);

  const columns: GridColumn<ProductCategory>[] = [
    {
      key: 'name',
      label: 'Categoria do produto',
      width: 280,
      sortable: true,
      sortValue: (c) => c.name,
      render: (c) => (
        <div className="flex items-center gap-2">
          <span className="text-foreground-900 font-medium">{c.name}</span>
          <PlatformBadge code={c.store_code} size="xs" />
        </div>
      ),
    },
    ...CHANNELS.map<GridColumn<ProductCategory>>((ch) => ({
      key: ch.key,
      label: ch.name,
      align: 'center',
      render: (c) => {
        const on = isAllowed(ch.key, c.id);
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleCell(ch.key, c.id);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              on
                ? 'bg-primary-100 text-primary-700 hover:bg-primary-200/70'
                : 'bg-background-100 text-foreground-400 hover:bg-background-200/70'
            }`}
            title={on ? 'Sincroniza neste canal (clique para desligar)' : 'Não sincroniza neste canal (clique para ligar)'}
          >
            <span className="w-3 h-3 flex items-center justify-center">
              <i className={on ? 'ri-checkbox-circle-fill text-[11px]' : 'ri-close-circle-line text-[11px]'}></i>
            </span>
            {on ? 'Sim' : 'Não'}
          </button>
        );
      },
    })),
  ];

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 max-w-6xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-6">
          <div>
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">
              Filtros de Sincronização
            </h1>
            <p className="text-sm text-foreground-500">
              Escolha quais categorias de produto entram em cada canal. Use <strong>Sim</strong> para sincronizar e{' '}
              <strong>Não</strong> para bloquear.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                CHANNELS.forEach((ch) => setChannelAll(ch.key, catIds, true));
              }}
              className="inline-flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-check-double-line"></i></span>
              Aprovar tudo
            </button>
            <button
              type="button"
              onClick={() => {
                CHANNELS.forEach((ch) => setChannelAll(ch.key, catIds, false));
              }}
              className="inline-flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-close-line"></i></span>
              Reprovar tudo
            </button>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className={`w-4 h-4 flex items-center justify-center ${loading ? 'animate-spin' : ''}`}>
                <i className={loading ? 'ri-loader-4-line' : 'ri-refresh-line'}></i>
              </span>
              Recarregar
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving || catsLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className={`w-4 h-4 flex items-center justify-center ${saving ? 'animate-spin' : ''}`}>
                <i className={saving ? 'ri-loader-4-line' : 'ri-save-line'}></i>
              </span>
              Salvar filtros
            </button>
          </div>
        </div>

        {(error || notice) && (
          <div
            className={`mb-5 flex items-start gap-2 px-3 py-2.5 rounded-lg text-sm ${
              error
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-green-50 text-green-700 border border-green-200'
            }`}
          >
            <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
              <i className={error ? 'ri-error-warning-line' : 'ri-checkbox-circle-line'}></i>
            </span>
            <span className="flex-1 leading-relaxed">{error || notice}</span>
            <button
              type="button"
              onClick={() => (error ? setError(null) : setNotice(null))}
              className="w-4 h-4 flex items-center justify-center flex-shrink-0 cursor-pointer opacity-70 hover:opacity-100"
              aria-label="Fechar"
            >
              <i className="ri-close-line"></i>
            </button>
          </div>
        )}

        {/* Resumo por canal: somas + última sincronização */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          {CHANNELS.map((ch) => {
            const s = sums[ch.key] || { yes: 0, no: 0, total: 0 };
            const connected = !!lastSync[ch.key];
            return (
              <div key={ch.key} className="bg-background-50 border border-background-200/70 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-8 h-8 rounded-lg bg-secondary-100 text-secondary-700 flex items-center justify-center flex-shrink-0">
                    <i className={ch.icon}></i>
                  </span>
                  <span className="font-heading font-semibold text-foreground-900 text-sm truncate">{ch.name}</span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-foreground-400">Aprovadas</p>
                    <p className="text-lg font-bold text-foreground-900">
                      {s.yes}
                      <span className="text-xs font-normal text-foreground-400"> / {s.total}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase tracking-wide text-foreground-400">Bloqueadas</p>
                    <p className={`text-lg font-bold ${s.no > 0 ? 'text-accent-600' : 'text-foreground-300'}`}>{s.no}</p>
                  </div>
                </div>
                <p className="mt-3 pt-3 border-t border-background-100 text-[11px] text-foreground-400 flex items-center gap-1.5">
                  <span className="w-3 h-3 flex items-center justify-center">
                    <i className={connected ? 'ri-time-line' : 'ri-history-line'}></i>
                  </span>
                  Última sinc.: {formatDateTime(lastSync[ch.key])}
                </p>
              </div>
            );
          })}
        </div>

        {catsLoading ? (
          <div className="text-center py-20">
            <span className="w-9 h-9 flex items-center justify-center mx-auto mb-3">
              <i className="ri-loader-4-line text-2xl text-foreground-400 animate-spin"></i>
            </span>
            <p className="text-sm text-foreground-500">Carregando categorias...</p>
          </div>
        ) : categories.length === 0 ? (
          <div className="bg-background-50 border border-background-200/70 rounded-xl py-16 text-center">
            <span className="w-12 h-12 mx-auto rounded-full flex items-center justify-center bg-background-100 text-foreground-400 mb-3">
              <i className="ri-price-tag-3-line text-2xl"></i>
            </span>
            <p className="font-heading font-semibold text-foreground-900 mb-1">Nenhuma categoria nesta loja</p>
            <p className="text-sm text-foreground-500">Cadastre categorias em Cadastros → Categorias.</p>
          </div>
        ) : (
          <Grid
            columns={columns}
            rows={categories}
            rowKey={(c) => c.id}
            density="compact"
            searchable
            searchPlaceholder="Buscar categoria..."
            searchKeys={(c) => [c.name]}
            initialSort={{ key: 'name', direction: 'asc' }}
            emptyMessage="Nenhuma categoria encontrada"
            footer={
              <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {CHANNELS.map((ch) => (
                  <span key={ch.key} className="inline-flex items-center gap-1">
                    <strong className="text-foreground-600">{ch.name}:</strong>
                    <span className="text-primary-600">{sums[ch.key]?.yes ?? 0} sim</span>
                    <span className="text-foreground-300">/</span>
                    <span className="text-accent-600">{sums[ch.key]?.no ?? 0} não</span>
                  </span>
                ))}
              </span>
            }
          />
        )}

        <div className="mt-5 px-4 py-3 rounded-lg bg-secondary-100/60 border border-secondary-200/70 flex items-start gap-2">
          <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5 text-secondary-700">
            <i className="ri-information-line"></i>
          </span>
          <p className="text-xs leading-relaxed text-secondary-800">
            Este filtro vale para os 4 canais acima (incluindo o Wix). O <strong>&quot;Enviar para o canal&quot;</strong> e a
            sincronização automática passam a enviar somente as categorias aprovadas. Categorias novas entram liberadas
            por padrão.
          </p>
        </div>
      </div>
    </AdminLayout>
  );
}