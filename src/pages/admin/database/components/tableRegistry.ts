export interface DbTableConfig {
  name: string;
  label: string;
  icon: string;
  group: string;
  description: string;
  special?: 'contacts';
}

export const DB_GROUPS = [
  'Clientes & CRM',
  'Catálogo',
  'Pedidos & Loja',
  'Compras & Fornecedores',
  'Custos & Concorrência',
  'Financeiro',
  'Marketing & Conteúdo',
  'Canais & Integrações',
  'Sistema',
] as const;

export const DB_TABLES: DbTableConfig[] = [
  // Clientes & CRM
  {
    name: 'contacts',
    label: 'Contatos',
    icon: 'ri-contacts-book-2-line',
    group: 'Clientes & CRM',
    description: 'Tabela única de contatos (Loja + CRM + B2B) com plataforma e canal editáveis',
    special: 'contacts',
  },
  { name: 'crm_deals', label: 'Negócios', icon: 'ri-hand-coin-line', group: 'Clientes & CRM', description: 'Negócios abertos no funil comercial' },
  { name: 'crm_pipeline_stages', label: 'Etapas do Funil', icon: 'ri-flow-chart', group: 'Clientes & CRM', description: 'Etapas configuradas do pipeline' },
  { name: 'crm_tasks', label: 'Tarefas', icon: 'ri-task-line', group: 'Clientes & CRM', description: 'Tarefas e follow-ups do CRM' },
  { name: 'crm_interactions', label: 'Interações', icon: 'ri-chat-3-line', group: 'Clientes & CRM', description: 'Histórico de interações com contatos' },
  { name: 'b2b_price_items', label: 'Preços B2B', icon: 'ri-price-tag-2-line', group: 'Clientes & CRM', description: 'Tabelas de preço por cliente atacadista' },
  { name: 'referrals', label: 'Indicações', icon: 'ri-share-forward-line', group: 'Clientes & CRM', description: 'Programa de indicações e comissões' },

  // Catálogo
  { name: 'product_items', label: 'Produtos', icon: 'ri-store-2-line', group: 'Catálogo', description: 'Produtos do catálogo da loja' },
  { name: 'product_categories', label: 'Categorias', icon: 'ri-folder-line', group: 'Catálogo', description: 'Categorias de produtos' },
  { name: 'product_variants', label: 'Variantes', icon: 'ri-stack-line', group: 'Catálogo', description: 'Variações de produtos (cor, tamanho...)' },
  { name: 'product_skus', label: 'SKUs', icon: 'ri-barcode-line', group: 'Catálogo', description: 'SKUs individuais por variante' },
  { name: 'product_custom_fields', label: 'Campos Personalizados', icon: 'ri-input-field', group: 'Catálogo', description: 'Definição dos campos extras do produto' },
  { name: 'product_custom_values', label: 'Valores de Campos', icon: 'ri-list-check-2', group: 'Catálogo', description: 'Valores preenchidos por produto' },
  { name: 'product_channel_links', label: 'Vínculos com Canais', icon: 'ri-links-line', group: 'Catálogo', description: 'Produto ligado a cada canal de venda' },

  // Pedidos & Loja
  { name: 'order_headers', label: 'Pedidos', icon: 'ri-shopping-bag-line', group: 'Pedidos & Loja', description: 'Cabeçalhos dos pedidos da loja' },
  { name: 'order_items', label: 'Itens de Pedido', icon: 'ri-list-ordered', group: 'Pedidos & Loja', description: 'Itens individuais de cada pedido' },
  { name: 'carts', label: 'Carrinhos', icon: 'ri-shopping-cart-2-line', group: 'Pedidos & Loja', description: 'Carrinhos abertos e convertidos' },
  { name: 'cart_recovery', label: 'Recuperação de Carrinho', icon: 'ri-mail-send-line', group: 'Pedidos & Loja', description: 'Disparos de recuperação de carrinho' },
  { name: 'coupons', label: 'Cupons', icon: 'ri-coupon-3-line', group: 'Pedidos & Loja', description: 'Cupons de desconto ativos' },
  { name: 'promotions', label: 'Promoções', icon: 'ri-discount-percent-line', group: 'Pedidos & Loja', description: 'Promoções e campanhas de preço' },
  { name: 'fulfillment_processed', label: 'Fulfillment', icon: 'ri-checkbox-multiple-line', group: 'Pedidos & Loja', description: 'Pedidos já processados no fulfillment' },

  // Compras & Fornecedores
  { name: 'suppliers', label: 'Fornecedores', icon: 'ri-team-line', group: 'Compras & Fornecedores', description: 'Fornecedores cadastrados' },
  { name: 'product_suppliers', label: 'Produto × Fornecedor', icon: 'ri-links-line', group: 'Compras & Fornecedores', description: 'Vínculos entre produtos e fornecedores' },
  { name: 'supplier_listings', label: 'Anúncios de Fornecedor', icon: 'ri-file-list-line', group: 'Compras & Fornecedores', description: 'Anúncios capturados dos fornecedores' },
  { name: 'purchase_orders', label: 'Ordens de Compra', icon: 'ri-file-list-3-line', group: 'Compras & Fornecedores', description: 'Ordens de compra emitidas' },
  { name: 'purchase_order_items', label: 'Itens de Compra', icon: 'ri-list-check', group: 'Compras & Fornecedores', description: 'Itens de cada ordem de compra' },
  { name: 'import_orders', label: 'Importações', icon: 'ri-ship-line', group: 'Compras & Fornecedores', description: 'Processos de importação' },
  { name: 'import_order_items', label: 'Itens de Importação', icon: 'ri-ship-2-line', group: 'Compras & Fornecedores', description: 'Itens de cada importação' },
  { name: 'import_trackings', label: 'Rastreamentos', icon: 'ri-map-pin-time-line', group: 'Compras & Fornecedores', description: 'Eventos de rastreamento de importações' },

  // Custos & Concorrência
  { name: 'competitors', label: 'Concorrentes', icon: 'ri-eye-line', group: 'Custos & Concorrência', description: 'Concorrentes monitorados' },
  { name: 'competitor_products', label: 'Produtos Concorrentes', icon: 'ri-article-line', group: 'Custos & Concorrência', description: 'Produtos vinculados a concorrentes' },
  { name: 'competitor_price_history', label: 'Histórico de Preços', icon: 'ri-line-chart-line', group: 'Custos & Concorrência', description: 'Evolução de preços dos concorrentes' },
  { name: 'product_cost_movements', label: 'Movimentos de Custo', icon: 'ri-arrow-left-right-line', group: 'Custos & Concorrência', description: 'Lançamentos de custo por produto' },
  { name: 'stock_valuation_layers', label: 'Camadas de Valoração', icon: 'ri-stack-line', group: 'Custos & Concorrência', description: 'Camadas de custo do estoque' },
  { name: 'cost_closings', label: 'Fechamentos de Custo', icon: 'ri-lock-line', group: 'Custos & Concorrência', description: 'Fechamentos mensais de custo' },
  { name: 'cost_revaluations', label: 'Reavaliações de Custo', icon: 'ri-refresh-line', group: 'Custos & Concorrência', description: 'Reavaliações aplicadas ao estoque' },

  // Financeiro
  { name: 'finance_accounts', label: 'Contas Financeiras', icon: 'ri-bank-line', group: 'Financeiro', description: 'Contas bancárias e caixas' },
  { name: 'finance_transactions', label: 'Transações', icon: 'ri-exchange-dollar-line', group: 'Financeiro', description: 'Movimentações financeiras' },
  { name: 'payables', label: 'Contas a Pagar', icon: 'ri-arrow-up-circle-line', group: 'Financeiro', description: 'Títulos a pagar' },
  { name: 'payable_installments', label: 'Parcelas a Pagar', icon: 'ri-calendar-event-line', group: 'Financeiro', description: 'Parcelas dos títulos a pagar' },
  { name: 'receivables', label: 'Contas a Receber', icon: 'ri-arrow-down-circle-line', group: 'Financeiro', description: 'Títulos a receber' },
  { name: 'receivable_installments', label: 'Parcelas a Receber', icon: 'ri-calendar-check-line', group: 'Financeiro', description: 'Parcelas dos títulos a receber' },
  { name: 'payment_conditions', label: 'Condições de Pagamento', icon: 'ri-hand-coin-line', group: 'Financeiro', description: 'Prazos e formas de pagamento' },
  { name: 'tax_profiles', label: 'Perfis Tributários', icon: 'ri-percent-line', group: 'Financeiro', description: 'Regras de impostos por operação' },

  // Marketing & Conteúdo
  { name: 'marketing_posts', label: 'Posts de Marketing', icon: 'ri-megaphone-line', group: 'Marketing & Conteúdo', description: 'Posts e campanhas planejadas' },
  { name: 'blog_posts', label: 'Blog', icon: 'ri-quill-pen-line', group: 'Marketing & Conteúdo', description: 'Artigos publicados no blog' },
  { name: 'videos', label: 'Vídeos', icon: 'ri-video-line', group: 'Marketing & Conteúdo', description: 'Vídeos cadastrados na loja' },

  // Canais & Integrações
  { name: 'channel_sites', label: 'Canais', icon: 'ri-store-3-line', group: 'Canais & Integrações', description: 'Canais conectados (lojas e marketplaces), com a credencial de cada um' },
  { name: 'channel_site_code_versions', label: 'Versões de Código', icon: 'ri-code-s-slash-line', group: 'Canais & Integrações', description: 'Histórico de código por site' },
  { name: 'sync_history', label: 'Histórico de Sincronização', icon: 'ri-history-line', group: 'Canais & Integrações', description: 'Execuções de sincronização e falhas' },

  // Sistema
  { name: 'settings', label: 'Configurações', icon: 'ri-settings-3-line', group: 'Sistema', description: 'Preferências gerais do sistema' },
  { name: 'admin_users', label: 'Administradores', icon: 'ri-shield-user-line', group: 'Sistema', description: 'Quem tem permissão de administrador' },
];

export const DB_TABLE_NAMES = DB_TABLES.map((t) => t.name);

export function findTable(name: string): DbTableConfig | undefined {
  return DB_TABLES.find((t) => t.name === name);
}