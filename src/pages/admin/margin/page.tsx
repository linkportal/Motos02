import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell, { type SectionView } from '@/components/feature/SectionShell';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import { useCosting, type ValuationRow } from '@/hooks/useCosting';
import MarginDashboard from './components/MarginDashboard';

const brl = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number.isFinite(v) ? v : 0);

export default function AdminMargin() {
  const costing = useCosting();
  const [searchParams, setSearchParams] = useSearchParams();
  const view: SectionView = searchParams.get('view') === 'dashboard' ? 'dashboard' : 'grid';

  const setView = (v: SectionView) => {
    setSearchParams(v === 'grid' ? {} : { view: 'dashboard' });
  };

  const columns: GridColumn<ValuationRow>[] = useMemo(
    () => [
      { key: 'name', label: 'Produto', width: 280, sortable: true, sortValue: (r) => r.name, render: (r) => (
        <span className="font-medium text-foreground-800">{r.name}</span>
      ) },
      { key: 'category', label: 'Categoria', width: 150, sortable: true, sortValue: (r) => r.categoryName || '', render: (r) => (
        <span className="text-foreground-600">{r.categoryName || '—'}</span>
      ) },
      { key: 'cost', label: 'Custo', width: 120, align: 'right', sortable: true, sortValue: (r) => r.costPrice, render: (r) => (
        <span className="tabular-nums text-foreground-700">{brl(r.costPrice)}</span>
      ) },
      { key: 'price', label: 'Preço venda', width: 120, align: 'right', sortable: true, sortValue: (r) => r.price, render: (r) => (
        <span className="tabular-nums text-foreground-700">{brl(r.price)}</span>
      ) },
      { key: 'profit', label: 'Lucro un.', width: 120, align: 'right', sortable: true, sortValue: (r) => r.price - r.costPrice, render: (r) => (
        <span className={`tabular-nums font-medium ${r.price - r.costPrice < 0 ? 'text-red-600' : 'text-green-700'}`}>{brl(r.price - r.costPrice)}</span>
      ) },
      { key: 'margin', label: 'Margem', width: 100, align: 'right', sortable: true, sortValue: (r) => r.margin, render: (r) => (
        <span className={`tabular-nums font-semibold ${r.margin < 0 ? 'text-red-600' : 'text-green-700'}`}>{r.margin.toFixed(1)}%</span>
      ) },
      { key: 'stock', label: 'Estoque', width: 90, align: 'right', sortable: true, sortValue: (r) => r.stock, render: (r) => (
        <span className="tabular-nums text-foreground-600">{r.stock}</span>
      ) },
      { key: 'potential', label: 'Lucro potencial', width: 150, align: 'right', sortable: true, sortValue: (r) => r.stock * (r.price - r.costPrice), render: (r) => (
        <span className="tabular-nums font-semibold text-foreground-900">{brl(r.stock * (r.price - r.costPrice))}</span>
      ) },
    ],
    []
  );

  return (
    <AdminLayout>
      <SectionShell
        title="Margem & Lucratividade"
        subtitle="Custo real × preço de venda por produto — descubra o que dá lucro e o que está vendendo no prejuízo"
        view={view}
        onViewChange={setView}
        dashboard={<MarginDashboard products={costing.products} loading={costing.loading} />}
        grid={
          <Grid
            columns={columns}
            rows={costing.products}
            rowKey={(r) => r.id}
            loading={costing.loading}
            searchable
            searchPlaceholder="Buscar produto..."
            searchKeys={(r) => [r.name, r.categoryName || '']}
            maxHeight={640}
            emptyMessage="Nenhum produto encontrado"
            emptyHint="Cadastre produtos e defina o custo para ver a margem."
            initialSort={{ key: 'margin', direction: 'desc' }}
          />
        }
      />
    </AdminLayout>
  );
}