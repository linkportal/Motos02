import NicheStoreHome from './NicheStoreHome';

export default function ImoveisHome() {
  return (
    <NicheStoreHome
      badge="Portfólio 2026"
      title="Imóveis para morar e investir"
      subtitle="Casas, apartamentos, prédios, terrenos e áreas comerciais com documentação conferida e assessoria do começo ao fim."
      heroImage="https://readdy.ai/api/search-image?query=Modern%20contemporary%20house%20exterior%20with%20large%20glass%20windows%2C%20warm%20wood%20and%20concrete%20facade%2C%20landscaped%20garden%20with%20green%20plants%2C%20golden%20late%20afternoon%20light%2C%20clean%20architectural%20photography%2C%20wide%20angle%2C%20high%20detail&width=1600&height=900&seq=imoveis-hero-2026&orientation=landscape"
      heroAlt="Casa moderna à venda"
      ctaLabel="Ver Imóveis"
      categoriesBadge="Tipos de Imóvel"
      categoriesTitle="Escolha o Tipo de Imóvel"
      categoriesSubtitle="Do residencial ao comercial, tudo organizado por tipo para você filtrar em segundos."
      featuredTitle="Imóveis em Destaque"
      benefits={[
        {
          icon: 'ri-file-shield-2-line',
          title: 'Documentação conferida',
          text: 'Matrícula, certidões e regularização checadas antes de qualquer proposta.',
        },
        {
          icon: 'ri-walk-line',
          title: 'Visita acompanhada',
          text: 'Agende a visita com um corretor e conheça o imóvel sem pressa.',
        },
        {
          icon: 'ri-hand-coin-line',
          title: 'Simulação de financiamento',
          text: 'Comparamos as condições dos principais bancos para você decidir melhor.',
        },
      ]}
      offers={[
        {
          title: 'Casas prontas para morar',
          subtitle: 'Sobrados, casas em condomínio e opções com quintal em Curitiba e região metropolitana.',
          category: 'Casas',
          image:
            'https://readdy.ai/api/search-image?query=Bright%20family%20living%20room%20of%20a%20modern%20house%20with%20sofa%2C%20plants%20and%20large%20windows%20overlooking%20a%20garden%2C%20warm%20natural%20daylight%2C%20clean%20interior%20design%20photography%2C%20cozy%20and%20inviting%2C%20high%20detail&width=1200&height=600&seq=imoveis-oferta-casas&orientation=landscape',
        },
        {
          title: 'Prédios e áreas comerciais',
          subtitle: 'Imóveis para renda e operação: lajes corporativas, salas e galpões industriais.',
          category: 'Prédios',
          image:
            'https://readdy.ai/api/search-image?query=Modern%20commercial%20building%20facade%20with%20glass%20curtain%20wall%20reflecting%20blue%20sky%2C%20urban%20business%20district%2C%20low%20angle%20architectural%20photography%2C%20clean%20geometric%20lines%2C%20professional%20real%20estate%20look&width=1200&height=600&seq=imoveis-oferta-predios&orientation=landscape',
        },
      ]}
      ctaTitle="Quer vender ou alugar seu imóvel?"
      ctaText="Avaliamos seu imóvel, montamos o anúncio e cuidamos das visitas e da negociação para você."
      ctaButton="Falar com um corretor"
    />
  );
}