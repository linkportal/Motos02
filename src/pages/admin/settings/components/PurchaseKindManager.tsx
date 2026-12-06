import { useState } from 'react';
import { usePurchaseKinds } from '@/hooks/usePurchaseKinds';
import { PURCHASE_KIND_ICONS } from '@/config/purchaseKinds';
import { PURCHASE_COLOR_LABELS, PURCHASE_DOT_CLASSES } from '@/config/purchaseColors';

interface PurchaseKindManagerProps {
  onClose: () => void;
}

/**
 * Gerencia os tipos de compra (Compra, Importação, Dropshipping, Fabricação...).
 * Mesmo modelo dos status: criar, renomear, recolorir, reordenar e excluir.
 */
export default function PurchaseKindManager({ onClose }: PurchaseKindManagerProps) {
  const { rawKinds, loading, addKind, updateKind, moveKind, deleteKind } = usePurchaseKinds();
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('primary');
  const [newIcon, setNewIcon] = useState('ri-shopping-bag-line');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await addKind(newName.trim(), newColor, newIcon);
      setNewName('');
      setNewColor('primary');
      setNewIcon('ri-shopping-bag-line');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao criar tipo.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (
    value: string,
    updates: { label?: string; color?: string; icon?: string }
  ) => {
    setError(null);
    try {
      await updateKind(value, updates);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao atualizar tipo.');
    }
  };

  const colorOptions = Object.keys(PURCHASE_DOT_CLASSES);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose}></div>
      <div className="relative bg-background-50 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-lg border border-background-200/70">
        <div className="sticky top-0 bg-background-50 border-b border-background-200/70 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <h2 className="font-heading font-semibold text-lg text-foreground-900">Tipos de Compras</h2>
            <p className="text-xs text-foreground-500">Compra, importação, dropshipping, fabricação e o que mais você criar</p>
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
              Carregando tipos...
            </div>
          ) : (
            <div className="space-y-2">
              {rawKinds.map((kind, index) => (
                <div key={kind.value} className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-background-100 rounded-lg p-2.5">
                  <span className="w-6 h-6 flex items-center justify-center text-xs font-semibold text-foreground-400">{index + 1}</span>
                  <span className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 ${PURCHASE_DOT_CLASSES[kind.color] || PURCHASE_DOT_CLASSES.secondary}`}>
                    <i className={`${kind.icon} text-[11px] text-background-50`}></i>
                  </span>
                  <input
                    type="text"
                    defaultValue={kind.label}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      if (v && v !== kind.label) handleUpdate(kind.value, { label: v });
                    }}
                    className="flex-1 min-w-[130px] px-2 py-1.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900"
                  />
                  <select
                    value={kind.icon}
                    onChange={(e) => handleUpdate(kind.value, { icon: e.target.value })}
                    className="w-[112px] px-2 py-1.5 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
                    title="Ícone do tipo"
                  >
                    {PURCHASE_KIND_ICONS.map((ic) => (
                      <option key={ic.value} value={ic.value}>{ic.label}</option>
                    ))}
                  </select>
                  <select
                    value={kind.color}
                    onChange={(e) => handleUpdate(kind.value, { color: e.target.value })}
                    className="w-[110px] px-2 py-1.5 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
                    title="Cor do tipo"
                  >
                    {colorOptions.map((c) => (
                      <option key={c} value={c}>{PURCHASE_COLOR_LABELS[c] || c}</option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => moveKind(kind.value, -1)}
                      disabled={index === 0}
                      className="w-7 h-7 flex items-center justify-center rounded hover:bg-background-200 disabled:opacity-30 cursor-pointer"
                      title="Mover para cima"
                    >
                      <i className="ri-arrow-up-line text-foreground-500 text-xs"></i>
                    </button>
                    <button
                      onClick={() => moveKind(kind.value, 1)}
                      disabled={index === rawKinds.length - 1}
                      className="w-7 h-7 flex items-center justify-center rounded hover:bg-background-200 disabled:opacity-30 cursor-pointer"
                      title="Mover para baixo"
                    >
                      <i className="ri-arrow-down-line text-foreground-500 text-xs"></i>
                    </button>
                    <button
                      onClick={() => deleteKind(kind.value)}
                      disabled={rawKinds.length <= 1}
                      className="w-7 h-7 flex items-center justify-center rounded hover:bg-red-50 text-foreground-400 hover:text-red-500 disabled:opacity-30 cursor-pointer"
                      title="Excluir tipo"
                    >
                      <i className="ri-delete-bin-line text-xs"></i>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-background-200/70 pt-4 space-y-3">
            <p className="text-xs font-semibold text-foreground-700">Adicionar Tipo</p>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
                placeholder="Nome do tipo..."
                className="flex-1 min-w-[140px] px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
              />
              <select
                value={newIcon}
                onChange={(e) => setNewIcon(e.target.value)}
                className="px-2 py-2.5 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
              >
                {PURCHASE_KIND_ICONS.map((ic) => (
                  <option key={ic.value} value={ic.value}>{ic.label}</option>
                ))}
              </select>
              <select
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                className="px-2 py-2.5 text-xs bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
              >
                {colorOptions.map((c) => (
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
            <p className="text-[11px] text-foreground-400">
              Os tipos aparecem no cadastro, no filtro e na tabela de Compras. Renomear não altera compras já registradas.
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