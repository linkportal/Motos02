import { useMemo, useState } from 'react';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import { COST_METHOD_LABELS } from '@/utils/costing';
import type { ValuationRow, CostMovementRow } from '@/hooks/useCosting';

const brl = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number.isFinite(v) ? v : 0);

interface Props {
  products: ValuationRow[];
  movements: CostMovementRow[];
  loading: boolean;
  saving: boolean;
  onSave: (
    productId: number,
    costPrice: number,
    costMethod: string,
    opts?: { markup?: number | null; applyPrice?: boolean }
  ) => Promise<{ ok: boolean; error?: string; price?: number | null }>;
}

function EditForm({
  row,
  movements,
  saving,
  onSave,
  close,
}: {
  row: ValuationRow;
  movements: CostMovementRow[];
  saving: boolean;
  onSave: Props['onSave'];
  close: () => void;
}) {
  const [cost, setCost] = useState(String(row.costPrice));
  const [method, setMethod] = useState(row.costMethod);
  const [markup, setMarkup] = useState('');
  const [applyPrice, setApplyPrice] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const history = movements.filter((m) => m.productId === row.id).slice(0, 12);

  const numericCost = Number(cost) || 0;
  const numericMarkup = markup === '' ? null : Number(markup);
  const suggested =
    numericMarkup != null && numericMarkup >= 0
      ? numericCost * (1 + numericMarkup / 100)
      : null;

  const submit = async () => {
    const res = await onSave(row.id, numericCost, method, {
      markup: numericMarkup,
      applyPrice,
    });
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error || 'Erro ao salvar custo.' });
      return;
    }
    setMsg({ type: 'success', text: applyPrice ? 'Custo e preço de venda atualizados!' : 'Custo atualizado!' });
    setTimeout(close, 700);
  };

  const inputCls =
    'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900';

  return (
    <div className="space-y-5">
      <div className="bg-background-100 rounded-lg p-4">
        <p className="font-heading font-semibold text-foreground-900">{row.name}</p>
        <p className="text-xs text-foreground-500 mt-0.5">
          {row.categoryName || 'Sem categoria'} · {row.taxProfileName || 'Sem perfil fiscal'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Custo unitário real (R$)</label>
          <input type="number" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Método de custeio</label>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={`${inputCls} cursor-pointer`}>
            {Object.entries(COST_METHOD_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Markup para preço de venda (%)</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={markup}
            onChange={(e) => setMarkup(e.target.value)}
            placeholder="Ex: 50"
            className={inputCls}
          />
        </div>
        <div className="flex flex-col justify-end">
          <label className="flex items-center gap-2 cursor-pointer py-2.5">
            <input
              type="checkbox"
              checked={applyPrice}
              onChange={(e) => setApplyPrice(e.target.checked)}
              disabled={numericMarkup == null}
              className="w-4 h-4 rounded border-background-300 text-primary-500 focus:ring-primary-400 cursor-pointer disabled:opacity-50"
            />
            <span className="text-xs text-foreground-600">
              Recalcular e gravar o preço de venda no produto (e sincronizar com o site)
            </span>
          </label>
        </div>
      </div>

      {suggested != null && (
        <div className="px-3 py-2.5 rounded-lg bg-primary-100/70 border border-primary-200/70 flex items-center justify-between">
          <span className="text-xs font-medium text-foreground-700">Preço de venda calculado (custo + markup)</span>
          <span className="font-heading font-bold text-primary-700">{brl(suggested)}</span>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] uppercase tracking-wide text-foreground-400">Estoque</p>
          <p className="font-heading font-bold text-foreground-900">{row.stock}</p>
        </div>
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] uppercase tracking-wide text-foreground-400">Valor</p>
          <p className="font-heading font-bold text-foreground-900">{brl(row.value)}</p>
        </div>
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] uppercase tracking-wide text-foreground-400">Preço venda</p>
          <p className="font-heading font-bold text-foreground-900">{brl(row.price)}</p>
        </div>
        <div className="bg-background-100 rounded-lg p-3">
          <p className="text-[10px] uppercase tracking-wide text-foreground-400">Margem</p>
          <p className={`font-heading font-bold ${row.margin < 0 ? 'text-red-600' : 'text-foreground-900'}`}>
            {row.margin.toFixed(1)}%
          </p>
        </div>
      </div>

      {msg && (
        <div className={`px-4 py-2.5 rounded-lg text-sm font-medium ${
          msg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
        }`}>
          {msg.text}
        </div>
      )}

      <div>
        <p className="text-xs font-semibold text-foreground-700 mb-2">Histórico de custo (livro de custos)</p>
        {history.length === 0 ? (
          <p className="text-xs text-foreground-400">Nenhuma movimentação de custo registrada para este produto.</p>
        ) : (
          <div className="border border-background-200/70 rounded-lg overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-background-100">
                <tr className="text-[10px] uppercase tracking-wide text-foreground-400">
                  <th className="text-left px-3 py-2">Tipo</th>
                  <th className="text-right px-3 py-2">Qtd</th>
                  <th className="text-right px-3 py-2">Custo un.</th>
                  <th className="text-right px-3 py-2">Custo médio</th>
                </tr>
              </thead>
              <tbody>
                {history.map((m) => (
                  <tr key={m.id} className="border-t border-background-100">
                    <td className="px-3 py-2 text-foreground-700">{m.movementType}</td>
                    <td className="px-3 py-2 text-right text-foreground-600">{m.quantity}</td>
                    <td className="px-3 py-2 text-right text-foreground-600">{brl(m.unitCost)}</td>
                    <td className="px-3 py-2 text-right text-foreground-600">
                      {brl(m.avgCostBefore)} → {brl(m.avgCostAfter)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <button onClick={close} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
          Cancelar
        </button>
        <button onClick={submit} disabled={saving} className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
          {saving ? 'Salvando...' : 'Salvar custo'}
        </button>
      </div>
    </div>
  );
}

type FilterKey = 'all' | 'nocost' | 'negative';

export default function ValuationGrid({ products, movements, loading, saving, onSave }: Props) {
  const [filter, setFilter] = useState<FilterKey>('all');

  const rows = useMemo(() => {
    if (filter === 'nocost') return products.filter((p) => p.stock > 0 && p.costPrice <= 0);
    if (filter === 'negative') return products.filter((p) => p.price > 0 && p.margin < 0);
    return products;
  }, [products, filter]);

  const columns: GridColumn<ValuationRow>[] = useMemo(
    () => [
      { key: 'name', label: 'Produto', width: 260, sortable: true, sortValue: (r) => r.name, render: (r) => (
        <span className="font-medium text-foreground-800">{r.name}</span>
      ) },
      { key: 'category', label: 'Categoria', width: 150, sortable: true, sortValue: (r) => r.categoryName || '', render: (r) => (
        <span className="text-foreground-600">{r.categoryName || '—'}</span>
      ) },
      { key: 'tax', label: 'Perfil fiscal', width: 150, render: (r) => (
        <span className="text-foreground-600">{r.taxProfileName || '—'}</span>
      ) },
      { key: 'stock', label: 'Estoque', width: 90, align: 'right', sortable: true, sortValue: (r) => r.stock, render: (r) => (
        <span className="tabular-nums text-foreground-700">{r.stock}</span>
      ) },
      { key: 'cost', label: 'Custo médio', width: 120, align: 'right', sortable: true, sortValue: (r) => r.costPrice, render: (r) => (
        <span className={`tabular-nums ${r.costPrice <= 0 && r.stock > 0 ? 'text-red-600 font-semibold' : 'text-foreground-700'}`}>{brl(r.costPrice)}</span>
      ) },
      { key: 'value', label: 'Valor estoque', width: 130, align: 'right', sortable: true, sortValue: (r) => r.value, render: (r) => (
        <span className="tabular-nums font-semibold text-foreground-900">{brl(r.value)}</span>
      ) },
      { key: 'price', label: 'Preço venda', width: 120, align: 'right', sortable: true, sortValue: (r) => r.price, render: (r) => (
        <span className="tabular-nums text-foreground-700">{brl(r.price)}</span>
      ) },
      { key: 'margin', label: 'Margem', width: 90, align: 'right', sortable: true, sortValue: (r) => r.margin, render: (r) => (
        <span className={`tabular-nums font-medium ${r.margin < 0 ? 'text-red-600' : 'text-green-700'}`}>{r.margin.toFixed(1)}%</span>
      ) },
      { key: 'method', label: 'Método', width: 170, render: (r) => (
        <span className="text-foreground-500">{COST_METHOD_LABELS[r.costMethod] || r.costMethod}</span>
      ) },
    ],
    []
  );

  const chip = (key: FilterKey, label: string) => (
    <button
      key={key}
      onClick={() => setFilter(key)}
      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
        filter === key ? 'bg-primary-500 text-background-50' : 'bg-background-50 border border-background-200/70 text-foreground-600 hover:bg-background-100'
      }`}
    >
      {label}
    </button>
  );

  return (
    <Grid
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      loading={loading}
      searchable
      searchPlaceholder="Buscar produto..."
      searchKeys={(r) => [r.name, r.categoryName || '', r.taxProfileName || '']}
      showIndex
      density="compact"
      maxHeight={640}
      filters={
        <>
          {chip('all', 'Todos')}
          {chip('nocost', `Sem custo (${products.filter((p) => p.stock > 0 && p.costPrice <= 0).length})`)}
          {chip('negative', `Margem negativa (${products.filter((p) => p.price > 0 && p.margin < 0).length})`)}
        </>
      }
      emptyMessage="Nenhum produto encontrado"
      emptyHint="Cadastre produtos e receba ordens de compra para o custo aparecer aqui."
      initialSort={{ key: 'value', direction: 'desc' }}
      onEditRow={() => undefined}
      editTitle={(r) => r.name}
      renderEdit={(r, close) => (
        <EditForm row={r} movements={movements} saving={saving} onSave={onSave} close={close} />
      )}
    />
  );
}