interface ChannelGuideItem {
  key: string;
  name: string;
  icon: string;
  accent: string;
  docsLabel: string;
  docsUrl: string;
  steps: string[];
  note?: string;
}

const GUIDES: ChannelGuideItem[] = [
  {
    key: 'wix',
    name: 'Wix.com',
    icon: 'ri-windows-line',
    accent: 'bg-secondary-100 text-secondary-700',
    docsLabel: 'dev.wix.com',
    docsUrl: 'https://dev.wix.com',
    steps: [
      'Acesse o Wix Developers (dev.wix.com) com a conta dona do site.',
      'Abra seu site em "Apps & APIs" e crie uma nova chave de API.',
      'Marque leitura para Contatos, Pedidos e Inbox, e leitura/escrita para Produtos.',
      'Copie o ID do site (na URL do painel do Wix, depois de /dashboard/).',
      'Cole a chave e o ID aqui no canal Wix e clique em "Testar Canal".',
    ],
    note: 'A chave do Wix é da conta; o ID do site diz qual loja acessar. Ambos precisam ser da mesma conta.',
  },
  {
    key: 'nuvemshop',
    name: 'Nuvemshop',
    icon: 'ri-shopping-bag-3-line',
    accent: 'bg-primary-100 text-primary-700',
    docsLabel: 'nuvemshop.com.br/parceiros',
    docsUrl: 'https://www.nuvemshop.com.br/parceiros',
    steps: [
      'Crie uma conta de parceiro/desenvolvedor na Nuvemshop.',
      'Registre um aplicativo e gere o Access Token (token de aplicativo).',
      'Anote o ID da loja (aparece no painel da Nuvemshop).',
      'Cole o Access Token e o ID da loja aqui no canal Nuvemshop.',
      'Clique em "Testar Canal" e depois vá para Sincronização para importar/enviar produtos.',
    ],
    note: 'O token de aplicativo dá acesso à loja vinculada. Guarde o ID da loja para ligar ao lugar certo.',
  },
  {
    key: 'shopee',
    name: 'Shopee',
    icon: 'ri-shopping-bag-line',
    accent: 'bg-accent-100 text-accent-700',
    docsLabel: 'open.shopee.com',
    docsUrl: 'https://open.shopee.com',
    steps: [
      'Crie uma conta de desenvolvedor na Shopee Open Platform.',
      'Cadastre um app e aguarde a aprovação para obter partner_id e partner_key.',
      'Preencha o formulário de autorização da loja para receber o access_token.',
      'Anote o Shop ID (aparece no painel do vendedor).',
      'Cole as credenciais aqui no canal Shopee e clique em "Testar Canal".',
    ],
    note: 'A Shopee exige app aprovado para leitura. No campo do token, cole o JSON com partner_id, partner_key, shop_id e access_token. O envio de produtos é feito pelo painel da Shopee.',
  },
  {
    key: 'mercadolivre',
    name: 'Mercado Livre',
    icon: 'ri-store-2-line',
    accent: 'bg-secondary-100 text-secondary-700',
    docsLabel: 'developers.mercadolivre.com.br',
    docsUrl: 'https://developers.mercadolivre.com.br',
    steps: [
      'Crie uma aplicação no Mercado Livre Developers.',
      'Autorize a aplicação para gerar o Access Token do vendedor.',
      'Anote o Seller ID (ID do vendedor no Mercado Livre).',
      'Cole o Access Token e o Seller ID aqui no canal Mercado Livre.',
      'Clique em "Testar Canal" e depois sincronize os anúncios.',
    ],
    note: 'O Access Token expira em algum tempo; se o acesso cair, gere um novo token no Mercado Livre Developers.',
  },
];

/**
 * Guia passo a passo de cada canal, exibido abaixo dos cartões.
 * Cada canal traz o passo a passo e o link do painel de desenvolvedores.
 */
export default function ChannelGuide() {
  return (
    <div className="mt-6">
      <div className="mb-4">
        <h3 className="font-heading font-semibold text-foreground-900 text-base flex items-center gap-2">
          <span className="w-5 h-5 flex items-center justify-center"><i className="ri-guide-line text-primary-500"></i></span>
          Guia passo a passo de cada canal
        </h3>
        <p className="text-xs text-foreground-500 mt-1">
          Como conseguir a chave/token de cada canal e ligar ao seu cadastro.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {GUIDES.map((g) => (
          <div key={g.key} className="bg-background-50 border border-background-200/70 rounded-xl p-5">
            <div className="flex items-center gap-3 mb-3">
              <span className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${g.accent}`}>
                <i className={`${g.icon} text-lg`}></i>
              </span>
              <h4 className="font-heading font-semibold text-foreground-900 text-sm">{g.name}</h4>
            </div>

            <ol className="space-y-2 list-none">
              {g.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-background-100 text-foreground-600 flex items-center justify-center text-[11px] font-bold flex-shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span className="text-xs text-foreground-600 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>

            {g.note && (
              <p className="text-[11px] text-foreground-400 leading-relaxed mt-3 flex items-start gap-1.5">
                <span className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <i className="ri-information-line"></i>
                </span>
                {g.note}
              </p>
            )}

            <a
              href={g.docsUrl}
              target="_blank"
              rel="nofollow noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-600 hover:text-primary-700 hover:underline cursor-pointer mt-3 whitespace-nowrap"
            >
              <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-external-link-line"></i></span>
              Painel de desenvolvedores · {g.docsLabel}
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}