import { useState } from 'react';
import { STAGE_COLOR_CLASSES, STAGE_COLOR_OPTIONS, type CrmStage } from '@/types/crm';

interface StageManagerProps {
  stages: CrmStage[];
  onAdd: (name: string, color: string) => Promise<void>;
  onUpdate: (id: number, updates: { name?: string; color?: string }) => Promise<void>;
  onMove: (id: number, direction: -1 | 1) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onClose: () => void;
}

export default function StageManager({ stages, onAdd, onUpdate, onMove, onDelete, onClose }: StageManagerProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('primary');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onAdd(newName.trim(), newColor);
      setNewName('');
      setNewColor('primary');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao criar etapa.');
    } finally {
      setBusy(false);
    }
  };

  const colorDot = (color: string) => (
    <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${STAGE_COLOR_CLASSES[color] || 'bg-foreground-300'}`}></span>
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose}></div>
      <div className="relative bg-background-50 rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-lg">
        <div className="sticky top-0 bg-background-50 border-b border-background-200/70 px-6 py-4 flex items-center justify-between">
          <h2 className="font-heading font-semibold text-lg text-foreground-900">Etapas do Funil</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-background-100 cursor-pointer">
            <i className="ri-close-line text-foreground-500"></i>
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {error}
            </div>
          )}

          {/* Lista de etapas */}
          <div className="space-y-2">
            {stages.map((stage, index) => (
              <div key={stage.id} className="flex items-center gap-2 bg-background-100 rounded-lg p-2.5">
                <span className="w-6 h-6 flex items-center justify-center text-xs font-semibold text-foreground-400">{index + 1}</span>
                {colorDot(stage.color)}
                <input
                  type="text"
                  defaultValue={stage.name}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (v && v !== stage.name) onUpdate(stage.id, { name: v });
                  }}
                  className="flex-1 min-w-0 px-2 py-1.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900"
                />
                <select
                  value={stage.color}
                  onChange={(e) => onUpdate(stage.id, { color: e.target.value })}
                  className="px-2 py-1.5 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
                  title="Cor da etapa"
                >
                  {STAGE_COLOR_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onMove(stage.id, -1)}
                    disabled={index === 0}
                    className="w-7 h-7 flex items-center justify-center rounded hover:bg-background-200 disabled:opacity-30 cursor-pointer"
                    title="Mover para cima"
                  >
                    <i className="ri-arrow-up-line text-foreground-500 text-xs"></i>
                  </button>
                  <button
                    onClick={() => onMove(stage.id, 1)}
                    disabled={index === stages.length - 1}
                    className="w-7 h-7 flex items-center justify-center rounded hover:bg-background-200 disabled:opacity-30 cursor-pointer"
                    title="Mover para baixo"
                  >
                    <i className="ri-arrow-down-line text-foreground-500 text-xs"></i>
                  </button>
                  <button
                    onClick={() => onDelete(stage.id)}
                    className="w-7 h-7 flex items-center justify-center rounded hover:bg-red-50 text-foreground-400 hover:text-red-500 cursor-pointer"
                    title="Excluir etapa"
                  >
                    <i className="ri-delete-bin-line text-xs"></i>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Nova etapa */}
          <div className="border-t border-background-200/70 pt-4 space-y-3">
            <p className="text-xs font-semibold text-foreground-700">Adicionar Etapa</p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
                placeholder="Nome da etapa..."
                className="flex-1 px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
              />
              <select
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                className="px-2 py-2.5 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
              >
                {STAGE_COLOR_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <button
                onClick={handleAdd}
                disabled={busy || !newName.trim()}
                className="px-3 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="w-4 h-4 inline-flex items-center justify-center"><i className="ri-add-line"></i></span>
              </button>
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-background-50 border-t border-background-200/70 px-6 py-4 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
}