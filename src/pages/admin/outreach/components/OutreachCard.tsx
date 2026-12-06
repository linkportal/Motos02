import { useState } from 'react';
import type { OutreachOC } from '@/hooks/useOutreachQueue';
import { buildSupplierOCMessage, formatMoney } from '@/utils/outreach';
import { buildWhatsAppLink } from '@/utils/whatsapp';

interface OutreachCardProps {
  oc: OutreachOC;
  onSent: (id: number) => Promise<void>;
  onReopen: (id: number) => Promise<void>;
  onEditContact: (oc: OutreachOC) => void;
}

const isPending = (oc: OutreachOC) => oc.status === 'rascunho';

export default function OutreachCard({ oc, onSent, onReopen, onEditContact }: OutreachCardProps) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const message = buildSupplierOCMessage(oc);
  const waLink = oc.supplier_phone ? buildWhatsAppLink(oc.supplier_phone, message) : '';
  const mailLink = oc.supplier_email
    ? `mailto:${oc.supplier_email}?subject=${encodeURIComponent(
        `${oc.order_number || `OC #${oc.id}`} — Pedido de Compra`
      )}&body=${encodeURIComponent(message)}`
    : '';
  const hasContact = Boolean(waLink || mailLink);
  const pending = isPending(oc);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // clipboard indisponível
    }
  };

  const handleSent = async () => {
    setBusy(true);
    try {
      await onSent(oc.id);
    } finally {
      setBusy(false);
    }
  };

  const handleReopen = async () => {
    setBusy(true);
    try {
      await onReopen(oc.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-background-50 border border-background-200/70 rounded-xl p-4 md:p-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        {/* Identificação */}
        <div className="flex items-start gap-3 min-w-0">
          <span
            className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
              oc.source_order_id ? 'bg-primary-100 text-primary-700' : 'bg-secondary-100 text-secondary-700'
            }`}
          >
            <i className={oc.source_order_id ? 'ri-send-plane-line' : 'ri-shopping-basket-2-line'}></i>
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-heading font-semibold text-foreground-900 text-sm">
                {oc.order_number || `OC #${oc.id}`}
              </h3>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
                  oc.source_order_id ? 'bg-primary-100 text-primary-700' : 'bg-secondary-100 text-secondary-700'
                }`}
              >
                {oc.source_order_id ? `Dropshipping · venda #${oc.source_order_id}` : 'Compra / garimpo'}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
                  pending ? 'bg-accent-100 text-accent-700' : 'bg-green-100 text-green-700'
                }`}
              >
                {pending ? 'Pendente de envio' : 'Enviada'}
              </span>
            </div>
            <p className="text-xs text-foreground-500 mt-1 truncate">{oc.supplier_name}</p>
            <p className="text-[10px] text-foreground-400 mt-0.5">
              {new Date(oc.created_at).toLocaleDateString('pt-BR')} · {oc.items.length} item(ns)
            </p>
          </div>
        </div>

        {/* Total */}
        <div className="text-left sm:text-right flex-shrink-0">
          <p className="text-[10px] uppercase tracking-wide text-foreground-400">Total</p>
          <p className="font-heading font-bold text-lg text-foreground-900 whitespace-nowrap">
            {formatMoney(oc.total, oc.currency)}
          </p>
        </div>
      </div>

      {/* Itens */}
      {oc.items.length > 0 && (
        <div className="mt-3 bg-background-100/50 rounded-lg px-3 py-2 space-y-1">
          {oc.items.map((it, idx) => (
            <div key={idx} className="flex items-center justify-between gap-2 text-xs">
              <span className="text-foreground-700 truncate">
                {it.quantity}x {it.product_name}
              </span>
              <span className="text-foreground-500 whitespace-nowrap">{formatMoney(it.total_price, oc.currency)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Contato */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-foreground-500">
        {oc.supplier_email && (
          <span className="inline-flex items-center gap-1"><span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-mail-line"></i></span>{oc.supplier_email}</span>
        )}
        {oc.supplier_phone && (
          <span className="inline-flex items-center gap-1"><span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-phone-line"></i></span>{oc.supplier_phone}</span>
        )}
        {oc.supplier_website && (
          <a href={oc.supplier_website} target="_blank" rel="nofollow noopener noreferrer" className="inline-flex items-center gap-1 text-primary-600 hover:underline cursor-pointer">
            <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-global-line"></i></span>Site do fornecedor
          </a>
        )}
        {!oc.supplier_email && !oc.supplier_phone && (
          <span className="inline-flex items-center gap-1 text-accent-600 font-medium">
            <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-alert-line"></i></span>
            Sem e-mail e sem telefone — complete o contato para acionar
          </span>
        )}
      </div>

      {/* Ações */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {waLink && (
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-primary-500 text-background-50 hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-whatsapp-line"></i></span>
            WhatsApp
          </a>
        )}
        {mailLink && (
          <a
            href={mailLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-secondary-100 text-secondary-800 hover:bg-secondary-200 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-mail-send-line"></i></span>
            E-mail
          </a>
        )}
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-background-100 text-foreground-600 hover:bg-background-200 transition-colors whitespace-nowrap cursor-pointer"
        >
          <span className="w-4 h-4 flex items-center justify-center">
            <i className={copied ? 'ri-check-line' : 'ri-file-copy-line'}></i>
          </span>
          {copied ? 'Copiado' : 'Copiar mensagem'}
        </button>
        <button
          type="button"
          onClick={() => onEditContact(oc)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-foreground-600 border border-background-200/70 hover:bg-background-100 transition-colors whitespace-nowrap cursor-pointer"
        >
          <span className="w-4 h-4 flex items-center justify-center"><i className="ri-contacts-book-line"></i></span>
          {hasContact ? 'Editar contato' : 'Completar contato'}
        </button>

        <div className="ml-auto">
          {pending ? (
            <button
              type="button"
              onClick={handleSent}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-green-700 border border-green-200 hover:bg-green-50 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              {busy ? (
                <span className="w-4 h-4 flex items-center justify-center animate-spin"><i className="ri-loader-4-line"></i></span>
              ) : (
                <span className="w-4 h-4 flex items-center justify-center"><i className="ri-check-double-line"></i></span>
              )}
              Marcar como enviada
            </button>
          ) : (
            <button
              type="button"
              onClick={handleReopen}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-foreground-500 hover:text-foreground-700 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-arrow-go-back-line"></i></span>
              Reabrir (pendente)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}