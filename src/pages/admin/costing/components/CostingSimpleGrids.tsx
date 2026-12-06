import { useMemo } from 'react';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import { COST_METHOD_LABELS, REVALUATION_METHOD_LABELS } from '@/utils/costing';
import type { ValuationLayerRow, ClosingRow, RevaluationRow, CostMovementRow } from '@/hooks/useCosting';

const brl = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number.isFinite(v) ? v : 0);

const dt = (s: string) => {
  if (!s) return '—';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR');
};

/* --------------------------- Camadas FIFO --------------------------- */
export function LayersGrid({ layers, loading }: { layers: ValuationLayerRow[]; loading: boolean }) {
  const columns: GridColumn<ValuationLayerRow>[] = useMemo(
    () => [
      { key: 'product', label: 'Produto', width: 260, sortable: true, sortValue: (r) => r.productName, render: (r) => (
        <span className="font-medium text-foreground-800">{r.productName}</span>
      ) },
      { key: 'quantity', label: 'Qtd entrada', width: 110, align: 'right', sortable: true, sortValue: (r) => r.quantity, render: (r) => (
        <span className="tabular-nums text-foreground-600">{r.quantity}</span>
      ) },
      { key: 'remaining', label: 'Saldo', width: 100, align: 'right', sortable: true, sortValue: (r) => r.remainingQty, render: (r) => (
        <span className={`tabular-nums font-semibold ${r.remainingQty > 0 ? 'text-foreground-900' : 'text-foreground-400'}`}>{r.remainingQty}</span>
      ) },
      { key: 'unitCost', label: 'Custo unit.', width: 120, align: 'right', sortable: true, sortValue: (r) => r.unitCost, render: (r) => (
        <span className="tabular-nums text-foreground-700">{brl(r.unitCost)}</span>
      ) },
      { key: 'value', label: 'Valor restante', width: 140, align: 'right', sortable: true, sortValue: (r) => r.remainingQty * r.unitCost, render: (r) => (
        <span className="tabular-nums font-semibold text-foreground-900">{brl(r.remainingQty * r.unitCost)}</span>
      ) },
      { key: 'source', label: 'Origem', width: 160, render: (r) => (
        <span className="text-foreground-500">{r.sourceType || '—'}{r.sourceId ? ` #${r.sourceId}` : ''}</span>
      ) },
      { key: 'created', label: 'Data', width: 110, sortable: true, sortValue: (r) => r.createdAt, render: (r) => (
        <span className="text-foreground-500">{dt(r.createdAt)}</span>
      ) },
    ],
    []
  );

  const total = layers.reduce((s, l) => s + l.remainingQty * l.unitCost, 0);

  return (
    <Grid
      columns={columns}
      rows={layers}
      rowKey={(r) => r.id}
      loading={loading}
      searchable
      searchPlaceholder="Buscar produto..."
      searchKeys={(r) => [r.productName, r.sourceType || '']}
      maxHeight={640}
      emptyMessage="Nenhuma camada de custo registrada"
      emptyHint="As camadas (FIFO) são criadas conforme as entradas de estoque são recebidas."
      initialSort={{ key: 'created', direction: 'desc' }}
      footer={<span>Valor restante em camadas: <strong className="text-foreground-700">{brl(total)}</strong></span>}
    />
  );
}

/* ------------------------- Fechamentos mensais ------------------------- */
export function ClosingsGrid({ closings, loading }: { closings: ClosingRow[]; loading: boolean }) {
  const columns: GridColumn<ClosingRow>[] = useMemo(
    () => [
      { key: 'period', label: 'Período', width: 120, sortable: true, sortValue: (r) => r.period, render: (r) => (
        <span className="font-semibold text-foreground-900">{r.period}</span>
      ) },
      { key: 'method', label: 'Método', width: 200, render: (r) => (
        <span className="text-foreground-600">{COST_METHOD_LABELS[r.method] || r.method}</span>
      ) },
      { key: 'products', label: 'Produtos', width: 100, align: 'right', sortable: true, sortValue: (r) => r.productsCount, render: (r) => (
        <span className="tabular-nums text-foreground-700">{r.productsCount}</span>
      ) },
      { key: 'qty', label: 'Unidades', width: 110, align: 'right', sortable: true, sortValue: (r) => r.totalQty, render: (r) => (
        <span className="tabular-nums text-foreground-700">{r.totalQty.toLocaleString('pt-BR')}</span>
      ) },
      { key: 'value', label: 'Valor travado', width: 150, align: 'right', sortable: true, sortValue: (r) => r.totalValue, render: (r) => (
        <span className="tabular-nums font-semibold text-foreground-900">{brl(r.totalValue)}</span>
      ) },
      { key: 'created', label: 'Fechado em', width: 130, sortable: true, sortValue: (r) => r.createdAt, render: (r) => (
        <span className="text-foreground-500">{dt(r.createdAt)}</span>
      ) },
    ],
    []
  );

  return (
    <Grid
      columns={columns}
      rows={closings}
      rowKey={(r) => r.id}
      loading={loading}
      searchable={false}
      maxHeight={640}
      emptyMessage="Nenhum fechamento mensal registrado"
      emptyHint="Use o botão 'Fechar mês' no Dashboard de Custeio para travar o custo do período."
      initialSort={{ key: 'period', direction: 'desc' }}
    />
  );
}

