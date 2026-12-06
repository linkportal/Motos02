import { useEffect, useMemo, useState, type FormEvent } from 'react';
import AdminLayout from '@/components/feature/AdminLayout';
import { useSettings } from '@/hooks/useSettings';

interface SettingsMap {
  [key: string]: string;
}

export default function AdminSeoGeo() {
  const { settings, loading, error, saveSettings } = useSettings();
  const [local, setLocal] = useState<SettingsMap>(settings);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    setLocal(settings);
  }, [settings]);

  const set = (key: string, value: string) => setLocal((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveStatus('idle');
    setSaveMessage('');
    const success = await saveSettings(local);
    if (success) {
      setSaveStatus('success');
      setSaveMessage('SEO e GEO salvos com sucesso!');
      setTimeout(() => setSaveStatus('idle'), 3000);
    } else {
      setSaveStatus('error');
      setSaveMessage('Erro ao salvar. Tente novamente.');
    }
    setSaving(false);
  };

  // Análise de SEO ao vivo
  const analysis = useMemo(() => {
    const checks: Array<{ label: string; ok: boolean; hint: string }> = [
      { label: 'Template de título', ok: !!local.seo_title_template, hint: 'Ex: {Página} | {Loja}' },
      { label: 'Meta description', ok: (local.seo_description || '').trim().length >= 70, hint: 'Recomendado 120–160 caracteres' },
      { label: 'Palavras-chave', ok: (local.seo_keywords || '').trim().length > 0, hint: 'Separe por vírgula' },
      { label: 'Domínio canônico', ok: !!local.seo_canonical, hint: 'URL base do site' },
      { label: 'Nome do negócio', ok: !!local.geo_business_name, hint: 'Para Google Business' },
      { label: 'Endereço completo', ok: !!local.geo_address && !!local.geo_city, hint: 'Rua, cidade e estado' },
      { label: 'Coordenadas (GEO)', ok: !!local.geo_lat && !!local.geo_lng, hint: 'Latitude e longitude' },
      { label: 'Horários de funcionamento', ok: !!local.geo_hours_weekday, hint: 'Ex: 09:00 - 18:00' },
      { label: 'Open Graph', ok: !!local.og_title && !!local.og_image, hint: 'Thumbnail ao compartilhar' },
    ];
    const done = checks.filter((c) => c.ok).length;
    const pct = Math.round((done / checks.length) * 100);
    const grade = pct >= 90 ? 'Excelente' : pct >= 70 ? 'Bom' : pct >= 45 ? 'Regular' : 'Precisa de atenção';
    return { checks, done, total: checks.length, pct, grade };
  }, [local]);

  const canonicalPreview = useMemo(() => {
    const base = (local.seo_canonical || 'https://www.sualoja.com.br').replace(/\/+$/, '');
    const template = (local.seo_title_template || 'E-MotoStore');
    return {
      title: template.replace('{Página}', 'Home').replace('{Loja}', local.geo_business_name || 'E-MotoStore'),
      url: `${base}/`,
      robots: local.seo_robots || 'index,follow',
    };
  }, [local]);

  const inputClass =
    'w-full px-3 py-2 text-sm rounded-lg border border-background-200/70 bg-background-50 text-foreground-900 placeholder:text-foreground-400 focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent transition-colors';
  const labelClass = 'block text-sm font-medium text-foreground-700 mb-1.5';

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <div className="flex items-center gap-2 text-sm text-foreground-500">
            <span className="w-4 h-4 flex items-center justify-center animate-spin">
              <i className="ri-loader-4-line"></i>
            </span>
            Carregando SEO e GEO...
          </div>
        </div>
      </AdminLayout>
    );
  }

  if (error) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <p className="text-sm text-red-600 mb-3">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="text-sm text-primary-600 hover:text-primary-700 font-medium cursor-pointer"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl font-heading font-bold text-foreground-900">SEO e GEO</h1>
            <p className="text-sm text-foreground-500 mt-1">
              Otimize sua loja para mecanismos de busca e para buscas locais (Google Maps).
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-background-50 border border-background-200/70 rounded-lg px-3 py-2">
              <span className="w-4 h-4 flex items-center justify-center text-accent-600">
                <i className="ri-line-chart-line"></i>
              </span>
              <span className="text-xs font-medium text-foreground-500">Score</span>
              <span className="text-sm font-bold text-foreground-900">{analysis.pct}%</span>
            </div>
            <button
              type="button"
              onClick={() => setSaveStatus('idle')}
              disabled={saving}
              className="px-4 py-2.5 bg-primary-500 hover:bg-primary-600 text-background-50 text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {saving ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 flex items-center justify-center animate-spin">
                    <i className="ri-loader-4-line"></i>
                  </span>
                  Salvando...
                </span>
              ) : (
                'Salvar SEO'
              )}
            </button>
          </div>
        </div>

        {/* Score banner */}
        <div className={`rounded-lg p-4 mb-6 flex items-center gap-4 border ${analysis.pct >= 70 ? 'bg-secondary-100/60 border-secondary-200/70' : 'bg-accent-100/60 border-accent-200/70'}`}>
          <span className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 bg-background-50 border border-background-200/70 text-lg font-heading font-bold text-primary-700">
            {analysis.pct}%
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground-900">Otimização: {analysis.grade}</p>
            <p className="text-xs text-foreground-500 mt-0.5">
              {analysis.done} de {analysis.total} critérios preenchidos. Complete os itens abaixo para melhorar a visibilidade da sua loja.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {/* SEO Básico */}
          <section className="bg-background-50 border border-background-200/70 rounded-lg p-5 mb-6">
            <h2 className="text-base font-heading font-semibold text-foreground-900 mb-1">SEO Básico</h2>
            <p className="text-xs text-foreground-500 mb-4">
              Informações que os mecanismos de busca usam para exibir sua loja nos resultados.
            </p>
            <div className="space-y-4">
              <div>
                <label className={labelClass} htmlFor="seo_title_template">
                  Template de título
                </label>
                <input
                  id="seo_title_template"
                  type="text"
                  value={local.seo_title_template || ''}
                  onChange={(e) => set('seo_title_template', e.target.value)}
                  className={inputClass}
                  placeholder="{Página} | {Loja}"
                />
                <p className="text-xs text-foreground-400 mt-1">
                  Use as variáveis {'{Página}'} e {'{Loja}'} para montar o título de cada página automaticamente.
                </p>
              </div>
              <div>
                <label className={labelClass} htmlFor="seo_description">
                  Meta description
                </label>
                <textarea
                  id="seo_description"
                  value={local.seo_description || ''}
                  onChange={(e) => set('seo_description', e.target.value)}
                  rows={3}
                  maxLength={160}
                  className={`${inputClass} resize-none`}
                  placeholder="Descreva sua loja em até 160 caracteres..."
                />
                <p className="text-xs text-foreground-400 mt-1">
                  {(local.seo_description || '').length}/160 — recomendo 120 a 160 caracteres.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass} htmlFor="seo_keywords">
                    Palavras-chave
                  </label>
                  <input
                    id="seo_keywords"
                    type="text"
                    value={local.seo_keywords || ''}
                    onChange={(e) => set('seo_keywords', e.target.value)}
                    className={inputClass}
                    placeholder="moto elétrica, e-commerce, moto..."
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="seo_robots">
                    Indexação (robots)
                  </label>
                  <select
                    id="seo_robots"
                    value={local.seo_robots || 'index,follow'}
                    onChange={(e) => set('seo_robots', e.target.value)}
                    className={`${inputClass} cursor-pointer`}
                  >
                    <option value="index,follow">Indexar e seguir (recomendado)</option>
                    <option value="noindex,follow">Não indexar, mas seguir</option>
                    <option value="noindex,nofollow">Não indexar nem seguir</option>
                  </select>
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor="seo_canonical">
                  Domínio canônico
                </label>
                <input
                  id="seo_canonical"
                  type="url"
                  value={local.seo_canonical || ''}
                  onChange={(e) => set('seo_canonical', e.target.value)}
                  className={inputClass}
                  placeholder="https://www.sualoja.com.br"
                />
                <p className="text-xs text-foreground-400 mt-1">
                  A URL base que os buscadores devem considerar como a oficial da loja.
                </p>
              </div>
            </div>
          </section>

          {/* SEO Local / GEO */}
          <section className="bg-background-50 border border-background-200/70 rounded-lg p-5 mb-6">
            <h2 className="text-base font-heading font-semibold text-foreground-900 mb-1">SEO Local / GEO</h2>
            <p className="text-xs text-foreground-500 mb-4">
              Dados de localização que ajudam sua loja a aparecer no Google Maps e nas buscas por região. Mantenha igual ao Perfil da Empresa no Google.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="geo_business_name">
                  Nome do negócio
                </label>
                <input
                  id="geo_business_name"
                  type="text"
                  value={local.geo_business_name || ''}
                  onChange={(e) => set('geo_business_name', e.target.value)}
                  className={inputClass}
                  placeholder="E-MotoStore"
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="geo_address">
                  Endereço
                </label>
                <input
                  id="geo_address"
                  type="text"
                  value={local.geo_address || ''}
                  onChange={(e) => set('geo_address', e.target.value)}
                  className={inputClass}
                  placeholder="Av. Paulista, 1000 - Bela Vista"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="geo_city">
                  Cidade
                </label>
                <input
                  id="geo_city"
                  type="text"
                  value={local.geo_city || ''}
                  onChange={(e) => set('geo_city', e.target.value)}
                  className={inputClass}
                  placeholder="São Paulo"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="geo_state">
                  Estado
                </label>
                <input
                  id="geo_state"
                  type="text"
                  value={local.geo_state || ''}
                  onChange={(e) => set('geo_state', e.target.value)}
                  className={inputClass}
                  placeholder="SP"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="geo_country">
                  País
                </label>
                <input
                  id="geo_country"
                  type="text"
                  value={local.geo_country || ''}
                  onChange={(e) => set('geo_country', e.target.value)}
                  className={inputClass}
                  placeholder="Brasil"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="geo_region">
                  Região (código ISO 3166-2)
                </label>
                <input
                  id="geo_region"
                  type="text"
                  value={local.geo_region || ''}
                  onChange={(e) => set('geo_region', e.target.value)}
                  className={inputClass}
                  placeholder="BR-SP"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="geo_lat">
                  Latitude
                </label>
                <input
                  id="geo_lat"
                  type="text"
                  inputMode="decimal"
                  value={local.geo_lat || ''}
                  onChange={(e) => set('geo_lat', e.target.value)}
                  className={inputClass}
                  placeholder="-23.561684"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="geo_lng">
                  Longitude
                </label>
                <input
                  id="geo_lng"
                  type="text"
                  inputMode="decimal"
                  value={local.geo_lng || ''}
                  onChange={(e) => set('geo_lng', e.target.value)}
                  className={inputClass}
                  placeholder="-46.655981"
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="geo_placename">
                  Nome do lugar
                </label>
                <input
                  id="geo_placename"
                  type="text"
                  value={local.geo_placename || ''}
                  onChange={(e) => set('geo_placename', e.target.value)}
                  className={inputClass}
                  placeholder="Bela Vista, São Paulo"
                />
              </div>
              <div className="sm:col-span-2">
                <p className="text-sm font-medium text-foreground-700 mb-2">Horários de funcionamento</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-foreground-500 mb-1" htmlFor="geo_hours_weekday">
                      Segunda a sexta
                    </label>
                    <input
                      id="geo_hours_weekday"
                      type="text"
                      value={local.geo_hours_weekday || ''}
                      onChange={(e) => set('geo_hours_weekday', e.target.value)}
                      className={inputClass}
                      placeholder="09:00 - 18:00"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-foreground-500 mb-1" htmlFor="geo_hours_saturday">
                      Sábado
                    </label>
                    <input
                      id="geo_hours_saturday"
                      type="text"
                      value={local.geo_hours_saturday || ''}
                      onChange={(e) => set('geo_hours_saturday', e.target.value)}
                      className={inputClass}
                      placeholder="09:00 - 13:00"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-foreground-500 mb-1" htmlFor="geo_hours_sunday">
                      Domingo
                    </label>
                    <input
                      id="geo_hours_sunday"
                      type="text"
                      value={local.geo_hours_sunday || ''}
                      onChange={(e) => set('geo_hours_sunday', e.target.value)}
                      className={inputClass}
                      placeholder="Fechado"
                    />
                  </div>
                </div>
                <p className="text-xs text-foreground-400 mt-2">
                  Esses horários geram os dados estruturados (Schema.org) exibidos nos resultados de busca.
                </p>
              </div>
            </div>
          </section>

          {/* Redes Sociais / Open Graph */}
          <section className="bg-background-50 border border-background-200/70 rounded-lg p-5 mb-6">
            <h2 className="text-base font-heading font-semibold text-foreground-900 mb-1">Redes Sociais / Open Graph</h2>
            <p className="text-xs text-foreground-500 mb-4">
              Controle a aparência do link da sua loja quando compartilhado no WhatsApp, Facebook, Twitter e outros.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass} htmlFor="og_title">
                  Título para compartilhamento
                </label>
                <input
                  id="og_title"
                  type="text"
                  value={local.og_title || ''}
                  onChange={(e) => set('og_title', e.target.value)}
                  className={inputClass}
                  placeholder="Compre sua moto elétrica na E-MotoStore"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="og_twitter">
                  Handle do Twitter/X
                </label>
                <input
                  id="og_twitter"
                  type="text"
                  value={local.og_twitter || ''}
                  onChange={(e) => set('og_twitter', e.target.value)}
                  className={inputClass}
                  placeholder="@emotostore"
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="og_description">
                  Descrição para compartilhamento
                </label>
                <textarea
                  id="og_description"
                  value={local.og_description || ''}
                  onChange={(e) => set('og_description', e.target.value)}
                  rows={3}
                  maxLength={200}
                  className={`${inputClass} resize-none`}
                  placeholder="Uma chamada curta e atrativa exibida junto ao link..."
                />
                <p className="text-xs text-foreground-400 mt-1">{(local.og_description || '').length}/200</p>
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="og_image">
                  URL da imagem de compartilhamento (1200×630 recomendado)
                </label>
                <input
                  id="og_image"
                  type="url"
                  value={local.og_image || ''}
                  onChange={(e) => set('og_image', e.target.value)}
                  className={inputClass}
                  placeholder="https://www.sualoja.com.br/og-image.png"
                />
              </div>
            </div>
          </section>

          {/* Preview + Checklist */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <section className="bg-background-50 border border-background-200/70 rounded-lg p-5">
              <h3 className="text-sm font-heading font-semibold text-foreground-900 mb-3 flex items-center gap-2">
                <span className="w-5 h-5 flex items-center justify-center text-primary-600">
                  <i className="ri-google-fill"></i>
                </span>
                Preview no Google
              </h3>
              <div className="rounded-lg border border-background-200/70 p-4 bg-background-100/40">
                <p className="text-xs text-foreground-500 truncate">{canonicalPreview.url}</p>
                <p className="text-base font-medium text-primary-700 truncate mt-1">{canonicalPreview.title || 'Título da página'}</p>
                <p className="text-sm text-foreground-600 mt-1">
                  {(local.seo_description || 'Descrição da página aparece aqui...').slice(0, 160)}
                </p>
                <p className="text-xs text-foreground-400 mt-2 flex items-center gap-1">
                  <span className="w-4 h-4 flex items-center justify-center">
                    <i className="ri-lock-line"></i>
                  </span>
                  {canonicalPreview.robots}
                </p>
              </div>
              <p className="text-xs text-foreground-400 mt-3">
                Este é um preview aproximado. O resultado real depende da estrutura de cada página.
              </p>
            </section>

            <section className="bg-background-50 border border-background-200/70 rounded-lg p-5">
              <h3 className="text-sm font-heading font-semibold text-foreground-900 mb-3 flex items-center gap-2">
                <span className="w-5 h-5 flex items-center justify-center text-accent-600">
                  <i className="ri-checkbox-multiple-line"></i>
                </span>
                Checklist de otimização
              </h3>
              <ul className="space-y-2">
                {analysis.checks.map((c) => (
                  <li key={c.label} className="flex items-start gap-2">
                    <span
                      className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        c.ok ? 'bg-secondary-500 text-background-50' : 'bg-background-100 text-foreground-400'
                      }`}
                    >
                      <i className={`${c.ok ? 'ri-check-line' : 'ri-close-line'} text-xs`}></i>
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm text-foreground-800">{c.label}</p>
                      {!c.ok && <p className="text-xs text-foreground-400">{c.hint}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Save bar */}
          <div className="flex items-center gap-3 pb-4">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-primary-500 hover:bg-primary-600 text-background-50 text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {saving ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 flex items-center justify-center animate-spin">
                    <i className="ri-loader-4-line"></i>
                  </span>
                  Salvando...
                </span>
              ) : (
                'Salvar Configurações de SEO'
              )}
            </button>
            {saveStatus === 'success' && (
              <span className="text-sm text-green-600 flex items-center gap-1">
                <span className="w-4 h-4 flex items-center justify-center">
                  <i className="ri-check-line"></i>
                </span>
                {saveMessage}
              </span>
            )}
            {saveStatus === 'error' && (
              <span className="text-sm text-red-600 flex items-center gap-1">
                <span className="w-4 h-4 flex items-center justify-center">
                  <i className="ri-error-warning-line"></i>
                </span>
                {saveMessage}
              </span>
            )}
          </div>
        </form>
      </div>
    </AdminLayout>
  );
}