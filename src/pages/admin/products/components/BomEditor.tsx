import type { BomItem } from './types';

interface BomEditorProps {
  bom: BomItem[];
  onChange: (bom: BomItem[]) => void;
}

const inputClass =
  'w-full px-2.5 py-2 text-sm bg-background-50 border border-background-200/70 rounded-md focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400';

export default function BomEditor({ bom, onChange }: BomEditorProps) {
  const addRow = () => {
    const key = `bom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    onChange([...bom, { key, name: '', reference: '', quantity: 1, unit_cost: null, notes: '' }]);
  };

  const updateRow = (key: string, patch: Partial<BomItem>) => {
    onChange(bom.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const removeRow = (key: string) => {
    onChange(bom.filter((r) => r.key !== key));
  };

  const totalCost = bom.reduce((s, r) => s + (r.quantity || 0) * (r.unit_cost || 0), 0);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
        <div>
          <p className="text-sm font-medium text-foreground-800">Montagem (BOM)</p>
          <p className="text-xs text-foreground-400">Componentes necessários para montar este produto</p>
        </div>
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-primary-700 border border-primary-200 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="w-4 h-4 flex items-center justify-center">
            <i className="ri-add-line text-xs"></i>
          </span>
          Adicionar componente
        </button>
      </div>

      {bom.length === 0 ? (
        <div className="text-center py-6 bg-background-100/60 rounded-lg border border-dashed border-background-200/70">
          <span className="w-8 h-8 flex items-center justify-center mx-auto mb-2">
            <i className="ri-tools-line text-foreground-300 text-lg"></i>
          </span>
          <p className="text-xs text-foreground-400">Nenhum componente cadastrado ainda.</p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="hidden sm:grid grid-cols-12 gap-2 px-1 text-[10px] uppercase tracking-wide text-foreground-400 font-semibold">
            <span className="col-span-3">Componente</span>
            <span className="col-span-3">Referência</span>
            <span className="col-span-1">Qtd</span>
            <span className="col-span-2">Custo Unit. (R$)</span>
            <span className="col-span-2">Observações</span>
            <span className="col-span-1" />
          </div>

          {bom.map((row) => (
            <div key={row.key} className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center">
              <input
                type="text"
                value={row.name}
                onChange={(e) => updateRow(row.key, { name: e.target.value })}
                className={`${inputClass} col-span-2 sm:col-span-3`}
                placeholder="Ex: Motor elétrico"
              />
              <input
                type="text"
                value={row.reference}
                onChange={(e) => updateRow(row.key, { reference: e.target.value })}
                className={`${inputClass} col-span-2 sm:col-span-3`}
                placeholder="Ref. interna"
              />
              <input
                type="number"
                min={1}
                step={1}
                value={row.quantity || ''}
                onChange={(e) => updateRow(row.key, { quantity: Number(e.target.value) || 0 })}
                className={`${inputClass} col-span-1 sm:col-span-1`}
                placeholder="1"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                value={row.unit_cost ?? ''}
                onChange={(e) => updateRow(row.key, { unit_cost: e.target.value === '' ? null : Number(e.target.value) })}
                className={`${inputClass} col-span-2 sm:col-span-2`}
                placeholder="0,00"
              />
              <input
                type="text"
                value={row.notes}
                onChange={(e) => updateRow(row.key, { notes: e.target.value })}
                className={`${inputClass} col-span-2 sm:col-span-2`}
                placeholder="Opcional"
              />
              <button
                type="button"
                onClick={() => removeRow(row.key)}
                className="col-span-2 sm:col-span-1 w-full sm:w-9 h-9 flex items-center justify-center rounded-md border border-background-200/70 text-foreground-400 hover:text-accent-500 hover:border-accent-300 transition-colors cursor-pointer"
              >
                <i className="ri-delete-bin-line text-sm"></i>
              </button>
            </div>
          ))}

          <div className="flex justify-end pt-3 border-t border-background-200/70">
            <p className="text-xs text-foreground-600">
              Custo estimado de montagem:{' '}
              <strong className="text-foreground-900">
                R$ {totalCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </strong>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}