/* ---------------------------- Reavaliações ---------------------------- */
export function RevaluationsGrid({ revaluations, loading }: { revaluations: RevaluationRow[]; loading: boolean }) {
  const columns: GridColumn<RevaluationRow>[] = useMemo(
    () => [
      { key: 'po', label: 'Ordem de compra', width: 160, render: (r) => (
        <span className="font-medium text-foreground-800">{r.purchaseOrderId ? `OC #${r.purchaseOrderId}` : '—'}</span>
      ) },
      { key: 'amount', label: 'Valor reavaliado', width: 150, align: 'right', sortable: true, sortValue: (r) => r.amount, render: (r) => (
        <span className="tabular-nums font-semibold text-foreground-900">{brl(r.amount)}</span>
      ) },
      { key: 'method', label: 'Critério', width: 180, render: (r) => (
        <span className="text-foreground-600">{REVALUATION_METHOD_LABELS[r.method] || r.method}</span>
      ) },
      { key: 'items', label: 'Itens afetados', width: 130, align: 'right', sortable: true, sortValue: (r) => r.itemsCount, render: (r) => (
        <span className="tabular-nums text-foreground-700">{r.itemsCount}</span>
      ) },
      { key: 'reason', label: 'Motivo', width: 240, render: (r) => (
        <span className="text-foreground-600">{r.reason || '—'}</span>
      ) },
      { key: 'applied', label: 'Aplicado em', width: 130, sortable: true, sortValue: (r) => r.appliedAt, render: (r) => (
        <span className="text-foreground-500">{dt(r.appliedAt)}</span>
      ) },
    ],
    []
  );

  return (
    <Grid
      columns={columns}
      rows={revaluations}
      rowKey={(r) => r.id}
      loading={loading}
      searchable
      searchPlaceholder="Buscar reavaliação..."
      searchKeys={(r) => [r.reason || '', String(r.purchaseOrderId || '')]}
      maxHeight={640}
      emptyMessage="Nenhuma reavaliação registrada"
      emptyHint="Use 'Nova reavaliação' no Dashboard para lançar custos que chegaram após o recebimento."
      initialSort={{ key: 'applied', direction: 'desc' }}
    />
  );
}

/* --------------------------- Movimentações --------------------------- */
export function MovementsGrid({ movements, loading }: { movements: CostMovementRow[]; loading: boolean }) {
  const columns: GridColumn<CostMovementRow>[] = useMemo(
    () => [
      { key: 'product', label: 'Produto', width: 260, sortable: true, sortValue: (r) => r.productName, render: (r) => (
        <span className="font-medium text-foreground-800">{r.productName}</span>
      ) },
      { key: 'type', label: 'Tipo', width: 130, render: (r) => (
        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-secondary-100 text-secondary-800 whitespace-nowrap">{r.movementType}</span>
      ) },
      { key: 'qty', label: 'Qtd', width: 90, align: 'right', sortable: true, sortValue: (r) => r.quantity, render: (r) => (
        <span className="tabular-nums text-foreground-700">{r.quantity}</span>
      ) },
      { key: 'unit', label: 'Custo un.', width: 120, align: 'right', sortable: true, sortValue: (r) => r.unitCost, render: (r) => (
        <span className="tabular-nums text-foreground-700">{brl(r.unitCost)}</span>
      ) },
      { key: 'before', label: 'Custo antes', width: 120, align: 'right', sortable: true, sortValue: (r) => r.avgCostBefore, render: (r) => (
        <span className="tabular-nums text-foreground-500">{brl(r.avgCostBefore)}</span>
      ) },
      { key: 'after', label: 'Custo depois', width: 130, align: 'right', sortable: true, sortValue: (r) => r.avgCostAfter, render: (r) => (
        <span className="tabular-nums font-semibold text-foreground-900">{brl(r.avgCostAfter)}</span>
      ) },
      { key: 'source', label: 'Origem', width: 150, render: (r) => (
        <span className="text-foreground-500">{r.sourceType || '—'}{r.sourceId ? ` #${r.sourceId}` : ''}</span>
      ) },
      { key: 'date', label: 'Data', width: 110, sortable: true, sortValue: (r) => r.createdAt, render: (r) => (
        <span className="text-foreground-500">{dt(r.createdAt)}</span>
      ) },
    ],
    []
  );

  return (
    <Grid
      columns={columns}
      rows={movements}
      rowKey={(r) => r.id}
      loading={loading}
      searchable
      searchPlaceholder="Buscar movimentação..."
      searchKeys={(r) => [r.productName, r.movementType, r.notes || '']}
      maxHeight={640}
      emptyMessage="Nenhuma movimentação de custo"
      emptyHint="As movimentações são geradas nos recebimentos de compras/importações."
      initialSort={{ key: 'date', direction: 'desc' }}
    />
  );
}