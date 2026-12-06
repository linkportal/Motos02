import type { AdminCustomField } from './types';

interface CustomFieldsEditorProps {
  fields: AdminCustomField[];
  values: Record<number, string>;
  onChange: (fieldId: number, value: string) => void;
}

const inputClass =
  'w-full px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400';

function prettyLabel(name: string): string {
  return name
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function CustomFieldsEditor({ fields, values, onChange }: CustomFieldsEditorProps) {
  if (fields.length === 0) {
    return (
      <div className="text-center py-8 bg-background-100/60 rounded-lg border border-dashed border-background-200/70">
        <span className="w-8 h-8 flex items-center justify-center mx-auto mb-2">
          <i className="ri-file-list-3-line text-foreground-300 text-lg"></i>
        </span>
        <p className="text-xs text-foreground-400 mb-1">Nenhum campo personalizado definido.</p>
        <p className="text-[10px] text-foreground-400">
          Crie campos em &quot;Campos Personalizados&quot; no topo da página para preencher a ficha técnica.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {fields.map((field) => {
        const label = prettyLabel(field.name);
        const value = values[field.id] || '';

        if (field.field_type === 'dropdown') {
          return (
            <div key={field.id}>
              <label className="block text-xs font-medium text-foreground-600 mb-1.5">
                {label}
                {field.required && <span className="text-accent-500"> *</span>}
              </label>
              <select
                value={value}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={`${inputClass} cursor-pointer`}
              >
                <option value="">Selecione...</option>
                {(field.options || []).map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
          );
        }

        if (field.field_type === 'number') {
          return (
            <div key={field.id}>
              <label className="block text-xs font-medium text-foreground-600 mb-1.5">
                {label}
                {field.required && <span className="text-accent-500"> *</span>}
              </label>
              <input
                type="number"
                value={value}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={inputClass}
                placeholder={`Digite ${label.toLowerCase()}`}
              />
            </div>
          );
        }

        if (field.field_type === 'date') {
          return (
            <div key={field.id}>
              <label className="block text-xs font-medium text-foreground-600 mb-1.5">
                {label}
                {field.required && <span className="text-accent-500"> *</span>}
              </label>
              <input
                type="date"
                value={value}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={inputClass}
              />
            </div>
          );
        }

        if (field.field_type === 'datetime') {
          return (
            <div key={field.id}>
              <label className="block text-xs font-medium text-foreground-600 mb-1.5">
                {label}
                {field.required && <span className="text-accent-500"> *</span>}
              </label>
              <input
                type="datetime-local"
                value={value}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={inputClass}
              />
            </div>
          );
        }

        return (
          <div key={field.id}>
            <label className="block text-xs font-medium text-foreground-600 mb-1.5">
              {label}
              {field.required && <span className="text-accent-500"> *</span>}
            </label>
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(field.id, e.target.value)}
              className={inputClass}
              placeholder={`Digite ${label.toLowerCase()}`}
            />
          </div>
        );
      })}
    </div>
  );
}