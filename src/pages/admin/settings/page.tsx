import { useState, useEffect, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import { useSettings } from '@/hooks/useSettings';
import PurchaseStatusManager from './components/PurchaseStatusManager';
import PurchaseKindManager from './components/PurchaseKindManager';
import PurchaseOptionListManager from './components/PurchaseOptionListManager';
import StorePlatformManager from './components/StorePlatformManager';
import SettingManagerCard from './components/SettingManagerCard';
import type { PurchaseOptionListKey } from '@/config/purchaseOptions';

export default function AdminSettings() {
  const { settings, loading, error, saveSettings } = useSettings();
  const [localSettings, setLocalSettings] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [saveMessage, setSaveMessage] = useState('');
  const [editingDefaults, setEditingDefaults] = useState(false);
  const [statusManagerOpen, setStatusManagerOpen] = useState(false);
  const [kindManagerOpen, setKindManagerOpen] = useState(false);
  const [optionManager, setOptionManager] = useState<PurchaseOptionListKey | null>(null);

  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  const handleChange = (key: string, value: string) => {
    setLocalSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveStatus('idle');
    setSaveMessage('');

    const success = await saveSettings(localSettings);

    if (success) {
      setSaveStatus('success');
      setSaveMessage('Configurações salvas com sucesso!');
      setTimeout(() => setSaveStatus('idle'), 3000);
    } else {
      setSaveStatus('error');
      setSaveMessage('Erro ao salvar. Tente novamente.');
    }
    setSaving(false);
  };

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
            Carregando configurações...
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
      <div className="p-4 md:p-6 max-w-3xl mx-auto">
        <div className="mb-6">
          <h1 className="text-xl font-heading font-bold text-foreground-900">Configurações</h1>
          <p className="text-sm text-foreground-500 mt-1">
            Gerencie as informações da loja exibidas no site.
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Compras: status, tipos e listas configuráveis (no topo para ficar fácil de achar) */}
          <section className="bg-background-50 border border-background-200/70 rounded-lg p-5 mb-6">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-7 h-7 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center">
                <i className="ri-shopping-bag-3-line text-sm"></i>
              </span>
              <h2 className="text-base font-heading font-semibold text-foreground-900">Compras</h2>
            </div>
            <p className="text-xs text-foreground-500 mb-4">
              Tudo o que aparece na tabela única de Compras: status, tipos, moedas, métodos de envio e condições de pagamento.
              Cada lista tem cor, ícone e ordem próprios.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <SettingManagerCard
                icon="ri-list-check-2"
                tone="primary"
                title="Status de Compras"
                description="Rascunho, confirmada, em trânsito, entregue... com cor e alerta de atraso."
                actionLabel="Gerenciar status"
                onOpen={() => setStatusManagerOpen(true)}
              />
              <SettingManagerCard
                icon="ri-price-tag-3-line"
                tone="accent"
                title="Tipos de Compras"
                description="Compra, importação, dropshipping, fabricação... com ícone, cor e ordem."
                actionLabel="Gerenciar tipos"
                onOpen={() => setKindManagerOpen(true)}
              />
              <SettingManagerCard
                icon="ri-money-dollar-circle-line"
                tone="secondary"
                title="Moedas"
                description="Moedas disponíveis ao cadastrar e editar compras."
                actionLabel="Gerenciar moedas"
                onOpen={() => setOptionManager('purchase_currencies')}
              />
              <SettingManagerCard
                icon="ri-ship-2-line"
                tone="primary"
                title="Métodos de Envio"
                description="Marítimo, aéreo, transportadora nacional e outros."
                actionLabel="Gerenciar envios"
                onOpen={() => setOptionManager('purchase_shipping_methods')}
              />
              <SettingManagerCard
                icon="ri-hand-coin-line"
                tone="accent"
                title="Condições de Pagamento"
                description="À vista, 30 dias, sinal + saldo no embarque..."
                actionLabel="Gerenciar condições"
                onOpen={() => setOptionManager('purchase_payment_terms')}
              />
              <SettingManagerCard
                icon="ri-team-line"
                tone="primary"
                title="Fornecedores"
                description="Lista rápida de nomes para escolher o fornecedor da compra sem procurar na lista inteira."
                actionLabel="Gerenciar fornecedores"
                onOpen={() => setOptionManager('purchase_supplier_names')}
              />
              <SettingManagerCard
                icon="ri-stack-line"
                tone="accent"
                title="Tipos de Fornecedor"
                description="Fabricante, distribuidor, importador... aparece no cadastro de cada fornecedor."
                actionLabel="Gerenciar tipos"
                onOpen={() => setOptionManager('purchase_supplier_types')}
              />
            </div>
          </section>

          {/* Sistema: departamentos com suas informações próprias */}
          <section className="bg-background-50 border border-background-200/70 rounded-lg p-5 mb-6">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-7 h-7 rounded-lg bg-secondary-100 text-secondary-700 flex items-center justify-center">
                <i className="ri-store-3-line text-sm"></i>
              </span>
              <h2 className="text-base font-heading font-semibold text-foreground-900">Sistema</h2>
            </div>
            <p className="text-xs text-foreground-500 mb-4">
              Departamentos do sistema. Cada um tem o próprio nome, descrição/slogan, logo, capa e vídeo.
            </p>
            <StorePlatformManager />
          </section>

          {/* Nome, slogan e mídias agora vivem em cada Departamento */}
          <section className="bg-primary-50 border border-primary-200/70 rounded-lg p-5 mb-6">
            <div className="flex items-start gap-3">
              <span className="w-8 h-8 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center flex-shrink-0">
                <i className="ri-information-line text-sm"></i>
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-heading font-semibold text-foreground-900">
                  Informações da Loja
                </h2>
                <p className="text-xs text-foreground-600 mt-1 leading-relaxed">
                  O nome, a descrição/slogan, o logo, a capa e o vídeo agora ficam em cada{' '}
                  <strong className="font-semibold text-foreground-800">Departamento</strong> aqui em cima, na seção Sistema.
                  É de lá que o site puxa o que aparece no menu, no rodapé e no banner — um departamento por vez.
                </p>
                <Link
                  to="/produtos"
                  className="inline-flex items-center gap-1.5 mt-2 text-xs font-semibold text-primary-700 hover:text-primary-800 cursor-pointer whitespace-nowrap"
                >
                  <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-eye-line"></i></span>
                  Ver como está no site
                </Link>
              </div>
            </div>
          </section>

          {/* Contact Info */}
          <section className="bg-background-50 border border-background-200/70 rounded-lg p-5 mb-6">
            <h2 className="text-base font-heading font-semibold text-foreground-900 mb-4">
              Informações de Contato
            </h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="contact_email" className={labelClass}>
                  E-mail
                </label>
                <input
                  id="contact_email"
                  type="email"
                  value={localSettings.contact_email || ''}
                  onChange={(e) => handleChange('contact_email', e.target.value)}
                  className={inputClass}
                  placeholder="contato@sualoja.com.br"
                />
              </div>
              <div>
                <label htmlFor="contact_phone" className={labelClass}>
                  Telefone
                </label>
                <input
                  id="contact_phone"
                  type="text"
                  value={localSettings.contact_phone || ''}
                  onChange={(e) => handleChange('contact_phone', e.target.value)}
                  className={inputClass}
                  placeholder="(11) 4002-8922"
                />
              </div>
              <div>
                <label htmlFor="contact_address" className={labelClass}>
                  Endereço
                </label>
                <input
                  id="contact_address"
                  type="text"
                  value={localSettings.contact_address || ''}
                  onChange={(e) => handleChange('contact_address', e.target.value)}
                  className={inputClass}
                  placeholder="São Paulo, SP - Brasil"
                />
              </div>
            </div>
          </section>

          {/* Shipping Origin */}
          <section className="bg-background-50 border border-background-200/70 rounded-lg p-5 mb-6">
            <h2 className="text-base font-heading font-semibold text-foreground-900 mb-4">
              Envio &amp; Frete
            </h2>
            <div>
              <label htmlFor="shipping_origin_cep" className={labelClass}>
                CEP de Origem (de onde saem os envios)
              </label>
              <input
                id="shipping_origin_cep"
                type="text"
                inputMode="numeric"
                value={localSettings.shipping_origin_cep || ''}
                onChange={(e) => handleChange('shipping_origin_cep', e.target.value.replace(/\D/g, '').slice(0, 8))}
                className={inputClass}
                placeholder="00000-000"
              />
              <p className="text-xs text-foreground-400 mt-1">
                Usado para calcular o frete no checkout via Melhor Envio.
              </p>

              <div className="mt-4">
                <label htmlFor="shipping_flat_rate" className={labelClass}>
                  Frete Fixo / Mínimo (R$)
                </label>
                <input
                  id="shipping_flat_rate"
                  type="text"
                  inputMode="decimal"
                  value={localSettings.shipping_flat_rate || ''}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^0-9.,]/g, '');
                    handleChange('shipping_flat_rate', v);
                  }}
                  className={inputClass}
                  placeholder="0,00"
                />
                <p className="text-xs text-foreground-400 mt-1">
                  Valor padrão de frete quando o cálculo automático (Melhor Envio) não estiver disponível. Deixe em branco para usar R$ 0,00.
                </p>
              </div>
            </div>
          </section>

          {/* Social Media */}
          <section className="bg-background-50 border border-background-200/70 rounded-lg p-5 mb-6">
            <h2 className="text-base font-heading font-semibold text-foreground-900 mb-4">
              Redes Sociais
            </h2>
            <p className="text-xs text-foreground-400 mb-4">
              Deixe o campo em branco ou coloque # para ocultar o ícone no rodapé.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="social_instagram" className={labelClass}>
                  Instagram (URL)
                </label>
                <input
                  id="social_instagram"
                  type="url"
                  value={localSettings.social_instagram || ''}
                  onChange={(e) => handleChange('social_instagram', e.target.value)}
                  className={inputClass}
                  placeholder="https://instagram.com/sualoja"
                />
              </div>
              <div>
                <label htmlFor="social_facebook" className={labelClass}>
                  Facebook (URL)
                </label>
                <input
                  id="social_facebook"
                  type="url"
                  value={localSettings.social_facebook || ''}
                  onChange={(e) => handleChange('social_facebook', e.target.value)}
                  className={inputClass}
                  placeholder="https://facebook.com/sualoja"
                />
              </div>
              <div>
                <label htmlFor="social_youtube" className={labelClass}>
                  YouTube (URL)
                </label>
                <input
                  id="social_youtube"
                  type="url"
                  value={localSettings.social_youtube || ''}
                  onChange={(e) => handleChange('social_youtube', e.target.value)}
                  className={inputClass}
                  placeholder="https://youtube.com/@sualoja"
                />
              </div>
              <div>
                <label htmlFor="social_whatsapp" className={labelClass}>
                  WhatsApp (URL)
                </label>
                <input
                  id="social_whatsapp"
                  type="url"
                  value={localSettings.social_whatsapp || ''}
                  onChange={(e) => handleChange('social_whatsapp', e.target.value)}
                  className={inputClass}
                  placeholder="https://wa.me/551140028922"
                />
              </div>
            </div>
          </section>

          {/* Rastreamento */}
          <section className="bg-background-50 border border-background-200/70 rounded-lg p-5 mb-6">
            <h2 className="text-base font-heading font-semibold text-foreground-900 mb-4">
              Rastreamento (Pixels)
            </h2>
            <p className="text-xs text-foreground-400 mb-4">
              Cole os IDs dos pixels de redes sociais para acompanhar visitas e conversões na loja. Deixe em branco para desativar.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="meta_pixel_id" className={labelClass}>
                  Meta Pixel ID (Facebook / Instagram)
                </label>
                <input
                  id="meta_pixel_id"
                  type="text"
                  inputMode="numeric"
                  value={localSettings.meta_pixel_id || ''}
                  onChange={(e) => handleChange('meta_pixel_id', e.target.value)}
                  className={inputClass}
                  placeholder="Ex: 123456789012345"
                />
              </div>
              <div>
                <label htmlFor="tiktok_pixel_id" className={labelClass}>
                  TikTok Pixel ID
                </label>
                <input
                  id="tiktok_pixel_id"
                  type="text"
                  value={localSettings.tiktok_pixel_id || ''}
                  onChange={(e) => handleChange('tiktok_pixel_id', e.target.value)}
                  className={inputClass}
                  placeholder="Ex: ABCDEFGHIJKLMNOPQRSTUV"
                />
              </div>
            </div>
          </section>

          {/* Dados Bancários */}
          <section className="bg-background-50 border border-background-200/70 rounded-lg p-5 mb-6">
            <h2 className="text-base font-heading font-semibold text-foreground-900 mb-4">
              Dados Bancários (PIX &amp; Boleto)
            </h2>
            <p className="text-xs text-foreground-400 mb-4">
              Usados para receber pagamentos por PIX à vista e emitir boletos parcelados. Os clientes veem esses dados na tela de confirmação do pedido.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pix_key" className={labelClass}>
                  Chave PIX
                </label>
                <input
                  id="pix_key"
                  type="text"
                  value={localSettings.pix_key || ''}
                  onChange={(e) => handleChange('pix_key', e.target.value)}
                  className={inputClass}
                  placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória"
                />
              </div>
              <div>
                <label htmlFor="pix_key_type" className={labelClass}>
                  Tipo da Chave PIX
                </label>
                <select
                  id="pix_key_type"
                  value={localSettings.pix_key_type || 'CPF'}
                  onChange={(e) => handleChange('pix_key_type', e.target.value)}
                  className={`${inputClass} cursor-pointer`}
                >
                  <option value="CPF">CPF</option>
                  <option value="CNPJ">CNPJ</option>
                  <option value="E-mail">E-mail</option>
                  <option value="Telefone">Telefone</option>
                  <option value="Aleatória">Aleatória</option>
                </select>
              </div>
              <div>
                <label htmlFor="bank_name" className={labelClass}>
                  Banco
                </label>
                <input
                  id="bank_name"
                  type="text"
                  value={localSettings.bank_name || ''}
                  onChange={(e) => handleChange('bank_name', e.target.value)}
                  className={inputClass}
                  placeholder="Ex: Banco do Brasil, Nubank..."
                />
              </div>
              <div>
                <label htmlFor="bank_holder" className={labelClass}>
                  Titular da Conta
                </label>
                <input
                  id="bank_holder"
                  type="text"
                  value={localSettings.bank_holder || ''}
                  onChange={(e) => handleChange('bank_holder', e.target.value)}
                  className={inputClass}
                  placeholder="Nome do titular"
                />
              </div>
              <div>
                <label htmlFor="bank_document" className={labelClass}>
                  CPF / CNPJ do Titular
                </label>
                <input
                  id="bank_document"
                  type="text"
                  value={localSettings.bank_document || ''}
                  onChange={(e) => handleChange('bank_document', e.target.value)}
                  className={inputClass}
                  placeholder="000.000.000-00"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="bank_branch" className={labelClass}>
                    Agência
                  </label>
                  <input
                    id="bank_branch"
                    type="text"
                    value={localSettings.bank_branch || ''}
                    onChange={(e) => handleChange('bank_branch', e.target.value)}
                    className={inputClass}
                    placeholder="0000"
                  />
                </div>
                <div>
                  <label htmlFor="bank_account" className={labelClass}>
                    Conta
                  </label>
                  <input
                    id="bank_account"
                    type="text"
                    value={localSettings.bank_account || ''}
                    onChange={(e) => handleChange('bank_account', e.target.value)}
                    className={inputClass}
                    placeholder="00000-0"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="payment_instructions" className={labelClass}>
                  Instruções de Pagamento / Boleto
                </label>
                <textarea
                  id="payment_instructions"
                  value={localSettings.payment_instructions || ''}
                  onChange={(e) => handleChange('payment_instructions', e.target.value)}
                  rows={4}
                  maxLength={500}
                  className={`${inputClass} resize-none`}
                  placeholder="Ex: Boleto gerado com vencimento em 3 dias úteis. O envio do produto acontece após a confirmação do pagamento."
                />
                <p className="text-xs text-foreground-400 mt-1">
                  {(localSettings.payment_instructions || '').length}/500
                </p>
              </div>
            </div>
          </section>

          {/* Fiscal & Custo (ERP) */}
          <section className="bg-background-50 border border-background-200/70 rounded-lg p-5 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-heading font-semibold text-foreground-900">
                  Fiscal &amp; Custo (ERP)
                </h2>
                <p className="text-xs text-foreground-500 mt-0.5">
                  Padrão de imposto de compra/importação e método de custeio dos produtos.
                </p>
              </div>
              <Link
                to="/admin/tax-profiles"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-600 hover:text-primary-700 cursor-pointer whitespace-nowrap"
              >
                <span className="w-4 h-4 flex items-center justify-center"><i className="ri-external-link-line"></i></span>
                Gerenciar Perfis Fiscais
              </Link>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="cost_method" className={labelClass}>
                  Método de custeio (padrão)
                </label>
                <select
                  id="cost_method"
                  value={localSettings.cost_method || 'moving_average'}
                  onChange={(e) => handleChange('cost_method', e.target.value)}
                  className={`${inputClass} cursor-pointer`}
                >
                  <option value="moving_average">Custo Médio Ponderado (padrão Brasil)</option>
                  <option value="last_entry">Última Entrada (substitui pelo último custo)</option>
                  <option value="fifo">FIFO (Primeiro a Entrar, Primeiro a Sair)</option>
                </select>
                <p className="text-xs text-foreground-400 mt-1">
                  Define como o custo real do produto é calculado ao receber Ordens de Compra / Importação.
                </p>
              </div>

              <div className="pt-3 border-t border-background-200/70">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                  <label className={labelClass}>
                    Padrão de importação (aplicado às ordens de importação)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLocalSettings((prev) => ({
                        ...prev,
                        default_import_regime: 'importado',
                        default_import_ii: '18',
                        default_import_ipi: '35',
                        default_import_icms: '18',
                        default_import_afrmm: '8',
                      }))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-primary-700 bg-primary-100 rounded-lg hover:bg-primary-200 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-magic-line"></i></span>
                      Aplicar Padrão
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingDefaults((v) => !v)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span className="w-3.5 h-3.5 flex items-center justify-center"><i className={editingDefaults ? 'ri-lock-line' : 'ri-pencil-line'}></i></span>
                      {editingDefaults ? 'Concluir edição' : 'Editar padrão'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLocalSettings((prev) => {
                        const isNacional = (prev.default_import_regime || 'importado') === 'nacional';
                        return isNacional
                          ? { ...prev, default_import_regime: 'importado', default_import_ii: '18', default_import_ipi: '35', default_import_icms: '18', default_import_afrmm: '8' }
                          : { ...prev, default_import_regime: 'nacional', default_import_ii: '0', default_import_ipi: '0', default_import_icms: '18', default_import_afrmm: '0' };
                      })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-secondary-800 bg-secondary-100 rounded-lg hover:bg-secondary-200 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-swap-line"></i></span>
                      Tipo: {(localSettings.default_import_regime || 'importado') === 'nacional' ? 'Nacional' : 'Importado'}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label htmlFor="default_import_ii" className={labelClass}>II (%)</label>
                    <input
                      id="default_import_ii"
                      type="number" min="0" step="0.01"
                      value={localSettings.default_import_ii || ''}
                      disabled={!editingDefaults}
                      onChange={(e) => handleChange('default_import_ii', e.target.value)}
                      className={`${inputClass} disabled:opacity-60`}
                    />
                  </div>
                  <div>
                    <label htmlFor="default_import_ipi" className={labelClass}>IPI (%)</label>
                    <input
                      id="default_import_ipi"
                      type="number" min="0" step="0.01"
                      value={localSettings.default_import_ipi || ''}
                      disabled={!editingDefaults}
                      onChange={(e) => handleChange('default_import_ipi', e.target.value)}
                      className={`${inputClass} disabled:opacity-60`}
                    />
                  </div>
                  <div>
                    <label htmlFor="default_import_icms" className={labelClass}>ICMS (%)</label>
                    <input
                      id="default_import_icms"
                      type="number" min="0" step="0.01"
                      value={localSettings.default_import_icms || ''}
                      disabled={!editingDefaults}
                      onChange={(e) => handleChange('default_import_icms', e.target.value)}
                      className={`${inputClass} disabled:opacity-60`}
                    />
                  </div>
                  <div>
                    <label htmlFor="default_import_afrmm" className={labelClass}>AFRMM (%)</label>
                    <input
                      id="default_import_afrmm"
                      type="number" min="0" step="0.01"
                      value={localSettings.default_import_afrmm || ''}
                      disabled={!editingDefaults}
                      onChange={(e) => handleChange('default_import_afrmm', e.target.value)}
                      className={`${inputClass} disabled:opacity-60`}
                    />
                  </div>
                </div>
                <p className="text-xs text-foreground-400 mt-2">
                  Usado no botão <strong className="text-foreground-600">“Aplicar padrão”</strong> das Ordens de Compra / Importação.
                  Impostos de importação ficam na ordem; nacionais, na nota/ordem de compra.
                </p>
              </div>
            </div>
          </section>

          {/* Save Button */}
          <div className="flex items-center gap-3">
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
                'Salvar Configurações'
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

        {statusManagerOpen && (
          <PurchaseStatusManager onClose={() => setStatusManagerOpen(false)} />
        )}

        {kindManagerOpen && (
          <PurchaseKindManager onClose={() => setKindManagerOpen(false)} />
        )}

        {optionManager && (
          <PurchaseOptionListManager listKey={optionManager} onClose={() => setOptionManager(null)} />
        )}
      </div>
    </AdminLayout>
  );
}