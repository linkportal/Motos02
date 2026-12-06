import { useState } from 'react';
import type { CrmContact, CrmDeal, CrmStage } from '@/types/crm';
import type { DealInput } from '@/hooks/useCrmPipeline';

interface DealFormModalProps {
  deal: CrmDeal | null;
  contacts: CrmContact[];
  stages: CrmStage[];
  defaultStageId?: number;
  onSave: (input: DealInput) => Promise<void>;
  onClose: () => void;
}

export default function DealFormModal({ deal, contacts, stages, defaultStageId, onSave, onClose }: DealFormModalProps) {
  const [form, setForm] = useState({
    title: deal?.title || '',
    contact_id: deal?.contact_id || contacts[0]?.id || 0,
    stage_id: deal?.stage_id || defaultStageId || stages[0]?.id || 0,
    value: deal?.value != null ? String(deal.value) : '',
    expected_close_date: deal?.expected_close_date || '',
    notes: deal?.notes || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (field: string, value: string | number) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!form.title.trim()) {
      setError('Informe o título da oportunidade.');
      return;
    }
    if (!form.contact_id) {
      setError('Selecione o contato.');
      return;
    }
    if (!form.stage_id) {
      setError('Selecione a etapa do funil.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        title: form.title.trim(),
        contact_id: Number(form.contact_id),
        stage_id: Number(form.stage_id),
        value: form.value ? Number(form.value) : 0,
        expected_close_date: form.expected_close_date || null,
        notes: form.notes.trim() || null,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar oportunidade.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose}></div>
      <div className="relative bg-background-50 rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-lg">
        <div className="sticky top-0 bg-background-50 border-b border-background-200/70 px-6 py-4 flex items-center justify-between">
          <h2 className="font-heading font-semibold text-lg text-foreground-900">
            {deal ? 'Editar Oportunidade' : 'Nova Oportunidade'}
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
              placeholder="Ex: Venda de Volt R1"
              className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Contato *</label>
            <select
              value={form.contact_id}
              onChange={(e) => update('contact_id', e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
            >
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Etapa *</label>
              <select
                value={form.stage_id}
                onChange={(e) => update('stage_id', e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
              >
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Valor (R$)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.value}
                onChange={(e) => update('value', e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Previsão de Fechamento</label>
            <input
              type="date"
              value={form.expected_close_date}
              onChange={(e) => update('expected_close_date', e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Observações</label>
            <textarea
              value={form.notes}
              onChange={(e) => update('notes', e.target.value)}
              rows={3}
              placeholder="Detalhes da oportunidade..."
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
              deal ? 'Atualizar' : 'Criar Oportunidade'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}