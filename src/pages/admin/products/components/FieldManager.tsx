import { useState } from 'react';
import type { AdminCustomField } from './types';
import { callManageProducts } from './api';

interface FieldManagerProps {
  fields: AdminCustomField[];
  onClose: () => void;
  onChanged: () => void;
}

const FIELD_TYPES = [
  { value: 'text', label: 'Texto' },
  { value: 'number', label: 'Número' },
  { value: 'dropdown', label: 'Lista (dropdown)' },
  { value: 'date', label: 'Data' },
  { value: 'datetime', label: 'Data e hora' },
];

const inputClass =
  'w-full px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400';

export default function FieldManager({ fields, onClose, onChanged }: FieldManagerProps) {
  const [items, setItems] = useState<AdminCustomField[]>(() =>
    fields.map((f) => ({ ...f, options: Array.isArray(f.options) ? f.options : [] }))
  );
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('text');
  const [newOptions, setNewOptions] = useState('');
  const [newRequired, setNewRequired] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [removedIds, setRemovedIds] = useState<number[]>([]);

  const addNew = () => {
    const name = newName.trim();
    if (!name) return;
    const options =
      newType === 'dropdown'
        ? newOptions.split(',').map((o) => o.trim()).filter(Boolean)
        : [];
    setItems((prev) => [
      ...prev,
      { id: 0, name, field_type: newType, options, required: newRequired, sort_order: prev.length + 1 },
    ]);
    setNewName('');
    setNewOptions('');
    setNewRequired(false);
  };

  const remove = (id: number) => {
    setItems((prev) => prev.filter((f) => f.id !== id));
    if (id > 0) setRemovedIds((prev) => [...prev, id]);
    setConfirmDelete(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.id > 0) continue;
        const res = await callManageProducts({
          action: 'save_field',
          name: item.name,
          field_type: item.field_type,
          options: item.options,
          required: item.required,
          sort_order: i + 1,
        });
        if (!res.ok) {
          setError(res.error || 'Erro ao criar campo.');
          setSaving(false);
          return;
        }
      }
      for (const id of removedIds) {
        const res = await callManageProducts({ action: 'delete_field', id });
        if (!res.ok) {
          setError(res.error || 'Erro ao excluir campo.');
          setSaving(false);
          return;
        }
      }
      onChanged();
      onClose();
    } catch {
      setError('Erro inesperado ao salvar.');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 md:p-6">
      <div className="bg-background-50 w-full max-w-lg rounded-xl my-4">
        <div className="flex items-center justify-between px-5 py-4 border-b border-background-200/70">
          <div>
            <h2 className="font-heading font-semibold text-foreground-900">Campos Personalizados</h2>
            <p className="text-xs text-foreground-400 mt-0.5">Defina os campos da ficha técnica dos produtos</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"
          >
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-5 py-4 max-h-[60vh] overflow-y-auto">
          {error && (
            <div className="mb-4 bg-accent-50 border border-accent-200 rounded-lg p-3 text-xs text-accent-700">
              {error}
            </div>
          )}

          {/* Add form */}
          <div className="mb-4 p-3 bg-background-100/60 rounded-lg border border-background-200/70 space-y-3">
            <div>
              <label className="block text-xs font-medium text-foreground-600 mb-1.5">Novo campo</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className={inputClass}
                placeholder="Ex: cor, garantia, autonomia..."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-foreground-600 mb-1.5">Tipo</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  className={`${inputClass} cursor-pointer`}
                >
                  {FIELD_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-xs font-medium text-foreground-600 pb-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newRequired}
                    onChange={(e) => setNewRequired(e.target.checked)}
                    className="w-4 h-4 accent-primary-500 cursor-pointer"
                  />
                  Campo obrigatório
                </label>
              </div>
            </div>
            {newType === 'dropdown' && (
              <div>
                <label className="block text-xs font-medium text-foreground-600 mb-1.5">
                  Opções (separadas por vírgula)
                </label>
                <input
                  type="text"
                  value={newOptions}
                  onChange={(e) => setNewOptions(e.target.value)}
                  className={inputClass}
                  placeholder="Vermelho, Preto, Azul"
                />
              </div>
            )}
            <button
              type="button"
              onClick={addNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary-500 text-background-50 text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center">
                <i className="ri-add-line text-xs"></i>
              </span>
              Adicionar campo
            </button>
          </div>

          {items.length === 0 ? (
            <div className="text-center py-8 bg-background-100/60 rounded-lg border border-dashed border-background-200/70">
              <p className="text-xs text-foreground-400">Nenhum campo personalizado.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((item) => {
                const typeLabel = FIELD_TYPES.find((t) => t.value === item.field_type)?.label || item.field_type;
                return (
                  <div key={item.id === 0 ? `new-${item.name}` : item.id} className="flex items-center gap-2">
                    <span className="w-7 h-7 flex items-center justify-center rounded-md bg-secondary-100 text-secondary-600 text-xs flex-shrink-0">
                      <i className="ri-file-list-3-line"></i>
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground-800 truncate">{item.name}</p>
                      <p className="text-[10px] text-foreground-400">
                        {typeLabel}
                        {item.field_type === 'dropdown' && item.options.length > 0
                          ? ` — ${item.options.join(', ')}`
                          : ''}
                        {item.required ? ' — obrigatório' : ''}
                      </p>
                    </div>
                    {confirmDelete === item.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => remove(item.id)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-background-50 bg-accent-500 rounded-md hover:bg-accent-600 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Excluir
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(null)}
                          className="px-2.5 py-1.5 text-xs font-medium text-foreground-600 border border-background-200/70 rounded-md hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(item.id)}
                        className="w-9 h-9 flex items-center justify-center rounded-md border border-background-200/70 text-foreground-400 hover:text-accent-500 hover:border-accent-300 transition-colors cursor-pointer flex-shrink-0"
                        title="Excluir campo"
                      >
                        <i className="ri-delete-bin-line text-sm"></i>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-background-200/70">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            {saving ? 'Salvando...' : 'Salvar Alterações'}
          </button>
        </div>
      </div>
    </div>
  );
}