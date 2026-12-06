import { useEffect, useRef, useState } from 'react';
import type { InlineOption } from '@/pages/admin/database/components/editableFields';

interface InlineCellProps {
  value: unknown;
  type: 'text' | 'number' | 'select';
  options?: InlineOption[];
  placeholder?: string;
  /** Como o valor aparece quando não está em edição. */
  display: string;
  className?: string;
  onSave: (value: string) => Promise<boolean>;
}

function toDraft(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

/**
 * Célula editável no próprio lugar (estilo planilha): clique, altere e confirme
 * com Enter ou clicando fora. Esc cancela. Salva no Backend.
 */
export default function InlineCell({
  value,
  type,
  options,
  placeholder,
  display,
  className = '',
  onSave,
}: InlineCellProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(toDraft(value));
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectRef = useRef<HTMLSelectElement | null>(null);

  useEffect(() => {
    if (!editing) setDraft(toDraft(value));
  }, [value, editing]);

  useEffect(() => {
    if (!editing) return;
    inputRef.current?.focus();
    inputRef.current?.select();
    selectRef.current?.focus();
  }, [editing]);

  const start = () => {
    setFailed(false);
    setDraft(toDraft(value));
    setEditing(true);
  };

  const commit = async (next: string) => {
    const current = toDraft(value);
    if (next === current) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const ok = await onSave(next);
    setSaving(false);
    if (ok) {
      setEditing(false);
      setFailed(false);
    } else {
      setFailed(true);
    }
  };

  const cancel = () => {
    setEditing(false);
    setFailed(false);
    setDraft(toDraft(value));
  };

  if (saving) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-foreground-400">
        <span className="w-3 h-3 flex items-center justify-center animate-spin">
          <i className="ri-loader-4-line"></i>
        </span>
        salvando
      </span>
    );
  }

  if (editing) {
    if (type === 'select' && options && options.length > 0) {
      return (
        <select
          ref={selectRef}
          value={draft}
          onChange={(e) => commit(e.target.value)}
          onBlur={cancel}
          onClick={(e) => e.stopPropagation()}
          className="max-w-[190px] px-1.5 py-1 text-[11px] bg-background-50 border border-primary-300 rounded-md focus:outline-none text-foreground-900 cursor-pointer"
        >
          {!options.some((o) => o.value === draft) && draft && <option value={draft}>{draft}</option>}
          {!draft && <option value="">—</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      );
    }

    return (
      <input
        ref={inputRef}
        type={type === 'number' ? 'number' : 'text'}
        step={type === 'number' ? 'any' : undefined}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit(draft.trim());
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            cancel();
          }
        }}
        onBlur={() => commit(draft.trim())}
        onClick={(e) => e.stopPropagation()}
        placeholder={placeholder}
        className="w-full max-w-[190px] px-1.5 py-1 text-[11px] bg-background-50 border border-primary-300 rounded-md focus:outline-none text-foreground-900 placeholder:text-foreground-400"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        start();
      }}
      title={failed ? 'Não foi possível salvar — clique e tente de novo' : 'Clique para editar'}
      className={`group inline-flex items-center gap-1 px-1.5 py-0.5 -mx-1.5 rounded-md hover:bg-primary-50 hover:ring-1 hover:ring-primary-200 text-left cursor-pointer max-w-full ${className}`}
    >
      <span className={`truncate ${display ? '' : 'text-foreground-300 italic'}`}>{display || placeholder || '—'}</span>
      <i
        className={`text-[10px] flex-shrink-0 opacity-0 group-hover:opacity-100 ${
          failed ? 'ri-error-warning-line text-red-500' : 'ri-pencil-line text-primary-400'
        }`}
      ></i>
    </button>
  );
}