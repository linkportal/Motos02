import { useState } from 'react';
import { usePurchaseOptions } from '@/hooks/usePurchaseOptions';
import { PURCHASE_OPTION_LISTS, type PurchaseOptionListKey } from '@/config/purchaseOptions';

interface PurchaseOptionListManagerProps {
  listKey: PurchaseOptionListKey;
  onClose: () => void;
}

const inputCls =
  'w-full px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg text-foreground-900 placeholder:text-foreground-400 focus:outline-none focus:border-primary-400';

const TONE_CLASSES: Record<string, string> = {
  primary: 'bg-primary-100 text-primary-700',
  accent: 'bg-accent-100 text-accent-700',
  secondary: 'bg-secondary-100 text-secondary-700',
  foreground: 'bg-foreground-100 text-foreground-700',
};

export default function PurchaseOptionListManager({ listKey, onClose }: PurchaseOptionListManagerProps) {
  const meta = PURCHASE_OPTION_LISTS[listKey];
  const { lists, loading, error, addOption, updateOption, moveOption, deleteOption } = usePurchaseOptions();
  const options = lists[listKey];
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setMsg('');
    try {
      await action();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async () => {
    if (!draft.trim()) return;
    await run(async () => {
      await addOption(listKey, draft);
      setDraft('');
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto">
      <div className="fixed inset-0 bg-foreground-950/40" onClick={onClose} />
      <div className="relative bg-background-50 rounded-xl border border-background-200/70 shadow-xl w-full max-w-lg mt-16 mb-8">
        <div className="flex items-center justify-between px-5 py-4 border-b border-background-200/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${TONE_CLASSES[meta.color] || TONE_CLASSES.primary}`}>
              <i className={`${meta.icon} text-sm`}></i>
            </span>
            <div className="min-w-0">
              <h3 className="font-heading font-semibold text-foreground-900 text-sm truncate">{meta.title}</h3>
              <p className="text-[11px] text-foreground-500 truncate">{meta.description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-foreground-500 hover:bg-background-100 cursor-pointer"
            aria-label="Fechar"
          >
            <i className="ri-close-line"></i>
          </button>
        </div>

        <div className="p-5 space-y-3">
          {(error || msg) && (
            <div className="px-3 py-2 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200">
              {msg || error}
            </div>
          )}

          {loading ? (
            <p className="text-sm text-foreground-500 py-6 text-center">Carregando...</p>
          ) : (
            <div className="space-y-2">
              {options.map((opt, index) => (
                <div key={opt.value} className="flex items-center gap-2 p-2 rounded-lg border border-background-200/70 bg-background-100/50">
                  <span className="text-[10px] font-semibold text-foreground-400 w-5 text-center tabular-nums">{index + 1}</span>
                  <input
                    defaultValue={opt.label}
                    onBlur={(e) => {
                      if (e.target.value.trim() && e.target.value !== opt.label) {
                        run(() => updateOption(listKey, opt.value, e.target.value));
                      }
                    }}
                    disabled={busy}
                    className={`${inputCls} flex-1`}
                  />
                  <button
                    type="button"
                    onClick={() => run(() => moveOption(listKey, opt.value, -1))}
                    disabled={busy || index === 0}
                    className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-500 hover:bg-background-200 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Subir"
                  >
                    <i className="ri-arrow-up-line text-xs"></i>
                  </button>
                  <button
                    type="button"
                    onClick={() => run(() => moveOption(listKey, opt.value, 1))}
                    disabled={busy || index === options.length - 1}
                    className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-500 hover:bg-background-200 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Descer"
                  >
                    <i className="ri-arrow-down-line text-xs"></i>
                  </button>
                  <button
                    type="button"
                    onClick={() => run(() => deleteOption(listKey, opt.value))}
                    disabled={busy || options.length <= 1}
                    className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-red-600 hover:bg-red-50 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Excluir"
                  >
                    <i className="ri-delete-bin-line text-xs"></i>
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-background-200/70">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              placeholder={`Nova opção de ${meta.title.toLowerCase()}`}
              className={`${inputCls} flex-1`}
            />
            <button
              type="button"
              onClick={handleAdd}
              disabled={busy || !draft.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
              Adicionar
            </button>
          </div>

          <p className="text-[11px] text-foreground-400">
            Renomeie clicando no texto e saindo do campo. A ordem aqui é a mesma que aparece nas compras.
          </p>
        </div>
      </div>
    </div>
  );
}