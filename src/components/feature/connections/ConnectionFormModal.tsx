import { useMemo, useState } from 'react';
import type { ChannelSite, ChannelType, SiteInput } from '@/hooks/useChannelSites';
import type { ConnectionCatalogItem } from './types';

interface ConnectionFormModalProps {
  /** Site em edição. Sem valor = site novo. */
  initial?: ChannelSite | null;
  catalog: ConnectionCatalogItem[];
  existing: ChannelSite[];
  /** Canal já escolhido quando o site é criado a partir de uma linha do canal. */
  presetChannelKey?: string;
  presetType?: ChannelType;
  onSave: (input: SiteInput) => Promise<{ ok: boolean; error?: string }>;
  onTest?: (id: number) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const field =
  'w-full px-3 py-2 text-sm rounded-md border border-background-200/70 bg-background-50 text-foreground-900 placeholder:text-foreground-400 focus:outline-none focus:ring-2 focus:ring-primary-300';
const labelCls = 'block text-[11px] font-semibold uppercase tracking-wide text-foreground-500 mb-1.5';

/**
 * Formulário de SITE (canal + site + chave). Aqui ficam apenas os dados do
 * site — as tabelas afetadas são definidas em "Sincronização por Assunto".
 * "Testar Canal", "Salvar" e "Cancelar" ficam juntos neste formulário.
 */
export default function ConnectionFormModal({
  initial,
  catalog,
  existing,
  presetChannelKey,
  presetType,
  onSave,
  onTest,
  onClose,
}: ConnectionFormModalProps) {
  const isEdit = Boolean(initial?.id);

  const presetItem = presetChannelKey ? catalog.find((c) => c.key === presetChannelKey) || null : null;

  const [type, setType] = useState<ChannelType>(initial?.channelType || presetItem?.type || presetType || 'sales');
  const [channelKey, setChannelKey] = useState(initial?.channelKey || presetItem?.key || '');
  const [name, setName] = useState(initial?.name || (presetItem ? `${presetItem.name} — site principal` : ''));
  const [siteUrl, setSiteUrl] = useState(initial?.siteUrl || presetItem?.defaultUrl || '');
  const [siteId, setSiteId] = useState(initial?.siteId || '');
  const [apiKey, setApiKey] = useState('');
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const options = useMemo(() => catalog.filter((c) => c.type === type), [catalog, type]);
  const selected = options.find((o) => o.key === channelKey) || null;

  const pickChannel = (key: string) => {
    setChannelKey(key);
    const item = options.find((o) => o.key === key);
    if (!item) return;
    if (!name.trim()) setName(item.name);
    if (!siteUrl.trim() && item.defaultUrl) setSiteUrl(item.defaultUrl);
  };

  const changeType = (next: ChannelType) => {
    setType(next);
    setChannelKey('');
    setError(null);
    setNotice(null);
  };

  const handleSave = async () => {
    if (!channelKey) {
      setError('Escolha o canal (ex.: Wix.com, WhatsApp, 1688).');
      return;
    }
    if (!name.trim()) {
      setError('Dê um nome para identificar este site.');
      return;
    }
    // Preserva as tabelas já configuradas para este site (definidas em Assunto).
    const sibling = existing.find((s) => s.channelType === type && s.channelKey === channelKey);
    const affectedTables =
      initial?.affectedTables && initial.affectedTables.length > 0
        ? initial.affectedTables
        : sibling?.affectedTables && sibling.affectedTables.length > 0
          ? sibling.affectedTables
          : ['products'];

    setSaving(true);
    setError(null);
    const res = await onSave({
      id: initial?.id,
      channelType: type,
      channelKey,
      channelName: selected?.name || channelKey,
      name: name.trim(),
      siteUrl: siteUrl.trim(),
      siteId: siteId.trim(),
      apiKey: apiKey.trim() || undefined,
      affectedTables,
      codeSnippet: initial?.codeSnippet || '',
      enabled,
      isPrimary: initial?.isPrimary ?? existing.filter((s) => s.channelType === type && s.channelKey === channelKey).length === 0,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Não foi possível salvar o site.');
      return;
    }
    onClose();
  };

  const handleTest = async () => {
    if (!initial?.id || !onTest) {
      setError('Salve o site primeiro para poder testar.');
      return;
    }
    setTesting(true);
    setError(null);
    setNotice(null);
    const res = await onTest(initial.id);
    setTesting(false);
    if (res.ok) setNotice('Site OK — o canal respondeu corretamente.');
    else setError(res.error || 'O site falhou.');
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-start sm:items-center justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      <div
        className="bg-background-50 rounded-xl w-full max-w-2xl my-6 border border-background-200/70"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-background-200/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0">
              <i className={`${selected?.icon || 'ri-plug-line'} text-primary-600 text-sm`}></i>
            </span>
            <div className="min-w-0">
              <p className="font-heading font-semibold text-foreground-900 text-sm truncate">
                {isEdit ? 'Editar site' : 'Novo site'}
              </p>
              <p className="text-[11px] text-foreground-400 truncate">
                {isEdit ? initial?.name : 'Escolha o canal e informe os dados do site'}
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

          <div>
            <span className={labelCls}>Tipo de canal</span>
            <div className="inline-flex bg-background-100 rounded-full p-1">
              {(['sales', 'purchase'] as ChannelType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={isEdit}
                  onClick={() => changeType(t)}
                  className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                    type === t ? 'bg-primary-500 text-background-50' : 'text-foreground-500 hover:text-foreground-800'
                  }`}
                >
                  {t === 'sales' ? 'Vendas' : 'Compras'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0">
              <label className={labelCls} htmlFor="conn-channel">Canal</label>
              <select
                id="conn-channel"
                className={`${field} cursor-pointer`}
                value={channelKey}
                disabled={isEdit}
                onChange={(e) => pickChannel(e.target.value)}
              >
                <option value="">Selecione o canal...</option>
                {options.map((o) => (
                  <option key={o.key} value={o.key}>{o.name}</option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label className={labelCls} htmlFor="conn-name">Nome do site</label>
              <input
                id="conn-name"
                className={field}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Loja nova Wix"
              />
            </div>
            <div className="min-w-0">
              <label className={labelCls} htmlFor="conn-url">Endereço do site</label>
              <input
                id="conn-url"
                className={field}
                value={siteUrl}
                onChange={(e) => setSiteUrl(e.target.value)}
                placeholder="https://minhaloja.com.br"
              />
            </div>
            <div className="min-w-0">
              <label className={labelCls} htmlFor="conn-id">ID do site</label>
              <input
                id="conn-id"
                className={field}
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                placeholder="Ex.: Wix Site ID / ID da loja"
              />
            </div>
          </div>

          <div className="min-w-0">
            <label className={labelCls} htmlFor="conn-key">Chave de API</label>
            <input
              id="conn-key"
              type="password"
              autoComplete="new-password"
              className={field}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={initial?.hasKey ? `Chave atual ••••${initial.apiKeyLast4} — deixe vazio para manter` : 'Cole a chave de API deste site'}
            />
            <p className="text-[10px] text-foreground-400 mt-1">
              A chave é criptografada no Backend. O navegador só mostra os 4 últimos dígitos.
            </p>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-foreground-600 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-3.5 h-3.5 accent-primary-500 cursor-pointer"
            />
            Site ativo
          </label>

          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing || saving}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold text-foreground-600 border border-background-200/70 hover:bg-background-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className={`w-4 h-4 flex items-center justify-center ${testing ? 'animate-spin' : ''}`}>
                <i className={testing ? 'ri-loader-4-line' : 'ri-link'}></i>
              </span>
              Testar Canal
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-md text-xs font-semibold text-foreground-600 border border-background-200/70 hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 rounded-md text-xs font-semibold bg-primary-500 text-background-50 hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                {saving ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}