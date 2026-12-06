import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BRANDS, type BrandKey } from '@/config/brands';
import { useStoreProfiles } from '@/hooks/useStoreProfiles';
import { useBrand } from '@/hooks/useBrand';
import type { StoreProfile } from '@/config/storeProfiles';

/** Só aceita endereço absoluto — um link relativo quebra logo/capa no site. */
function isValidMediaUrl(url: string): boolean {
  const v = url.trim();
  if (!v) return true;
  return /^https?:\/\//i.test(v);
}

const inputCls =
  'w-full px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg text-foreground-900 placeholder:text-foreground-400 focus:outline-none focus:border-primary-400';

export default function StorePlatformManager() {
  const { profiles, loading, error, updateProfile } = useStoreProfiles();
  const navigate = useNavigate();
  const { setBrand } = useBrand();
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<StoreProfile>({ name: '', tagline: '', logoUrl: '', coverUrl: '', videoUrl: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const openEditor = (key: string) => {
    setEditing(key);
    setMsg('');
    setForm(profiles[key]);
  };

  const brand = BRANDS.find((b) => b.key === editing) || null;

  const handleSave = async () => {
    if (!editing) return;
    if (!form.name.trim()) {
      setMsg('O nome da loja é obrigatório.');
      return;
    }
    if (!isValidMediaUrl(form.logoUrl) || !isValidMediaUrl(form.coverUrl) || !isValidMediaUrl(form.videoUrl)) {
      setMsg('Os links de logo, capa e vídeo precisam começar com http:// ou https://');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      await updateProfile(editing, {
        name: form.name.trim(),
        tagline: form.tagline,
        logoUrl: form.logoUrl.trim(),
        coverUrl: form.coverUrl.trim(),
        videoUrl: form.videoUrl.trim(),
      });
      setEditing(null);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {error && (
        <div className="px-3 py-2 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200 mb-3">{error}</div>
      )}

      {loading ? (
        <p className="text-sm text-foreground-500 py-6 text-center">Carregando departamentos...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {BRANDS.map((b) => {
            const profile = profiles[b.key];
            const hasMedia = Boolean(profile?.logoUrl || profile?.coverUrl || profile?.videoUrl);
            return (
              <div key={b.key} className="rounded-lg border border-background-200/70 bg-background-100/50 p-3 flex flex-col gap-2">
                <div className="flex items-start gap-2.5">
                  <span className="w-9 h-9 rounded-lg bg-background-50 border border-background-200/70 flex items-center justify-center text-primary-600 flex-shrink-0 overflow-hidden">
                    {profile?.logoUrl ? (
                      <img src={profile.logoUrl} alt={profile.name} className="w-full h-full object-cover" />
                    ) : (
                      <i className={`${b.logoIcon} text-base`}></i>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground-900 truncate">{profile?.name || b.name}</p>
                    <p className="text-[11px] text-foreground-500 line-clamp-2">{profile?.tagline || 'Sem descrição'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-background-50 border border-background-200/70 text-foreground-500 whitespace-nowrap">
                    {b.shortLabel}
                  </span>
                  {hasMedia && (
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-accent-100 text-accent-800 whitespace-nowrap">
                      com mídia
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => openEditor(b.key)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-foreground-700 border border-background-200/70 bg-background-50 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-edit-line"></i></span>
                    Editar informações
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBrand(b.key as BrandKey);
                      navigate('/');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-primary-700 border border-primary-200 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors cursor-pointer whitespace-nowrap"
                    title="Abrir a vitrine com esta loja ativa"
                  >
                    <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-external-link-line"></i></span>
                    Ver no site
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && brand && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="fixed inset-0 bg-foreground-950/40" onClick={() => setEditing(null)} />
          <div className="relative bg-background-50 rounded-xl border border-background-200/70 shadow-xl w-full max-w-lg mt-16 mb-8">
            <div className="flex items-center justify-between px-5 py-4 border-b border-background-200/70">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center">
                  <i className={`${brand.logoIcon} text-sm`}></i>
                </span>
                <div className="min-w-0">
                  <h3 className="font-heading font-semibold text-foreground-900 text-sm truncate">Departamento {brand.shortLabel}</h3>
                  <p className="text-[11px] text-foreground-500 truncate">Informações deste departamento</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-foreground-500 hover:bg-background-100 cursor-pointer"
                aria-label="Fechar"
              >
                <i className="ri-close-line"></i>
              </button>
            </div>

            <div className="p-5 space-y-4">
              {msg && (
                <div className="px-3 py-2 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200">{msg}</div>
              )}

              <div>
                <label className="block text-xs font-medium text-foreground-700 mb-1">Nome da Loja</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className={inputCls}
                  placeholder="Nome exibido no site"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground-700 mb-1">Descrição / Slogan</label>
                <textarea
                  value={form.tagline}
                  onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
                  rows={3}
                  maxLength={500}
                  className={`${inputCls} resize-none`}
                  placeholder="Frase curta que aparece no rodapé e no site"
                />
                <p className="text-[10px] text-foreground-400 mt-1">{form.tagline.length}/500</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground-700 mb-1">Logo (URL da imagem)</label>
                <input
                  value={form.logoUrl}
                  onChange={(e) => setForm((p) => ({ ...p, logoUrl: e.target.value }))}
                  className={inputCls}
                  placeholder="https://.../logo.png"
                />
                {form.logoUrl && isValidMediaUrl(form.logoUrl) && (
                  <div className="mt-2 w-16 h-16 rounded-lg overflow-hidden border border-background-200/70 bg-background-100">
                    <img src={form.logoUrl} alt="Prévia do logo" className="w-full h-full object-cover object-top" />
                  </div>
                )}
                {form.logoUrl && !isValidMediaUrl(form.logoUrl) && (
                  <p className="text-[10px] text-red-600 mt-1">Use um link completo (https://...).</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground-700 mb-1">Imagem de capa / banner (URL)</label>
                <input
                  value={form.coverUrl}
                  onChange={(e) => setForm((p) => ({ ...p, coverUrl: e.target.value }))}
                  className={inputCls}
                  placeholder="https://.../banner.jpg"
                />
                {form.coverUrl && !isValidMediaUrl(form.coverUrl) && (
                  <p className="text-[10px] text-red-600 mt-1">Use um link completo (https://...).</p>
                )}
                {form.coverUrl && (
                  <div className="mt-2 w-full h-24 rounded-lg overflow-hidden border border-background-200/70 bg-background-100">
                    <img src={form.coverUrl} alt="Prévia da capa" className="w-full h-full object-cover object-top" />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground-700 mb-1">Vídeo (URL)</label>
                <input
                  value={form.videoUrl}
                  onChange={(e) => setForm((p) => ({ ...p, videoUrl: e.target.value }))}
                  className={inputCls}
                  placeholder="https://.../video.mp4"
                />
                <p className="text-[10px] text-foreground-400 mt-1">Aceita link direto do vídeo (mp4) ou página incorporável.</p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-background-200/70">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 text-sm font-medium text-foreground-600 hover:bg-background-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <span className="w-4 h-4 flex items-center justify-center"><i className="ri-check-line"></i></span>
                  {busy ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}