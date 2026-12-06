import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell, { type SectionView } from '@/components/feature/SectionShell';
import { useCosting } from '@/hooks/useCosting';
import { useProductSiteSync } from '@/hooks/useProductSiteSync';
import CostingDashboard from './components/CostingDashboard';
import ValuationGrid from './components/ValuationGrid';
import { LayersGrid, ClosingsGrid, RevaluationsGrid, MovementsGrid } from './components/CostingSimpleGrids';
import RevaluationModal from './components/RevaluationModal';

type GridTab = 'valuation' | 'layers' | 'closings' | 'revaluations' | 'movements';

const TABS: { key: GridTab; label: string; icon: string }[] = [
  { key: 'valuation', label: 'Valorização', icon: 'ri-wallet-3-line' },
  { key: 'layers', label: 'Camadas FIFO', icon: 'ri-stack-line' },
  { key: 'closings', label: 'Fechamentos', icon: 'ri-lock-2-line' },
  { key: 'revaluations', label: 'Reavaliações', icon: 'ri-refresh-line' },
  { key: 'movements', label: 'Movimentações', icon: 'ri-swap-line' },
];

function currentPeriod(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function AdminCosting() {
  const costing = useCosting();
  const siteSync = useProductSiteSync();
  const [searchParams, setSearchParams] = useSearchParams();
  const view: SectionView = searchParams.get('view') === 'grid' ? 'grid' : 'dashboard';
  const [tab, setTab] = useState<GridTab>('valuation');
  const [revalOpen, setRevalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const setView = (v: SectionView) => {
    setSearchParams(v === 'grid' ? { view: 'grid' } : {});
  };

  const handleSaveCost = async (
    productId: number,
    costPrice: number,
    costMethod: string,
    opts?: { markup?: number | null; applyPrice?: boolean }
  ) => {
    setSaving(true);
    const res = await costing.updateProductCost(productId, costPrice, costMethod, opts);
    setSaving(false);
    if (res.ok && opts?.applyPrice) {
      await siteSync.syncToSite(productId, res.price ?? null);
    }
    return res;
  };

  const handleCloseMonth = async () => {
    setStatusMsg(null);
    const period = currentPeriod();
    const res = await costing.runClosing(period, 'moving_average');
    setStatusMsg(res.ok
      ? { type: 'success', text: `Fechamento de ${period} registrado com sucesso!` }
      : { type: 'error', text: res.error || 'Erro ao registrar fechamento.' });
  };

  const gridView = useMemo(
    () => (
      <div className="space-y-4">
        {tab === 'valuation' && (
          <ValuationGrid
            products={costing.products}
            movements={costing.movements}
            loading={costing.loading}
            saving={saving}
            onSave={handleSaveCost}
          />
        )}
        {tab === 'layers' && <LayersGrid layers={costing.layers} loading={costing.loading} />}
        {tab === 'closings' && <ClosingsGrid closings={costing.closings} loading={costing.loading} />}
        {tab === 'revaluations' && <RevaluationsGrid revaluations={costing.revaluations} loading={costing.loading} />}
        {tab === 'movements' && <MovementsGrid movements={costing.movements} loading={costing.loading} />}
      </div>
    ),
    [tab, costing, saving]
  );

  return (
    <AdminLayout>
      <SectionShell
        title="Custeio & Valorização"
        subtitle="Custo real dos produtos, valorização do estoque, camadas FIFO, reavaliação e fechamento mensal (conceitos do Odoo)"
        view={view}
        actions={
          view === 'grid' ? (
            <button
              onClick={() => setRevalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-background-200/70 text-foreground-700 text-sm font-semibold rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-refresh-line"></i></span>
              Nova reavaliação
            </button>
          ) : undefined
        }
        dashboard={
          <CostingDashboard
            costing={costing}
            onOpenGrid={() => setView('grid')}
            onCloseMonth={handleCloseMonth}
            onOpenRevaluation={() => setRevalOpen(true)}
          />
        }
        grid={
          <div className="space-y-4">
            <div className="inline-flex items-center gap-1 flex-wrap bg-background-100 rounded-full p-1 w-fit">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    tab === t.key ? 'bg-background-50 text-primary-700' : 'text-foreground-500 hover:text-foreground-700'
                  }`}
                >
                  <span className="w-4 h-4 flex items-center justify-center"><i className={t.icon}></i></span>
                  {t.label}
                </button>
              ))}
            </div>
            {gridView}
          </div>
        }
      />

      {statusMsg && (
        <div className="px-4 md:px-6 max-w-7xl">
          <div className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
            statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
          }`}>
            <span className="w-4 h-4 flex items-center justify-center">
              <i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i>
            </span>
            {statusMsg.text}
            <button onClick={() => setStatusMsg(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer"><i className="ri-close-line"></i></button>
          </div>
        </div>
      )}

      {costing.error && (
        <div className="px-4 md:px-6 max-w-7xl">
          <div className="mb-4 px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
            {costing.error}
            <button onClick={costing.reload} className="ml-auto px-3 py-1 bg-red-600 text-white text-xs rounded-md cursor-pointer whitespace-nowrap">Tentar Novamente</button>
          </div>
        </div>
      )}

      {revalOpen && (
        <RevaluationModal
          onClose={() => setRevalOpen(false)}
          onApply={(input) => costing.applyRevaluation(input)}
        />
      )}
    </AdminLayout>
  );
}