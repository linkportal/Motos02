import { useState } from 'react';
import type { ChannelSite, ChannelType, SiteInput } from '@/hooks/useChannelSites';
import type { ChannelMetaOverride } from '@/hooks/useChannelMeta';
import { AFFECTED_TABLES } from '@/config/salesChannels';
import { authFlowLabel } from '@/config/connectionGuides';
import { COUNTRY_SUGGESTIONS, CURRENCY_OPTIONS } from '@/lib/purchaseChannels';
import { useConnections } from '@/hooks/useConnections';
import BlingConnectPanel from './BlingConnectPanel';
import ChannelTableSyncPanel from './ChannelTableSyncPanel';

/**
 * CARTÃO DO CANAL — um único cadastro.
 *
 * Canal e site são a MESMA coisa: um só nome, um só ID e uma só chave. Não há
 * bloco "do canal" e bloco "do site".
 *
 * O campo Conexão fica aqui dentro e diz com quem este canal fala (Wix,
 * Nuvemshop, Bling, Shopee...). É a conexão que define o nome dos campos de
 * acesso (Client ID no Bling, ID da loja no Wix), o país e a moeda sugeridos e
 * o passo a passo mostrado logo abaixo. Vários canais podem usar a mesma
 * conexão: "Wix invistatop" e "Wix olxshop" são dois canais da conexão Wix,
 * cada um com o seu ID e a sua chave.
 */
interface ChannelEditModalProps {
  /** Canal existente. `null` = canal novo. */
  site: ChannelSite | null;
  /** Conexão sugerida ao criar um canal novo. */
  platformKey?: string;
  /** País, moeda e observações atuais do canal. */
  meta: ChannelMetaOverride;
  onSaveSite: (input: SiteInput) => Promise<{ ok: boolean; error?: string; id?: number }>;
  onSaveMeta: (channelId: number, patch: ChannelMetaOverride) => Promise<{ ok: boolean; error?: string }>;
  onTestSite?: (id: number) => Promise<{ ok: boolean; error?: string }>;
  onSaved: (message: string) => void;
  onClose: () => void;
}

const inputCls =
  'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 box-border';
const labelCls = 'block text-[11px] font-semibold uppercase tracking-wide text-foreground-500 mb-1.5';

const TYPE_OPTIONS: { value: ChannelType; label: string; icon: string }[] = [
  { value: 'sales', label: 'Vendas', icon: 'ri-shopping-bag-3-line' },
  { value: 'purchase', label: 'Compras', icon: 'ri-shopping-basket-2-line' },
];

