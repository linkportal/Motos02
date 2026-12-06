import { useState } from 'react';
import type { CrmContact, CrmTask } from '@/types/crm';

export interface TaskFormInput {
  contact_id: number | null;
  title: string;
  due_date?: string | null;
  notes?: string | null;
}

interface TaskFormModalProps {
  task: CrmTask | null;
  contacts: CrmContact[];
  onSave: (input: TaskFormInput) => Promise<void>;
  onClose: () => void;
}

export default function TaskFormModal({ task, contacts, onSave, onClose }: TaskFormModalProps) {
  const [form, setForm] = useState({
    title: task?.title || '',
    contact_id: task?.contact_id || 0,
    due_date: task?.due_date || '',
    notes: task?.notes || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (field: string, value: string | number) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!form.title.trim()) {
      setError('Informe o título da tarefa.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        title: form.title.trim(),
        contact_id: form.contact_id ? Number(form.contact_id) : null,
        due_date: form.due_date || null,
        notes: form.notes.trim() || null,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar tarefa.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose}></div>
      <div className="relative bg-background-50 rounded-xl w-full max-w-md shadow-lg">
        <div className="sticky top-0 bg-background-50 border-b border-background-200/70 px-6 py-4 flex items-center justify-between">
          <h2 className="font-heading font-semibold text-lg text-foreground-900">
            {task ? 'Editar Tarefa' : 'Nova Tarefa'}
          </h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-background-100 cursor-pointer">
            <i className="ri-close-line text-foreground-500"></i>
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Título *</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => update('title', e.target.value)}
              placeholder="Ex: Ligar para o cliente sobre orçamento"
              className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Contato</label>
            <select
              value={form.contact_id}
              onChange={(e) => update('contact_id', e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
            >
              <option value={0}>Sem contato vinculado</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Data de Vencimento</label>
            <input
              type="date"
              value={form.due_date}
              onChange={(e) => update('due_date', e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Observações</label>
            <textarea
              value={form.notes}
              onChange={(e) => update('notes', e.target.value)}
              rows={3}
              placeholder="Detalhes do follow-up..."
              className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400 resize-none"
            ></textarea>
          </div>

          {error && (
            <div className="px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {error}
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-background-50 border-t border-background-200/70 px-6 py-4 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            {saving ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 flex items-center justify-center"><i className="ri-loader-4-line animate-spin"></i></span>
                Salvando...
              </span>
            ) : (
              task ? 'Atualizar' : 'Criar Tarefa'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}