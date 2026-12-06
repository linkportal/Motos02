import { useState } from 'react';
import { AUTH_FLOW_OPTIONS, authFlowLabel, hasRealIntegration, type AuthFlow } from '@/config/connectionGuides';
import {
  CHANNEL_KIND_OPTIONS,
  COUNTRY_SUGGESTIONS,
  CURRENCY_OPTIONS,
  DEFAULT_CHANNEL_ACCENT,
  DEFAULT_CHANNEL_ICON,
  type ChannelKind,
  type PurchaseChannelMeta,
} from '@/lib/purchaseChannels';

const inputCls =
  'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 box-border';
const labelCls = 'block text-[11px] font-semibold uppercase tracking-wide text-foreground-500 mb-1.5';

export interface ConnectionDraft {
  name: string;
  kind: ChannelKind;
  auth_flow: AuthFlow;
  country: string;
  currency: string;
  url: string;
  icon: string;
  explain: string;
  stepsText: string;
  docs_url: string;
  id_label: string;
  key_label: string;
  url_hint: string;
  active: boolean;
  integrated: boolean;
}

function toDraft(connection?: PurchaseChannelMeta | null): ConnectionDraft {
  return {
    name: connection?.name || '',
    kind: connection?.kind || 'both',
    auth_flow: (connection?.auth_flow || 'api_key') as AuthFlow,
    country: connection?.country || 'Brasil',
    currency: connection?.currency || 'BRL',
    url: connection?.url || '',
    icon: connection?.icon || DEFAULT_CHANNEL_ICON,
    explain: connection?.explain || '',
    stepsText: (connection?.steps || []).join('\n'),
    docs_url: connection?.docs_url || '',
    id_label: connection?.id_label || 'ID do canal',
    key_label: connection?.key_label || 'Chave de API',
    url_hint: connection?.url_hint || '',
    active: connection?.active !== false,
    integrated: connection?.integrated ?? hasRealIntegration(connection?.id),
  };
}

interface ConnectionFormModalProps {
  /** Conexão em edição. `null` = nova conexão. */
  connection: PurchaseChannelMeta | null;
  saving: boolean;
  onSave: (channel: PurchaseChannelMeta) => Promise<{ ok: boolean; error?: string }>;
  onSaved: (message: string) => void;
  onClose: () => void;
}

