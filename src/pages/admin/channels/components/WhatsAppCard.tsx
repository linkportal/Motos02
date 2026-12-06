import { useEffect, useMemo, useState } from 'react';
import { useWhatsApp } from '@/hooks/useWhatsApp';

const inputClass =
  'w-full px-3 py-2 text-sm rounded-lg border border-background-200/70 bg-background-50 text-foreground-900 placeholder:text-foreground-400 focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent transition-colors';

/**
 * Cartão de configuração do WhatsApp (integrado ao CRM), exibido em
 * Canais de Vendas. O provedor é trocável: a lista e os campos vêm do backend.
 */
export default function WhatsAppCard() {
  const { providers, provider, phone, enabled, hasToken, webhookUrl, loading, error, refetch, save, test } = useWhatsApp();

  const [selected, setSelected] = useState('none');
  const [phoneValue, setPhoneValue] = useState('');
  const [enabledValue, setEnabledValue] = useState(false);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSelected(provider);
    setPhoneValue(phone);
    setEnabledValue(enabled);
    setFieldValues({});
  }, [provider, phone, enabled]);

  const spec = useMemo(() => providers.find((p) => p.key === selected) || null, [providers, selected]);

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await save({ provider: selected, phone: phoneValue, enabled: enabledValue, fields: fieldValues });
      setFeedback({ type: 'ok', msg: 'Configuração salva.' });
    } catch (e) {
      setFeedback({ type: 'err', msg: e instanceof Error ? e.message : 'Erro ao salvar.' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await test();
      if (res.ok) setFeedback({ type: 'ok', msg: res.message || 'Configuração verificada.' });
      else setFeedback({ type: 'err', msg: res.error || 'Não foi possível verificar.' });
    } finally {
      setTesting(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard pode estar bloqueado; ignora
    }
  };

  return (
    <section className="mt-6 bg-background-50 border border-background-200/70 rounded-xl p-5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-full flex items-center justify-center bg-green-100 text-green-700 flex-shrink-0">
            <i className="ri-whatsapp-line text-lg"></i>
          </span>
          <div>
            <h2 className="font-heading font-semibold text-foreground-900 text-base">WhatsApp no CRM</h2>
            <p className="text-xs text-foreground-500 mt-1 leading-relaxed max-w-xl">
              Conecte um número de WhatsApp para conversar direto pelo CRM. As mensagens que chegam no celular
              aparecem aqui e as enviadas por aqui chegam no celular — contatos e inbox ficam sincronizados nos dois sentidos.
            </p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
          enabled && selected !== 'none' ? 'bg-green-100 text-green-700' : 'bg-background-100 text-foreground-500'
        }`}>
          <span className={`w-2 h-2 rounded-full ${enabled && selected !== 'none' ? 'bg-green-500' : 'bg-foreground-400'}`}></span>
          {enabled && selected !== 'none' ? 'Ativo' : 'Inativo'}
        </span>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-foreground-500 py-6 justify-center">
          <span className="w-4 h-4 flex items-center justify-center animate-spin"><i className="ri-loader-4-line"></i></span>
          Carregando configuração...
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 text-sm text-red-600 py-4">
          <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
          {error}
          <button onClick={refetch} className="ml-auto text-xs font-medium text-primary-600 cursor-pointer whitespace-nowrap">Tentar novamente</button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Provedor */}
          <div>
            <label className="block text-sm font-medium text-foreground-700 mb-1.5">Provedor de WhatsApp</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => { setSelected('none'); setFieldValues({}); }}
                className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                  selected === 'none' ? 'border-primary-400 bg-primary-50' : 'border-background-200/70 hover:bg-background-100'
                }`}
              >
                <span className="block text-sm font-medium text-foreground-800">Não conectado</span>
                <span className="block text-[11px] text-foreground-400">Desligar o WhatsApp do CRM</span>
              </button>
              {providers.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => { setSelected(p.key); setFieldValues({}); }}
                  className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                    selected === p.key ? 'border-primary-400 bg-primary-50' : 'border-background-200/70 hover:bg-background-100'
                  }`}
                >
                  <span className="block text-sm font-medium text-foreground-800">{p.name}</span>
                  <span className="block text-[11px] text-foreground-400 leading-relaxed">{p.hint}</span>
                </button>
              ))}
            </div>
          </div>

          {spec && (
            <>
              <div>
                <label htmlFor="wa_phone" className="block text-sm font-medium text-foreground-700 mb-1.5">
                  Número do WhatsApp (com DDI, ex: +5511999999999)
                </label>
                <input
                  id="wa_phone"
                  type="text"
                  value={phoneValue}
                  onChange={(e) => setPhoneValue(e.target.value)}
                  className={inputClass}
                  placeholder="+5511999999999"
                  autoComplete="off"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {spec.fields.map((f) => (
                  <div key={f.key} className={spec.fields.length === 1 ? 'sm:col-span-2' : ''}>
                    <label htmlFor={`wa_${f.key}`} className="block text-sm font-medium text-foreground-700 mb-1.5">
                      {f.label}{f.required ? ' *' : ''}
                    </label>
                    <input
                      id={`wa_${f.key}`}
                      type={f.secret ? 'password' : 'text'}
                      value={fieldValues[f.key] || ''}
                      onChange={(e) => setFieldValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      className={inputClass}
                      placeholder={f.secret && hasToken ? '•••••••• (já salvo)' : f.label}
                      autoComplete="off"
                    />
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-foreground-400 leading-relaxed">
                Os campos marcados com * são obrigatórios. Deixe um campo secreto em branco para manter o valor já salvo.
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEnabledValue((v) => !v)}
                  className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${enabledValue ? 'bg-green-500' : 'bg-background-300'}`}
                >
                  <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-background-50 transition-all ${enabledValue ? 'left-[22px]' : 'left-0.5'}`}></span>
                </button>
                <span className="text-sm text-foreground-600">Ativar sincronização do WhatsApp</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  {saving ? (
                    <span className="w-4 h-4 flex items-center justify-center animate-spin"><i className="ri-loader-4-line"></i></span>
                  ) : (
                    <span className="w-4 h-4 flex items-center justify-center"><i className="ri-save-line"></i></span>
                  )}
                  Salvar
                </button>
                <button
                  type="button"
                  onClick={handleTest}
                  disabled={testing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  {testing ? (
                    <span className="w-4 h-4 flex items-center justify-center animate-spin"><i className="ri-loader-4-line"></i></span>
                  ) : (
                    <span className="w-4 h-4 flex items-center justify-center"><i className="ri-link"></i></span>
                  )}
                  Verificar configuração
                </button>
              </div>

              {feedback && (
                <div className={`flex items-start gap-2 px-3 py-2 rounded-lg text-sm ${
                  feedback.type === 'ok' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
                }`}>
                  <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className={feedback.type === 'ok' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i>
                  </span>
                  <span className="flex-1 leading-relaxed">{feedback.msg}</span>
                </div>
              )}

              {webhookUrl && (
                <div className="pt-3 border-t border-background-200/70">
                  <label className="block text-sm font-medium text-foreground-700 mb-1.5">
                    URL do webhook (cole no painel do provedor)
                  </label>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      readOnly
                      value={webhookUrl}
                      className={`${inputClass} font-mono text-xs`}
                      onFocus={(e) => e.target.select()}
                    />
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span className="w-4 h-4 flex items-center justify-center"><i className={copied ? 'ri-check-line' : 'ri-file-copy-line'}></i></span>
                      {copied ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                  <p className="text-[11px] text-foreground-400 mt-1.5 leading-relaxed">
                    Configure essa URL como destino das mensagens recebidas no provedor. É o que traz as conversas
                    do celular para o inbox do CRM.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}