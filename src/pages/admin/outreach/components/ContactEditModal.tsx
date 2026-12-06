import { useState } from 'react';
import type { OutreachOC, ContactPatch } from '@/hooks/useOutreachQueue';

interface ContactEditModalProps {
  oc: OutreachOC;
  onSave: (supplierId: number, patch: ContactPatch) => Promise<void>;
  onClose: () => void;
}

const inputClass =
  'w-full px-3 py-2.5 text-sm rounded-lg border border-background-200/70 bg-background-50 text-foreground-900 placeholder:text-foreground-400 focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent transition-colors';

export default function ContactEditModal({ oc, onSave, onClose }: ContactEditModalProps) {
  const [phone, setPhone] = useState(oc.supplier_phone);
  const [email, setEmail] = useState(oc.supplier_email);
  const [site, setSite] = useState(oc.supplier_website);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setErr(null);
    try {
      await onSave(oc.supplier_id, {
        contact_phone: phone.trim(),
        contact_email: email.trim(),
        website_url: site.trim(),
      });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Erro ao salvar contato.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div
        className="relative bg-background-50 rounded-xl w-full max-w-md border border-background-200/70 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center flex-shrink-0">
              <i className="ri-contacts-book-line"></i>
            </span>
            <div className="min-w-0">
              <h3 className="font-heading font-semibold text-foreground-900 text-sm truncate">Contato do fornecedor</h3>
              <p className="text-xs text-foreground-500 truncate">{oc.supplier_name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"
          >
            <i className="ri-close-line"></i>
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="oc_phone" className="block text-xs font-semibold text-foreground-700 mb-1.5">
              Telefone (WhatsApp)
            </label>
            <input
              id="oc_phone"
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
              placeholder="+55 11 99999-9999"
            />
          </div>
          <div>
            <label htmlFor="oc_email" className="block text-xs font-semibold text-foreground-700 mb-1.5">
              E-mail
            </label>
            <input
              id="oc_email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              placeholder="contato@fornecedor.com"
            />
          </div>
          <div>
            <label htmlFor="oc_site" className="block text-xs font-semibold text-foreground-700 mb-1.5">
              Site
            </label>
            <input
              id="oc_site"
              type="text"
              value={site}
              onChange={(e) => setSite(e.target.value)}
              className={inputClass}
              placeholder="https://www.fornecedor.com"
            />
          </div>
        </div>

        {err && <p className="mt-3 text-xs text-red-600">{err}</p>}

        <div className="flex items-center justify-end gap-3 mt-5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            {saving ? (
              <span className="w-4 h-4 flex items-center justify-center animate-spin"><i className="ri-loader-4-line"></i></span>
            ) : (
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-save-line"></i></span>
            )}
            Salvar contato
          </button>
        </div>
      </div>
    </div>
  );
}