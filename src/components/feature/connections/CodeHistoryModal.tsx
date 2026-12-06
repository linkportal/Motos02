import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '@/components/base/ConfirmDialog';
import type { ChannelSite, CodeVersion } from '@/hooks/useChannelSites';

interface CodeHistoryModalProps {
  site: ChannelSite;
  onSaveCode: (id: number, code: string, note?: string) => Promise<{ ok: boolean; error?: string }>;
  onListVersions: (id: number) => Promise<{ ok: boolean; versions?: CodeVersion[]; error?: string }>;
  onRestoreVersion: (id: number, versionId: number) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

function fmt(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Editor do trecho de código sincronizado com o canal + HISTÓRICO DE VERSÕES.
 * Cada salvamento cria uma versão; é possível visualizar e restaurar qualquer
 * versão anterior (a restauração também entra como nova versão).
 */
export default function CodeHistoryModal({
  site,
  onSaveCode,
  onListVersions,
  onRestoreVersion,
  onClose,
}: CodeHistoryModalProps) {
  const [code, setCode] = useState(site.codeSnippet || '');
  const [baseline, setBaseline] = useState(site.codeSnippet || '');
  const [note, setNote] = useState('');
  const [versions, setVersions] = useState<CodeVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<CodeVersion | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<CodeVersion | null>(null);

  const loadVersions = useCallback(async () => {
    setLoading(true);
    const res = await onListVersions(site.id);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Não foi possível carregar o histórico.');
      return;
    }
    setVersions(res.versions || []);
  }, [onListVersions, site.id]);

  useEffect(() => {
    loadVersions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [site.id]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    const res = await onSaveCode(site.id, code, note.trim() || undefined);
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Não foi possível salvar o código.');
      return;
    }
    setNote('');
    setBaseline(code);
    setNotice('Código salvo e nova versão registrada.');
    loadVersions();
  };

  const handleRestore = async () => {
    if (!restoreTarget) return;
    setError(null);
    setNotice(null);
    const res = await onRestoreVersion(site.id, restoreTarget.id);
    setRestoreTarget(null);
    if (!res.ok) {
      setError(res.error || 'Não foi possível restaurar a versão.');
      return;
    }
    const picked = versions.find((v) => v.id === restoreTarget.id);
    if (picked) {
      setCode(picked.code);
      setBaseline(picked.code);
    }
    setPreview(null);
    setNotice('Versão restaurada.');
    loadVersions();
  };

  const dirty = code !== baseline;

  return (
    <div className="fixed inset-0 z-[78] flex items-start sm:items-center justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      <div
        className="bg-background-50 rounded-xl w-full max-w-5xl my-6 border border-background-200/70"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-background-200/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-secondary-100 text-secondary-700 flex items-center justify-center flex-shrink-0">
              <i className="ri-code-s-slash-line text-sm"></i>
            </span>
            <div className="min-w-0">
              <p className="font-heading font-semibold text-foreground-900 text-sm truncate">Código sincronizado</p>
              <p className="text-[11px] text-foreground-400 truncate">{site.name} · histórico de versões</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer flex-shrink-0"
            aria-label="Fechar"
          >
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200">
              <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className="ri-error-warning-line"></i>
              </span>
              <span className="flex-1 leading-relaxed">{error}</span>
            </div>
          )}
          {notice && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg text-xs bg-green-50 text-green-700 border border-green-200">
              <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className="ri-checkbox-circle-line"></i>
              </span>
              <span className="flex-1 leading-relaxed">{notice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            {/* Editor */}
            <div className="lg:col-span-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-foreground-500">Editor</span>
                <span className="text-[10px] text-foreground-400">{code.length}/20000 caracteres</span>
              </div>
              <textarea
                rows={16}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={20000}
                spellCheck={false}
                placeholder="Cole aqui o trecho de código/integração usado neste site."
                className="w-full px-3 py-2 rounded-md border border-background-200/70 bg-background-50 text-foreground-900 font-mono text-[11px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-300"
              />
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={200}
                placeholder="Descrição desta versão (opcional) — ex.: ajuste do mapeamento de categorias"
                className="w-full px-3 py-2 text-xs rounded-md border border-background-200/70 bg-background-50 text-foreground-900 placeholder:text-foreground-400 focus:outline-none focus:ring-2 focus:ring-primary-300"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-md text-xs font-semibold text-foreground-600 border border-background-200/70 hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || !dirty}
                  title={dirty ? 'Salvar e registrar versão' : 'Nada alterado desde a última versão'}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-primary-500 text-background-50 hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className={`w-4 h-4 flex items-center justify-center ${saving ? 'animate-spin' : ''}`}>
                    <i className={saving ? 'ri-loader-4-line' : 'ri-save-line'}></i>
                  </span>
                  Salvar versão
                </button>
              </div>
            </div>

            {/* Histórico */}
            <div className="lg:col-span-2">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-foreground-500">Histórico</span>
                <button
                  type="button"
                  onClick={loadVersions}
                  disabled={loading}
                  className="w-6 h-6 flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-background-100 disabled:opacity-50 cursor-pointer"
                  title="Recarregar histórico"
                >
                  <i className={`ri-refresh-line text-sm ${loading ? 'animate-spin' : ''}`}></i>
                </button>
              </div>

              <div className="border border-background-200/70 rounded-lg overflow-hidden max-h-[380px] overflow-y-auto">
                {loading && (
                  <p className="px-3 py-6 text-center text-xs text-foreground-400">Carregando versões...</p>
                )}
                {!loading && versions.length === 0 && (
                  <p className="px-3 py-6 text-center text-xs text-foreground-400">
                    Nenhuma versão salva ainda. Salve o código para criar a primeira.
                  </p>
                )}
                {!loading &&
                  versions.map((v, idx) => (
                    <div
                      key={v.id}
                      className={`px-3 py-2.5 ${idx !== versions.length - 1 ? 'border-b border-background-100' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-foreground-800">
                            {idx === 0 ? 'Versão atual' : `Versão #${v.id}`}
                          </p>
                          <p className="text-[10px] text-foreground-400">{fmt(v.createdAt)} · {v.length} caracteres</p>
                          {v.note && <p className="text-[10px] text-foreground-500 mt-0.5 line-clamp-2">{v.note}</p>}
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreview(preview?.id === v.id ? null : v)}
                            className="w-6 h-6 flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-background-100 cursor-pointer"
                            title="Visualizar versão"
                          >
                            <i className="ri-eye-line text-sm"></i>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRestoreTarget(v)}
                            className="w-6 h-6 flex items-center justify-center rounded-md text-foreground-400 hover:text-accent-700 hover:bg-accent-100/60 cursor-pointer"
                            title="Restaurar esta versão"
                          >
                            <i className="ri-history-line text-sm"></i>
                          </button>
                        </div>
                      </div>
                      {preview?.id === v.id && (
                        <pre className="mt-2 px-2 py-2 rounded-md bg-background-100 text-[10px] text-foreground-700 font-mono whitespace-pre-wrap break-all max-h-40 overflow-y-auto">
                          {v.code || '(vazio)'}
                        </pre>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {restoreTarget && (
        <ConfirmDialog
          title="Restaurar versão"
          message={`Voltar o código deste site para a versão de ${fmt(restoreTarget.createdAt)}? A versão atual continua salva no histórico.`}
          confirmLabel="Restaurar"
          onConfirm={handleRestore}
          onClose={() => setRestoreTarget(null)}
        />
      )}
    </div>
  );
}