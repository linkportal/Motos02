/**
 * CONEXÕES — o texto que explica cada conexão e ensina como ligá-la.
 *
 * Cada conexão (Wix, Nuvemshop, Bling, Shopee...) tem:
 *  - explain: o que é e para que serve esta conexão;
 *  - steps: como obter os dados de acesso, passo a passo;
 *  - docsUrl: onde ficam esses dados;
 *  - authFlow: como o acesso é feito (chave de API, OAuth 2.0 ou nenhum);
 *  - idLabel / keyLabel: o nome que o "ID do canal" e a "Chave" recebem aqui.
 *
 * Estes textos são só o padrão inicial: a página Conexões permite editar,
 * criar e excluir conexões, e o formulário do canal passa a ler daqui.
 */

export type AuthFlow = 'api_key' | 'oauth2' | 'none';

export interface ConnectionGuide {
  explain: string;
  steps: string[];
  docsUrl: string;
  authFlow: AuthFlow;
  idLabel: string;
  keyLabel: string;
  urlHint: string;
}

export const AUTH_FLOW_OPTIONS: { value: AuthFlow; label: string }[] = [
  { value: 'api_key', label: 'Chave de API' },
  { value: 'oauth2', label: 'OAuth 2.0' },
  { value: 'none', label: 'Sem integração' },
];

export function authFlowLabel(flow?: string | null): string {
  return AUTH_FLOW_OPTIONS.find((o) => o.value === flow)?.label || 'Chave de API';
}

export const DEFAULT_GUIDE: ConnectionGuide = {
  explain:
    'Conexão sem integração automática: usada quando a origem dos dados não tem um sistema próprio para conversar. O canal funciona com dados digitados ou importados por planilha.',
  steps: [
    'Dê um nome ao canal que identifique de onde vêm os dados.',
    'Informe o endereço do site ou do painel dessa origem, se existir.',
    'Preencha o ID e a chave somente se essa origem fornecer esses dados — sem eles o canal continua funcionando como cadastro.',
    'Marque as tabelas que este canal abastece ou recebe (Produtos, Categorias, Inbox, Cadastro, Pedidos).',
    'Escolha país e moeda e salve.',
  ],
  docsUrl: '',
  authFlow: 'api_key',
  idLabel: 'ID do canal',
  keyLabel: 'Chave de API',
  urlHint: 'Endereço do site ou painel desta conexão, se houver.',
};

/**
 * Conexões que já têm integração automática de verdade (edge functions
 * publicadas que leem e gravam no sistema do parceiro).
 * Tudo o que não está aqui é cadastro: o canal guarda nome, ID e chave, mas a
 * troca de dados é feita por importação ou digitação.
 */
export const REAL_INTEGRATION_KEYS: string[] = ['wix', 'nuvemshop', 'mercadolivre', 'bling'];

export function hasRealIntegration(key?: string | null): boolean {
  return Boolean(key && REAL_INTEGRATION_KEYS.includes(key));
}

