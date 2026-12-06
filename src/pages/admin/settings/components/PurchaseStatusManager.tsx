import { useState } from 'react';
import {
  usePurchaseStatuses,
  STATUS_COLOR_OPTIONS,
  STATUS_DOT_CLASSES,
} from '@/hooks/usePurchaseStatuses';
import { PURCHASE_COLOR_LABELS } from '@/config/purchaseColors';

interface PurchaseStatusManagerProps {
  onClose: () => void;
}

/**
 * Gerencia os status de compras (mesmo modelo das etapas do CRM):
 * nome, cor, ordem, alerta de atraso e exclusão.
 */
export default function PurchaseStatusManager({ onClose }: PurchaseStatusManagerProps) {
  const { statuses, loading, addStatus, updateStatus, moveStatus, deleteStatus } = usePurchaseStatuses();
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('primary');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await addStatus(newName.trim(), newColor);
      setNewName('');
      setNewColor('primary');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao criar status.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (
    key: string,
    updates: { label?: string; color?: string; alert_days?: number; is_final?: boolean }
  ) => {
    setError(null);
    try {
      await updateStatus(key, updates);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao atualizar status.');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose}></div>
      <div className="relative bg-background-50 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-lg border border-background-200/70">
        <div className="sticky top-0 bg-background-50 border-b border-background-200/70 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <h2 className="font-heading font-semibold text-lg text-foreground-900">Status de Compras</h2>
            <p className="text-xs text-foreground-500">Nome, cor, ordem, alerta de atraso e exclusão</p>
          </div>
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

          {loading ? (
            <div className="flex items-center justify-center py-8 text-sm text-foreground-500 gap-2">
              <span className="w-4 h-4 flex items-center justify-center animate-spin"><i className="ri-loader-4-line"></i></span>
              Carregando status...
            </div>
          ) : (
            <div className="space-y-2">
              <div className="hidden sm:flex items-center gap-2 px-2.5 text-[10px] uppercase tracking-wide text-foreground-400 font-semibold">
                <span className="w-6 text-center">#</span>
                <span className="w-2.5"></span>
                <span className="flex-1">Nome do status</span>
                <span className="w-[110px] text-center">Cor</span>
                <span className="w-[86px] text-center">Atraso (d)</span>
                <span className="w-[92px] text-center">Ações</span>
              </div>
              {statuses.map((status, index) => (
                <div key={status.status_key} className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-background-100 rounded-lg p-2.5">
                  <span className="w-6 h-6 flex items-center justify-center text-xs font-semibold text-foreground-400">{index + 1}</span>
                  <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${STATUS_DOT_CLASSES[status.color] || STATUS_DOT_CLASSES.secondary}`}></span>
                  <input
                    type="text"
                    defaultValue={status.label}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      if (v && v !== status.label) handleUpdate(status.status_key, { label: v });
                    }}
                    className="flex-1 min-w-[130px] px-2 py-1.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900"
                  />
                  <select
                    value={status.color}
                    onChange={(e) => handleUpdate(status.status_key, { color: e.target.value })}
                    className="w-[110px] px-2 py-1.5 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
                    title="Cor do status"
                  >
                    {STATUS_COLOR_OPTIONS.map((c) => (
                      <option key={c} value={c}>{PURCHASE_COLOR_LABELS[c] || c}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={status.alert_days}
                    onChange={(e) => handleUpdate(status.status_key, { alert_days: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-[86px] px-2 py-1.5 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 tabular-nums"
                    title="Alertar quando a previsão de entrega passar deste número de dias (0 = desligado)"
                  />
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => moveStatus(status.status_key, -1)}
                      disabled={index === 0}
                      className="w-7 h-7 flex items-center justify-center rounded hover:bg-background-200 disabled:opacity-30 cursor-pointer"
                      title="Mover para cima"
                    >
                      <i className="ri-arrow-up-line text-foreground-500 text-xs"></i>
                    </button>
                    <button
                      onClick={() => moveStatus(status.status_key, 1)}
                      disabled={index === statuses.length - 1}
                      className="w-7 h-7 flex items-center justify-center rounded hover:bg-background-200 disabled:opacity-30 cursor-pointer"
                      title="Mover para baixo"
                    >
                      <i className="ri-arrow-down-line text-foreground-500 text-xs"></i>
                    </button>
                    <button
                      onClick={() => handleUpdate(status.status_key, { is_final: !status.is_final })}
                      className={`w-7 h-7 flex items-center justify-center rounded cursor-pointer ${
                        status.is_final ? 'text-green-600 hover:bg-green-50' : 'text-foreground-400 hover:bg-background-200'
                      }`}
                      title={status.is_final ? 'Status final (não alerta atraso)' : 'Marcar como status final'}
                    >
                      <i className={status.is_final ? 'ri-flag-2-fill text-xs' : 'ri-flag-2-line text-xs'}></i>
                    </button>
                    <button
                      onClick={() => deleteStatus(status.status_key)}
                      disabled={statuses.length <= 1}
                      className="w-7 h-7 flex items-center justify-center rounded hover:bg-red-50 text-foreground-400 hover:text-red-500 disabled:opacity-30 cursor-pointer"
                      title="Excluir status"
                    >
                      <i className="ri-delete-bin-line text-xs"></i>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-background-200/70 pt-4 space-y-3">
            <p className="text-xs font-semibold text-foreground-700">Adicionar Status</p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
                placeholder="Nome do status..."
                className="flex-1 px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
              />
              <select
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                className="px-2 py-2.5 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
              >
                {STATUS_COLOR_OPTIONS.map((c) => (
                  <option key={c} value={c}>{PURCHASE_COLOR_LABELS[c] || c}</option>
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
            <p className="text-[11px] text-foreground-400 leading-relaxed">
              <strong className="text-foreground-600">Atraso (d):</strong> a compra é marcada como atrasada quando a
              previsão de entrega já passou há esse número de dias e ela continua neste status. Use
              <strong className="text-foreground-600"> 0</strong> para desligar o alerta. Status marcados com bandeira
              são finais e nunca alertam atraso.
            </p>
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