interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirmar',
  danger = true,
  busy = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="bg-background-50 rounded-xl p-6 w-full max-w-sm mx-4 shadow-lg border border-background-200/70"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-3 ${danger ? 'bg-red-100' : 'bg-primary-100'}`}>
          <i className={`${danger ? 'ri-delete-bin-line text-red-600' : 'ri-question-line text-primary-600'} text-lg`}></i>
        </div>
        <h3 className="font-heading font-semibold text-foreground-900 text-sm mb-1">{title}</h3>
        <p className="text-xs text-foreground-500 mb-5 leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-foreground-600 hover:bg-background-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
              danger ? 'bg-red-600 text-background-50 hover:bg-red-700' : 'bg-primary-500 text-background-50 hover:bg-primary-600'
            }`}
          >
            {busy ? 'Processando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}