export const CONNECTION_GUIDES: Record<string, ConnectionGuide> = {
  wix: {
    explain:
      'O Wix é a plataforma do site da loja. Pelo Wix chegam os pedidos, os contatos e as conversas do site, e por ele saem os produtos e as categorias que você cadastra aqui.',
    steps: [
      'Entre em manage.wix.com e abra a sua loja.',
      'Vá em Configurações → Integrações → Chave de API (API Key) e gere uma chave com permissão de leitura e escrita.',
      'Copie o ID do site, que aparece na URL do painel depois de "dashboard/".',
      'Volte aqui, informe o ID do canal e cole a chave.',
    ],
    docsUrl: 'https://dev.wix.com/docs/rest',
    authFlow: 'api_key',
    idLabel: 'ID do canal (ID do site no Wix)',
    keyLabel: 'Chave (API Key do Wix)',
    urlHint: 'Endereço público da loja, por exemplo https://minhaloja.com.br.',
  },
  nuvemshop: {
    explain:
      'A Nuvemshop é a plataforma do site. Por ela entram pedidos e clientes, e saem os produtos com as suas variações e o estoque.',
    steps: [
      'Entre no painel da Nuvemshop e abra Configurações → Integrações → Aplicativos personalizados.',
      'Crie um aplicativo e copie o ID do aplicativo e o Token de acesso.',
      'O ID da loja aparece nas configurações da conta.',
      'Preencha o ID do canal com o ID da loja e cole o token como chave.',
    ],
    docsUrl: 'https://tiendanube.github.io/api-documentation/',
    authFlow: 'oauth2',
    idLabel: 'ID do canal (ID da loja)',
    keyLabel: 'Chave (Token de acesso)',
    urlHint: 'Endereço público da loja na Nuvemshop.',
  },
  bling: {
    explain:
      'O Bling é um ERP: não é uma loja, é o sistema que centraliza compras (fornecedores) e vendas (pedidos, notas fiscais). Serve para manter estoque, custos e pedidos sincronizados com o que acontece aqui. No envio, os produtos vão com as suas variações e SKUs, as categorias locais são criadas no Bling com o mesmo nome e os pedidos aprovados viram pedido de venda.',
    steps: [
      'Entre em developer.bling.com.br/aplicativos (ou Central de Extensões → Área do integrador).',
      'Clique em "Criar aplicativo" e informe a Redirect URL do sistema.',
      'Abra a aba "Informações do app": o Client ID é o ID do canal.',
      'O Client Secret (ícone de olho, ao lado do Client ID) é a chave.',
      'Salve o canal e, no bloco "Autorização do Bling", clique em abrir autorização e autorize com a conta do ERP.',
      'Copie o código que aparece no endereço depois de ?code=, cole no campo e clique em Conectar.',
    ],
    docsUrl: 'https://developer.bling.com.br/aplicativos',
    authFlow: 'oauth2',
    idLabel: 'ID do canal (Client ID)',
    keyLabel: 'Chave (Client Secret)',
    urlHint: 'O endereço do ERP é sempre https://www.bling.com.br.',
  },
  mercadolivre: {
    explain:
      'O Mercado Livre é marketplace de vendas: os anúncios, o estoque e os pedidos ficam lá e precisam ser espelhados aqui. Também pode ser usado como origem de compras.',
    steps: [
      'Entre em developers.mercadolivre.com.br e crie um aplicativo.',
      'Copie o App ID, que será o ID do canal.',
      'Copie o Secret Key, que será a chave.',
      'Autorize o aplicativo na sua conta para gerar o token de acesso.',
    ],
    docsUrl: 'https://developers.mercadolivre.com.br/',
    authFlow: 'oauth2',
    idLabel: 'ID do canal (App ID)',
    keyLabel: 'Chave (Secret Key)',
    urlHint: 'Endereço da sua loja dentro do Mercado Livre.',
  },
  shopee: {
    explain:
      'A Shopee é marketplace de vendas. Por enquanto a integração é de leitura: importamos produtos, estoque e pedidos da Shopee para cá.',
    steps: [
      'Entre em open.shopee.com e crie uma conta de desenvolvedor.',
      'Crie um aplicativo e copie o Partner ID (ID do canal).',
      'Copie o Partner Key (chave).',
      'Autorize a loja para gerar o access token da loja.',
    ],
    docsUrl: 'https://open.shopee.com/',
    authFlow: 'oauth2',
    idLabel: 'ID do canal (Partner ID)',
    keyLabel: 'Chave (Partner Key)',
    urlHint: 'Endereço da sua loja na Shopee.',
  },
  amazon: {
    explain:
      'A Amazon é marketplace de vendas. A integração usa o Seller Central para espelhar anúncios, estoque e pedidos.',
    steps: [
      'Entre em sellercentral.amazon.com.br e abra Apps e Serviços → Desenvolver aplicativos.',
      'Crie um aplicativo e copie o Client ID.',
      'Copie o Client Secret.',
      'Autorize o aplicativo na sua conta de vendedor.',
    ],
    docsUrl: 'https://developer-docs.amazon.com/sp-api/',
    authFlow: 'oauth2',
    idLabel: 'ID do canal (Client ID)',
    keyLabel: 'Chave (Client Secret)',
    urlHint: 'Endereço da sua loja na Amazon.',
  },
  whatsapp: {
    explain:
      'O WhatsApp não é um catálogo: é o canal de conversa. Ele aparece no CRM (Inbox) para atender clientes e confirmar pedidos feitos em outros canais.',
    steps: [
      'Entre em business.facebook.com e abra a sua conta comercial.',
      'Em WhatsApp → Configuração da API, copie o ID do número de telefone.',
      'Gere o token permanente do sistema e use como chave.',
      'Cadastre o número na plataforma de mensagens para receber e enviar.',
    ],
    docsUrl: 'https://developers.facebook.com/docs/whatsapp',
    authFlow: 'api_key',
    idLabel: 'ID do canal (ID do número)',
    keyLabel: 'Chave (Token de acesso)',
    urlHint: 'Endereço do painel do WhatsApp Business, se quiser guardar a referência.',
  },
  ebay: {
    explain:
      'O eBay é marketplace internacional. Serve tanto para vender (anúncios e pedidos) quanto para comprar de fornecedores que só atendem por lá.',
    steps: [
      'Entre em developer.ebay.com e crie um conjunto de chaves (keyset).',
      'Copie o App ID (Client ID), que será o ID do canal.',
      'Copie o Cert ID (Client Secret), que será a chave.',
      'Gere o token de usuário para a sua conta de vendedor.',
    ],
    docsUrl: 'https://developer.ebay.com/',
    authFlow: 'oauth2',
    idLabel: 'ID do canal (App ID)',
    keyLabel: 'Chave (Cert ID)',
    urlHint: 'Endereço da sua loja no eBay.',
  },
  '1688': {
    explain:
      'O 1688 é o atacado chinês do grupo Alibaba. É usado para compras: os fornecedores, preços em yuan e pedidos de importação vêm de lá.',
    steps: [
      'Abra uma conta de comprador no 1688.com.',
      'Cadastre-se no open.1688.com para obter o App Key.',
      'Copie o App Key (ID do canal) e o App Secret (chave).',
      'Autorize o aplicativo para gerar o token de acesso.',
    ],
    docsUrl: 'https://open.1688.com/',
    authFlow: 'oauth2',
    idLabel: 'ID do canal (App Key)',
    keyLabel: 'Chave (App Secret)',
    urlHint: 'O endereço do atacado é https://www.1688.com.',
  },
  alibaba: {
    explain:
      'O Alibaba é o atacado internacional. Serve para compras: fornecedores, cotações e pedidos de importação em dólar.',
    steps: [
      'Entre em open.alibaba.com e crie um aplicativo.',
      'Copie o App Key (ID do canal).',
      'Copie o App Secret (chave).',
      'Autorize o aplicativo na sua conta Alibaba.',
    ],
    docsUrl: 'https://open.alibaba.com/',
    authFlow: 'oauth2',
    idLabel: 'ID do canal (App Key)',
    keyLabel: 'Chave (App Secret)',
    urlHint: 'O endereço do atacado é https://www.alibaba.com.',
  },
  aliexpress: {
    explain:
      'O AliExpress é usado principalmente para compras de amostras e de pequenos volumes, com preço em dólar e frete internacional.',
    steps: [
      'Entre em openservice.aliexpress.com e crie um aplicativo.',
      'Copie o App Key (ID do canal).',
      'Copie o App Secret (chave).',
      'Autorize o aplicativo na sua conta AliExpress.',
    ],
    docsUrl: 'https://openservice.aliexpress.com/',
    authFlow: 'oauth2',
    idLabel: 'ID do canal (App Key)',
    keyLabel: 'Chave (App Secret)',
    urlHint: 'O endereço da loja é https://www.aliexpress.com.',
  },
  cj: {
    explain:
      'A CJ Dropshipping é fornecedora de dropshipping: ela envia direto ao cliente final. Serve para compras e para o envio dos pedidos vendidos aqui.',
    steps: [
      'Entre em cjdropshipping.com e abra a área de desenvolvedor (API).',
      'Gere o API Key (chave).',
      'Copie o e-mail da conta, que funciona como ID do canal.',
      'Informe os dois aqui para que a CJ seja encontrada nos pedidos.',
    ],
    docsUrl: 'https://developers.cjdropshipping.com/',
    authFlow: 'api_key',
    idLabel: 'ID do canal (e-mail da conta)',
    keyLabel: 'Chave (API Key)',
    urlHint: 'O endereço da CJ é https://cjdropshipping.com.',
  },
  direto: {
    explain:
      'Conexão sem integração: serve para fornecedor direto, fábrica ou qualquer origem em que os dados são digitados ou importados por planilha, sem sistema para conversar.',
    steps: [
      'Dê um nome ao canal que identifique a origem.',
      'Preencha o ID e a chave somente se essa origem fornecer esses dados.',
      'Escolha país e moeda e salve.',
    ],
    docsUrl: '',
    authFlow: 'none',
    idLabel: 'ID do canal',
    keyLabel: 'Chave',
    urlHint: 'Endereço do fornecedor ou do site, se houver.',
  },
};