export default function ConnectionFormModal({
  connection,
  saving,
  onSave,
  onSaved,
  onClose,
}: ConnectionFormModalProps) {
  const [draft, setDraft] = useState<ConnectionDraft>(() => toDraft(connection));
  const [error, setError] = useState<string | null>(null);

  const patch = (p: Partial<ConnectionDraft>) => setDraft((prev) => ({ ...prev, ...p }));

  const handleSave = async () => {
    const name = draft.name.trim();
    if (!name) {
      setError('Informe o nome da conexão.');
      return;
    }
    if (!draft.explain.trim()) {
      setError('Escreva a explicação da conexão: é ela que aparece no formulário do canal.');
      return;
    }
    setError(null);

    const steps = draft.stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await onSave({
      id: connection?.id || name,
      name,
      kind: draft.kind,
      country: draft.country.trim() || 'Brasil',
      currency: draft.currency,
      url: draft.url.trim(),
      match: connection?.match || name.toLowerCase(),
      icon: draft.icon.trim() || DEFAULT_CHANNEL_ICON,
      accent: connection?.accent || DEFAULT_CHANNEL_ACCENT,
      active: draft.active,
      integrated: draft.integrated,
      notes: connection?.notes || '',
      last_synced_at: connection?.last_synced_at ?? null,
      supplier_count: connection?.supplier_count || 0,
      client_count: connection?.client_count || 0,
      explain: draft.explain.trim(),
      steps,
      docs_url: draft.docs_url.trim(),
      auth_flow: draft.auth_flow,
      id_label: draft.id_label.trim() || 'ID do canal',
      key_label: draft.key_label.trim() || 'Chave',
      url_hint: draft.url_hint.trim(),
    });

    if (!res.ok) {
      setError(res.error || 'Não foi possível salvar a conexão.');
      return;
    }
    onSaved(connection ? 'Conexão atualizada.' : 'Conexão criada.');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-start sm:items-center justify-center bg-black/40 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-background-50 rounded-xl w-full max-w-3xl my-6 border border-background-200/70 box-border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-background-200/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0">
              <i className={`${draft.icon || DEFAULT_CHANNEL_ICON} text-primary-600`}></i>
            </span>
            <div className="min-w-0">
              <p className="font-heading font-semibold text-foreground-900 text-sm truncate">
                {connection ? 'Editar conexão' : 'Nova conexão'}
              </p>
              <p className="text-[11px] text-foreground-400 truncate">
                A explicação escrita aqui é a que orienta quem cria um canal.
              </p>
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

        <div className="px-5 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {error && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200">
              <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className="ri-error-warning-line"></i>
              </span>
              <span className="flex-1 leading-relaxed">{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0 sm:col-span-2">
              <label className={labelCls} htmlFor="cn-name">Nome da conexão *</label>
              <input
                id="cn-name"
                className={inputCls}
                value={draft.name}
                onChange={(e) => patch({ name: e.target.value })}
                placeholder="Ex: Wix.com, Bling (ERP), Shopee..."
              />
            </div>

            <div className="min-w-0">
              <label className={labelCls} htmlFor="cn-kind">Como é usada</label>
              <select
                id="cn-kind"
                className={`${inputCls} cursor-pointer`}
                value={draft.kind}
                onChange={(e) => patch({ kind: e.target.value as ChannelKind })}
              >
                {CHANNEL_KIND_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label className={labelCls} htmlFor="cn-auth">Forma de acesso</label>
              <select
                id="cn-auth"
                className={`${inputCls} cursor-pointer`}
                value={draft.auth_flow}
                onChange={(e) => patch({ auth_flow: e.target.value as AuthFlow })}
              >
                {AUTH_FLOW_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <p className="text-[10px] text-foreground-400 mt-1 leading-relaxed">
                Hoje: {authFlowLabel(draft.auth_flow)}.
              </p>
            </div>

            <div className="min-w-0 sm:col-span-2">
              <label className={labelCls} htmlFor="cn-explain">Explicação da conexão *</label>
              <textarea
                id="cn-explain"
                rows={4}
                maxLength={900}
                className={`${inputCls} resize-none`}
                value={draft.explain}
                onChange={(e) => patch({ explain: e.target.value })}
                placeholder="O que é esta conexão, o que entra e o que sai por ela..."
              />
              <p className="text-[10px] text-foreground-400 mt-1">{draft.explain.length}/900 caracteres</p>
            </div>

            <div className="min-w-0 sm:col-span-2">
              <label className={labelCls} htmlFor="cn-steps">Como conectar (um passo por linha)</label>
              <textarea
                id="cn-steps"
                rows={6}
                maxLength={1400}
                className={`${inputCls} resize-none font-mono text-[12px]`}
                value={draft.stepsText}
                onChange={(e) => patch({ stepsText: e.target.value })}
                placeholder={'Entre em developer... e crie um aplicativo\nCopie o Client ID\nCopie o Client Secret'}
              />
              <p className="text-[10px] text-foreground-400 mt-1 leading-relaxed">
                Cada linha vira um passo numerado na explicação mostrada no formulário do canal.
              </p>
            </div>

            <div className="min-w-0 sm:col-span-2">
              <label className={labelCls} htmlFor="cn-docs">Link da documentação / onde pegar os dados</label>
              <input
                id="cn-docs"
                className={inputCls}
                value={draft.docs_url}
                onChange={(e) => patch({ docs_url: e.target.value })}
                placeholder="https://developer..."
              />
            </div>

            <div className="min-w-0">
              <label className={labelCls} htmlFor="cn-id-label">Rótulo do campo ID</label>
              <input
                id="cn-id-label"
                className={inputCls}
                value={draft.id_label}
                onChange={(e) => patch({ id_label: e.target.value })}
                placeholder="Ex: ID do canal (Client ID)"
              />
            </div>

            <div className="min-w-0">
              <label className={labelCls} htmlFor="cn-key-label">Rótulo do campo Chave</label>
              <input
                id="cn-key-label"
                className={inputCls}
                value={draft.key_label}
                onChange={(e) => patch({ key_label: e.target.value })}
                placeholder="Ex: Chave (Client Secret)"
              />
            </div>

            <div className="min-w-0 sm:col-span-2">
              <label className={labelCls} htmlFor="cn-url">Endereço padrão</label>
              <input
                id="cn-url"
                className={inputCls}
                value={draft.url}
                onChange={(e) => patch({ url: e.target.value })}
                placeholder="https://..."
              />
              <input
                className={`${inputCls} mt-2`}
                value={draft.url_hint}
                onChange={(e) => patch({ url_hint: e.target.value })}
                placeholder="Texto de apoio do campo Endereço no cadastro do canal"
              />
            </div>

            <div className="min-w-0">
              <label className={labelCls} htmlFor="cn-country">País</label>
              <input
                id="cn-country"
                list="connection-countries"
                className={inputCls}
                value={draft.country}
                onChange={(e) => patch({ country: e.target.value })}
                placeholder="Ex: Brasil"
              />
              <datalist id="connection-countries">
                {COUNTRY_SUGGESTIONS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div className="min-w-0">
              <label className={labelCls} htmlFor="cn-currency">Moeda</label>
              <select
                id="cn-currency"
                className={`${inputCls} cursor-pointer`}
                value={draft.currency}
                onChange={(e) => patch({ currency: e.target.value })}
              >
                {!CURRENCY_OPTIONS.some((o) => o.value === draft.currency) && draft.currency && (
                  <option value={draft.currency}>{draft.currency}</option>
                )}
                {CURRENCY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div className="min-w-0 sm:col-span-2">
              <label className={labelCls} htmlFor="cn-icon">Ícone</label>
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-lg bg-background-100 flex items-center justify-center flex-shrink-0">
                  <i className={`${draft.icon || DEFAULT_CHANNEL_ICON} text-foreground-600`}></i>
                </span>
                <input
                  id="cn-icon"
                  className={inputCls}
                  value={draft.icon}
                  onChange={(e) => patch({ icon: e.target.value })}
                  placeholder="ri-plug-2-line"
                />
              </div>
              <p className="text-[10px] text-foreground-400 mt-1 leading-relaxed">
                Nome do ícone do Remix Icon, por exemplo ri-windows-line, ri-database-2-line.
              </p>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-foreground-600 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => patch({ active: e.target.checked })}
                className="w-3.5 h-3.5 accent-primary-500 cursor-pointer"
              />
              Conexão disponível para novos canais
            </label>

            <div className="min-w-0 sm:col-span-2 rounded-lg border border-background-200/70 bg-background-100/60 px-3 py-2.5">
              <label className="inline-flex items-center gap-2 text-xs text-foreground-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.integrated}
                  onChange={(e) => patch({ integrated: e.target.checked })}
                  className="w-3.5 h-3.5 accent-primary-500 cursor-pointer"
                />
                Esta conexão já tem integração automática
              </label>
              <p className="text-[10px] text-foreground-400 mt-1 leading-relaxed">
                Marcado: o canal sincroniza sozinho (receber e enviar). Desmarcado: aparece um aviso no formulário do
                canal explicando que os dados entram por importação ou digitação.
              </p>
            </div>
          </div>
        </div>

        <div className="px-5 py-4 border-t border-background-200/70 flex items-center justify-end gap-2.5">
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
            className="px-4 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            {saving ? 'Salvando...' : 'Salvar conexão'}
          </button>
        </div>
      </div>
    </div>
  );
}