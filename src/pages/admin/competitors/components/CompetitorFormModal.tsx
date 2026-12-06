import { useState } from 'react';
import type { Competitor } from '@/hooks/useCompetitors';

interface CompetitorFormModalProps {
  editing: Competitor | null;
  saving: boolean;
  onClose: () => void;
  onSave: (data: Record<string, unknown>) => void;
}

const inputCls = 'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900';

const PLATFORMS = ['Loja Online', 'Canal de vendas', 'Redes Sociais', 'Loja Física', 'Outro'];

export default function CompetitorFormModal({ editing, saving, onClose, onSave }: CompetitorFormModalProps) {
  const [name, setName] = useState(editing?.name || '');
  const [storeUrl, setStoreUrl] = useState(editing?.store_url || '');
  const [platform, setPlatform] = useState(editing?.platform || 'Loja Online');
  const [country, setCountry] = useState(editing?.country || 'Brasil');
  const [notes, setNotes] = useState(editing?.notes || '');
  const [active, setActive] = useState(editing?.active ?? true);
  const [err, setErr] = useState<string | null>(null);

  const handleSave = () => {
    if (!name.trim()) {
      setErr('Informe o nome do concorrente.');
      return;
    }
    setErr(null);
    onSave({
      id: editing?.id,
      name: name.trim(),
      store_url: storeUrl.trim(),
      platform,
      country: country.trim(),
      notes: notes.trim(),
      active,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-background-50 rounded-xl w-full max-w-lg my-8 shadow-lg border border-background-200/70" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70">
          <h3 className="font-heading font-semibold text-foreground-900 text-base flex items-center gap-2">
            <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-primary-100 text-primary-600">
              <i className="ri-store-2-line text-sm"></i>
            </span>
            {editing ? 'Editar concorrente' : 'Novo concorrente'}
          </h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {err && (
            <div className="px-3 py-2.5 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {err}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Nome do concorrente *</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: E-Bike Brasil" className={inputCls} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Endereço do site (loja)</label>
            <input type="text" value={storeUrl} onChange={(e) => setStoreUrl(e.target.value)} placeholder="https://..." className={inputCls} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Canal</label>
              <select value={platform} onChange={(e) => setPlatform(e.target.value)} className={`${inputCls} cursor-pointer`}>
                {!PLATFORMS.includes(platform) && platform && (
                  <option value={platform}>{platform}</option>
                )}
                {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-700 mb-1.5">País</label>
              <input type="text" value={country} onChange={(e) => setCountry(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-700 mb-1.5">Observações</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={300} placeholder="Notas sobre esse concorrente..." className={`${inputCls} resize-none`} />
          </div>

          <label className="flex items-center gap-2 text-sm text-foreground-700 cursor-pointer">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-primary-500 w-4 h-4" />
            Estou acompanhando este concorrente
          </label>
        </div>

        <div className="px-6 py-4 border-t border-background-200/70 flex items-center justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
            {saving ? 'Salvando...' : editing ? 'Atualizar' : 'Cadastrar'}
          </button>
        </div>
      </div>
    </div>
  );
}