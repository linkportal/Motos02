import { useEffect, useRef, useState } from 'react';

interface InlineEditableCellProps {
  value: string;
  /** Texto exibido quando não está em edição (ex.: nome no lugar do slug). */
  display?: string;
  placeholder?: string;
  /** Quando informado, a edição acontece por seleção em vez de texto livre. */
  options?: { value: string; label: string }[];
  onSave: (value: string) => void;
  className?: string;
}

/**
 * Célula editável no lugar: clique, altere e confirme (Enter ou clicar fora).
 * Esc cancela. Usada para País e Moeda do canal de compra.
 */
export default function InlineEditableCell({
  value,
  display,
  placeholder,
  options,
  onSave,
  className = '',
}: InlineEditableCellProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectRef = useRef<HTMLSelectElement | null>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (!editing) return;
    inputRef.current?.focus();
    inputRef.current?.select();
    selectRef.current?.focus();
  }, [editing]);

  const start = () => {
    doneRef.current = false;
    setDraft(value);
    setEditing(true);
  };

  const commit = (next: string) => {
    if (doneRef.current) return;
    doneRef.current = true;
    setEditing(false);
    if (next !== value) onSave(next);
  };

  const cancel = () => {
    doneRef.current = true;
    setEditing(false);
  };

  if (editing) {
    if (options) {
      return (
        <select
          ref={selectRef}
          value={draft}
          onChange={(e) => commit(e.target.value)}
          onBlur={cancel}
          onClick={(e) => e.stopPropagation()}
          className="w-full px-1.5 py-1 text-xs bg-background-50 border border-primary-300 rounded-md focus:outline-none cursor-pointer"
        >
          {!options.some((o) => o.value === draft) && draft && <option value={draft}>{draft}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      );
    }

    return (
      <input
        ref={inputRef}
        type="text"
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
        className="w-full max-w-[130px] px-1.5 py-1 text-xs bg-background-50 border border-primary-300 rounded-md focus:outline-none text-foreground-900"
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
      title="Clique para editar"
      className={`group inline-flex items-center gap-1 px-1.5 py-1 -mx-1.5 rounded-md hover:bg-background-100 text-left cursor-pointer whitespace-nowrap ${className}`}
    >
      <span>{display || value || placeholder || '—'}</span>
      <i className="ri-pencil-line text-[10px] text-foreground-300 opacity-0 group-hover:opacity-100"></i>
    </button>
  );
}