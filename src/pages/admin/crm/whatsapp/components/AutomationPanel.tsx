import { useState } from 'react';
import type { WhatsAppEvent } from '@/hooks/useWhatsAppEvents';

interface Props {
  events: Record<string, WhatsAppEvent>;
  loading: boolean;
  saving: boolean;
  error: string | null;
  notice: string | null;
  onUpdate: (key: string, patch: Partial<WhatsAppEvent>) => void;
  onSave: () => Promise<boolean>;
  onDismissNotice: () => void;
}

const EVENT_ICONS: Record<string, string> = {
  order_paid: 'ri-shopping-bag-3-line',
  supplier_order: 'ri-truck-line',
  installment_due: 'ri-calendar-check-line',
  cart_abandoned: 'ri-shopping-cart-2-line',
};

export default function AutomationPanel({
  events,
  loading,
  saving,
  error,
  notice,
  onUpdate,
  onSave,
  onDismissNotice,
}: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const keys = Object.keys(events);

  return (
    <section className="bg-background-50 border border-background-200/70 rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-background-200/70 flex items-center gap-2">
        <span className="w-7 h-7 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center">
          <i className="ri-flashlight-line text-sm"></i>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-heading font-semibold text-sm text-foreground-900">Mensagens automáticas</h2>
          <p className="text-[11px] text-foreground-400">
            Escolha em quais eventos o WhatsApp dispara sozinho. Marcadores: {'{nome}'} {'{ref}'} {'{valor}'} {'{vencimento}'} {'{loja}'}.
          </p>
        </div>
        <button
          type="button"
          onClick={onSave}
          disabled={saving || loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className={`w-3.5 h-3.5 flex items-center justify-center ${saving ? 'animate-spin' : ''}`}>
            <i className={saving ? 'ri-loader-4-line' : 'ri-save-line'}></i>
          </span>
          Salvar
        </button>
      </div>

      {error && <p className="px-4 py-2 text-[11px] text-red-700 bg-red-50 border-b border-red-200">{error}</p>}
      {notice && (
        <div className="px-4 py-2 text-[11px] text-green-700 bg-green-50 border-b border-green-200 flex items-center gap-2">
          <i className="ri-checkbox-circle-line"></i>
          <span className="flex-1">{notice}</span>
          <button onClick={onDismissNotice} className="cursor-pointer"><i className="ri-close-line"></i></button>
        </div>
      )}

      {loading ? (
        <div className="px-4 py-6 text-center text-foreground-400 text-xs">
          <i className="ri-loader-4-line animate-spin"></i> Carregando eventos...
        </div>
      ) : (
        <ul className="divide-y divide-background-100">
          {keys.map((key) => {
            const ev = events[key];
            const expanded = open === key;
            return (
              <li key={key}>
                <div className="flex items-start gap-3 px-4 py-2.5">
                  <span className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${ev.enabled ? 'bg-green-100 text-green-700' : 'bg-background-100 text-foreground-400'}`}>
                    <i className={`${EVENT_ICONS[key] || 'ri-notification-3-line'} text-sm`}></i>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground-900">{ev.label}</p>
                    <p className="text-[11px] text-foreground-400">{ev.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(expanded ? null : key)}
                    className="px-2 py-1 text-[10px] font-semibold text-foreground-500 border border-background-200/70 rounded-md hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Texto
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={ev.enabled}
                    onClick={() => onUpdate(key, { enabled: !ev.enabled })}
                    title={ev.enabled ? 'Desligar envio automático' : 'Ligar envio automático'}
                    className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer flex-shrink-0 ${ev.enabled ? 'bg-green-500' : 'bg-background-200'}`}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${ev.enabled ? 'left-[1.125rem]' : 'left-0.5'}`}></span>
                  </button>
                </div>
                {expanded && (
                  <div className="px-4 pb-3 pl-[3.75rem]">
                    <textarea
                      value={ev.template}
                      onChange={(e) => onUpdate(key, { template: e.target.value })}
                      rows={3}
                      maxLength={500}
                      className="w-full px-2.5 py-2 text-xs bg-background-100 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 resize-none"
                    />
                    <p className="text-[10px] text-foreground-400 text-right mt-1">{ev.template.length}/500</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}