export default function ChannelEditModal({
  site,
  platformKey,
  meta,
  onSaveSite,
  onSaveMeta,
  onTestSite,
  onSaved,
  onClose,
}: ChannelEditModalProps) {
  const { connections, loading: loadingConnections } = useConnections();

  const [platform, setPlatform] = useState(site?.channelKey || platformKey || 'wix');
  const [name, setName] = useState(site?.name || '');
  const [type, setType] = useState<ChannelType>(site?.channelType || 'sales');
  const [url, setUrl] = useState(site?.siteUrl || '');
  const [siteId, setSiteId] = useState(site?.siteId || '');
  const [apiKey, setApiKey] = useState('');
  const [country, setCountry] = useState(meta.country || '');
  const [currency, setCurrency] = useState(meta.currency || 'BRL');
  const [notes, setNotes] = useState(meta.notes || '');
  const [enabled, setEnabled] = useState(site?.enabled ?? true);
  const [tables, setTables] = useState<string[]>(
    site?.affectedTables && site.affectedTables.length > 0
      ? site.affectedTables
      : AFFECTED_TABLES.map((t) => t.key)
  );

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const connection = connections.find((c) => c.id === platform) || null;
  const connectionIcon = connection?.icon || 'ri-plug-2-line';
  const connectionName = connection?.name || platform;
  const worksBoth = connection?.kind === 'both';

  /** Os dados de acesso mudam de nome conforme a conexão escolhida. */
  const idLabel = connection?.id_label || 'ID do canal';
  const keyLabel = connection?.key_label || 'Chave de API';
  const urlHint = connection?.url_hint || '';
  const steps = connection?.steps || [];

  const handleConnectionChange = (key: string) => {
    setPlatform(key);
    setError(null);
    const next = connections.find((c) => c.id === key) || null;
    if (!next) return;
    // País, moeda e endereço padrão acompanham a conexão escolhida.
    setCountry(next.country || 'Brasil');
    setCurrency(next.currency || 'BRL');
    if (!url.trim() && next.url) setUrl(next.url);
  };

  const toggleTable = (key: string) => {
    setTables((prev) => (prev.includes(key) ? prev.filter((t) => t !== key) : [...prev, key]));
  };

  const handleSave = async () => {
    const finalName = name.trim();
    if (!finalName) {
      setError('Informe o nome do canal.');
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);

    const res = await onSaveSite({
      id: site?.id,
      channelType: type,
      channelKey: platform,
      channelName: finalName,
      name: finalName,
      siteUrl: url.trim(),
      siteId: siteId.trim(),
      apiKey: apiKey.trim() || undefined,
      affectedTables: tables,
      codeSnippet: site?.codeSnippet || '',
      enabled,
      isPrimary: site?.isPrimary ?? true,
    });

    if (!res.ok) {
      setSaving(false);
      setError(res.error || 'Não foi possível salvar o canal.');
      return;
    }

    const channelId = site?.id || res.id;
    if (channelId) {
      const metaRes = await onSaveMeta(channelId, { country: country.trim(), currency, notes: notes.trim() });
      if (!metaRes.ok) {
        setSaving(false);
        setError(metaRes.error || 'O canal foi salvo, mas país/moeda não.');
        return;
      }
    }

    setSaving(false);
    onSaved(site ? 'Canal atualizado!' : 'Canal criado!');
    onClose();
  };

  const handleTest = async () => {
    if (!site?.id || !onTestSite) {
      setError('Salve o canal primeiro para poder testar a conexão.');
      return;
    }
    setTesting(true);
    setError(null);
    setNotice(null);
    const res = await onTestSite(site.id);
    setTesting(false);
    if (res.ok) setNotice('Canal OK — respondeu corretamente.');
    else setError(res.error || 'O canal falhou no teste.');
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
              <i className={`${connectionIcon} text-primary-600`}></i>
            </span>
            <div className="min-w-0">
              <p className="font-heading font-semibold text-foreground-900 text-sm truncate">
                {site ? 'Editar canal' : 'Novo canal'}
              </p>
              <p className="text-[11px] text-foreground-400 truncate">
                {connectionName}
                {site ? '' : ' — é só dar um nome a este canal'}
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
          {(error || notice) && (
            <div
              className={`flex items-start gap-2 px-3 py-2 rounded-lg text-xs border ${
                error ? 'bg-red-50 text-red-700 border-red-200' : 'bg-green-50 text-green-700 border-green-200'
              }`}
            >
              <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className={error ? 'ri-error-warning-line' : 'ri-checkbox-circle-line'}></i>
              </span>
              <span className="flex-1 leading-relaxed">{error || notice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0 sm:col-span-2">
              <label className={labelCls} htmlFor="ch-connection">Conexão</label>
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-lg bg-background-100 flex items-center justify-center flex-shrink-0">
                  <i className={`${connectionIcon} text-foreground-600`}></i>
                </span>
                <select
                  id="ch-connection"
                  className={`${inputCls} cursor-pointer`}
                  value={platform}
                  onChange={(e) => handleConnectionChange(e.target.value)}
                  disabled={loadingConnections}
                >
                  {!connection && <option value={platform}>{platform}</option>}
                  {connections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.active === false ? ' (inativa)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[10px] text-foreground-400 mt-1 leading-relaxed">
                Com quem este canal fala. Uma conexão pode ter vários canais — cada um com o seu nome, ID e chave.
                {connection ? ` Acesso: ${authFlowLabel(connection.auth_flow)}.` : ''}
              </p>
            </div>

            <div className="min-w-0 sm:col-span-2">
              <label className={labelCls} htmlFor="ch-name">Nome do canal *</label>
              <input
                id="ch-name"
                className={inputCls}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Wix invistatop, Shopee, Nuvemshop olxshop..."
              />
              <p className="text-[10px] text-foreground-400 mt-1">
                É o nome que aparece na grade e nos relatórios. Cada canal tem o seu.
              </p>
            </div>

            <div className="min-w-0 sm:col-span-2">
              <span className={labelCls}>Função do canal</span>
              <div className="inline-flex bg-background-100 rounded-full p-1">
                {TYPE_OPTIONS.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => setType(o.value)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      type === o.value ? 'bg-primary-500 text-background-50' : 'text-foreground-500 hover:text-foreground-800'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 flex items-center justify-center">
                      <i className={o.icon}></i>
                    </span>
                    {o.label}
                  </button>
                ))}
              </div>
              {worksBoth && (
                <p className="text-[10px] text-foreground-400 mt-1.5 leading-relaxed">
                  Esta conexão trabalha compras e vendas ao mesmo tempo. Escolha por qual lado este canal vai trabalhar —
                  se precisar dos dois, crie um canal para cada.
                </p>
              )}
            </div>

            <div className="min-w-0 sm:col-span-2">
              <label className={labelCls} htmlFor="ch-url">Endereço</label>
              <input
                id="ch-url"
                className={inputCls}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://minhaloja.com.br"
              />
              {urlHint && <p className="text-[10px] text-foreground-400 mt-1 leading-relaxed">{urlHint}</p>}
            </div>

            <div className="min-w-0">
              <label className={labelCls} htmlFor="ch-site-id">{idLabel}</label>
              <input
                id="ch-site-id"
                className={inputCls}
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                placeholder="Informar o ID deste canal"
              />
            </div>

            <div className="min-w-0">
              <label className={labelCls} htmlFor="ch-key">{keyLabel}</label>
              <input
                id="ch-key"
                type="password"
                autoComplete="new-password"
                className={inputCls}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={site?.hasKey ? `Atual ••••${site.apiKeyLast4} — vazio mantém` : 'Colar a chave'}
              />
              <p className="text-[10px] text-foreground-400 mt-1 leading-relaxed">
                Criptografada no Backend; o navegador só mostra os 4 últimos dígitos.
              </p>
            </div>

            {connection && connection.integrated === false && (
              <div className="min-w-0 sm:col-span-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
                <p className="text-[11px] font-semibold text-amber-800 flex items-center gap-1.5">
                  <span className="w-3.5 h-3.5 flex items-center justify-center">
                    <i className="ri-error-warning-line"></i>
                  </span>
                  Ainda não existe integração automática com {connection.name}
                </p>
                <p className="text-[10px] text-amber-700 leading-relaxed mt-1">
                  Este canal pode ser salvo normalmente: nome, ID, chave, país, moeda e as tabelas ficam guardados, e ele
                  já aparece nos relatórios. O que ainda não acontece é a troca automática de dados — produtos, pedidos
                  e contatos entram por importação de planilha ou digitação, e o botão “Testar conexão” não tem o que
                  consultar do outro lado.
                </p>
              </div>
            )}

            {(connection?.id === 'bling' || platform === 'bling') && (
              <BlingConnectPanel
                channelId={site?.id}
                ready={!!siteId.trim() && (!!apiKey.trim() || !!site?.hasKey)}
              />
            )}

            {(connection?.id === 'wix' || platform === 'wix') && (
              <ChannelTableSyncPanel
                channelId={site?.id}
                channelName={name.trim() || 'este canal'}
                siteUrl={url.trim() || site?.siteUrl || ''}
              />
            )}

            {connection && (
              <div className="min-w-0 sm:col-span-2 rounded-lg border border-background-200/70 bg-background-100/60 px-3 py-2.5">
                <p className="text-[11px] font-semibold text-foreground-700 flex items-center gap-1.5 mb-1">
                  <span className="w-3.5 h-3.5 flex items-center justify-center text-primary-600">
                    <i className="ri-question-line"></i>
                  </span>
                  Sobre a conexão {connection.name}
                </p>
                <p className="text-[10px] text-foreground-500 leading-relaxed">{connection.explain}</p>
                {steps.length > 0 && (
                  <ol className="mt-1.5 space-y-1 list-decimal list-inside">
                    {steps.map((step) => (
                      <li key={step} className="text-[10px] text-foreground-500 leading-relaxed">
                        {step}
                      </li>
                    ))}
                  </ol>
                )}
                {connection.docs_url && (
                  <a
                    href={connection.docs_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary-600 hover:text-primary-700 hover:underline mt-2 whitespace-nowrap"
                  >
                    <span className="w-3 h-3 flex items-center justify-center">
                      <i className="ri-external-link-line"></i>
                    </span>
                    Abrir a documentação
                  </a>
                )}
              </div>
            )}

            <div className="min-w-0 sm:col-span-2 rounded-lg border border-background-200/70 bg-background-100/60 px-3 py-3">
              <p className="text-[11px] font-semibold text-foreground-700 flex items-center gap-1.5 mb-2">
                <span className="w-3.5 h-3.5 flex items-center justify-center text-primary-600">
                  <i className="ri-map-pin-2-line"></i>
                </span>
                País e moeda deste canal
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className={labelCls} htmlFor="ch-country">País</label>
                  <input
                    id="ch-country"
                    list="channel-edit-countries"
                    className={inputCls}
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="Ex: Brasil"
                  />
                  <datalist id="channel-edit-countries">
                    {COUNTRY_SUGGESTIONS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div className="min-w-0">
                  <label className={labelCls} htmlFor="ch-currency">Moeda</label>
                  <select
                    id="ch-currency"
                    className={`${inputCls} cursor-pointer`}
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                  >
                    {!CURRENCY_OPTIONS.some((o) => o.value === currency) && currency && (
                      <option value={currency}>{currency}</option>
                    )}
                    {CURRENCY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="text-[10px] text-foreground-400 mt-1.5 leading-relaxed">
                Valem para este canal: os relatórios e os valores dele são lidos nesta moeda.
              </p>
            </div>

            <div className="min-w-0 sm:col-span-2">
              <span className={labelCls}>Tabelas deste canal</span>
              <div className="flex flex-wrap gap-1.5">
                {AFFECTED_TABLES.map((t) => {
                  const on = tables.includes(t.key);
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => toggleTable(t.key)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        on
                          ? 'bg-primary-50 text-primary-700 border-primary-200'
                          : 'bg-background-50 text-foreground-400 border-background-200/70 hover:bg-background-100'
                      }`}
                    >
                      <span className={`w-3.5 h-3.5 flex items-center justify-center ${on ? 'text-primary-600' : 'text-foreground-300'}`}>
                        <i className={on ? 'ri-checkbox-circle-fill' : 'ri-checkbox-blank-circle-line'}></i>
                      </span>
                      <span className="w-3.5 h-3.5 flex items-center justify-center">
                        <i className={t.icon}></i>
                      </span>
                      {t.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-foreground-400 mt-1">
                São as tabelas que este canal abastece e recebe. Elas ficam dentro do canal.
              </p>
            </div>

            <div className="min-w-0 sm:col-span-2">
              <label className={labelCls} htmlFor="ch-notes">Observações</label>
              <textarea
                id="ch-notes"
                rows={2}
                maxLength={300}
                className={`${inputCls} resize-none`}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notas sobre este canal..."
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-foreground-600 cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="w-3.5 h-3.5 accent-primary-500 cursor-pointer"
              />
              Canal ativo
            </label>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleTest}
                disabled={testing || saving || !site?.id}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-semibold text-foreground-600 border border-background-200/70 hover:bg-background-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className={`w-3.5 h-3.5 flex items-center justify-center ${testing ? 'animate-spin' : ''}`}>
                  <i className={testing ? 'ri-loader-4-line' : 'ri-link'}></i>
                </span>
                Testar conexão
              </button>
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
            {saving ? 'Salvando...' : 'Salvar canal'}
          </button>
        </div>
      </div>
    </div>
  );
}