/** `true` quando a explicação salva ainda é a herdada do texto genérico. */
export function isGenericExplain(text?: string | null): boolean {
  const t = String(text || '').trim().toLowerCase();
  if (!t) return true;
  if (t === DEFAULT_GUIDE.explain.toLowerCase()) return true;
  return t.startsWith('conexão genérica') || t.startsWith('conexão sem integração automática');
}

/** `true` quando o passo a passo salvo ainda é o genérico (nunca foi escrito à mão). */
export function stepsAreGeneric(steps?: string[] | null): boolean {
  if (!steps || steps.length === 0) return true;
  const first = String(steps[0] || '').trim().toLowerCase();
  if (!first) return true;
  if (first === DEFAULT_GUIDE.steps[0].trim().toLowerCase()) return true;
  return first.startsWith('informe o nome do canal') || first.startsWith('dê um nome ao canal');
}

/** `true` quando o rótulo salvo é o padrão do sistema, não o nome real do dado. */
export function isGenericIdLabel(text?: string | null): boolean {
  const t = String(text || '').trim().toLowerCase();
  return !t || t === 'id do canal';
}

export function isGenericKeyLabel(text?: string | null): boolean {
  const t = String(text || '').trim().toLowerCase();
  return !t || t === 'chave de api' || t === 'chave';
}

/**
 * Devolve a orientação da conexão. Quando a chave não é exata, procura por
 * semelhança de nome (ex.: "whatsapp-do-8815" herda o texto do WhatsApp), o que
 * evita conexões presas no texto genérico só porque foram criadas com outro id.
 */
export function connectionGuide(key?: string | null): ConnectionGuide {
  if (!key) return { ...DEFAULT_GUIDE };
  const found = CONNECTION_GUIDES[key];
  if (found) return { ...found };
  const lower = String(key).toLowerCase();
  const similar = Object.keys(CONNECTION_GUIDES).find((k) => lower.includes(k));
  if (similar) return { ...CONNECTION_GUIDES[similar] };
  return { ...DEFAULT_GUIDE };
}

/** `true` quando a conexão ainda não tem explicação e passo a passo próprios. */
export function isGenericGuide(key?: string | null): boolean {
  if (!key) return true;
  if (CONNECTION_GUIDES[key]) return false;
  const lower = String(key).toLowerCase();
  return !Object.keys(CONNECTION_GUIDES).some((k) => lower.includes(k));
}