import NicheStoreHome from './NicheStoreHome';

export default function EmpilhadeirasHome() {
  return (
    <NicheStoreHome
      badge="Movimentação de Carga"
      title="Empilhadeiras prontas para operar"
      subtitle="Elétricas, a diesel e GLP, novas e usadas, com revisão completa, capacidade de 1 a 8 toneladas e suporte técnico."
      heroImage="https://readdy.ai/api/search-image?query=Yellow%20industrial%20forklift%20lifting%20wooden%20pallet%20inside%20a%20clean%20bright%20warehouse%20with%20tall%20storage%20racks%2C%20neutral%20grey%20floor%2C%20professional%20industrial%20photography%2C%20sharp%20detail%2C%20wide%20angle&width=1600&height=900&seq=empilhadeiras-hero-2026&orientation=landscape"
      heroAlt="Empilhadeira em operacao no galpao"
      ctaLabel="Ver Empilhadeiras"
      categoriesBadge="Por Tipo de Motor"
      categoriesTitle="Encontre a Empilhadeira Certa"
      categoriesSubtitle="Compare elétrica, diesel e GLP e escolha conforme o ambiente e a carga da sua operação."
      featuredTitle="Equipamentos em Destaque"
      benefits={[
        {
          icon: 'ri-tools-line',
          title: 'Revisão completa',
          text: 'Motor, hidráulica, freios e bateria testados antes da entrega.',
        },
        {
          icon: 'ri-shield-check-line',
          title: 'Laudo e procedência',
          text: 'Equipamentos com histórico e laudo técnico da condição real.',
        },
        {
          icon: 'ri-customer-service-2-line',
          title: 'Suporte e peças',
          text: 'Atendimento técnico e fornecimento de peças de reposição.',
        },
      ]}
      offers={[
        {
          title: 'Empilhadeiras elétricas',
          subtitle: 'Ideais para ambientes fechados: sem emissão, silenciosas e com baixo custo por hora.',
          category: 'Elétricas',
          image:
            'https://readdy.ai/api/search-image?query=Electric%20forklift%20charging%20station%20inside%20a%20modern%20clean%20warehouse%20with%20blue%20metal%20racks%20and%20bright%20lighting%2C%20industrial%20logistics%20scene%2C%20professional%20photography%2C%20high%20detail&width=1200&height=600&seq=empilhadeiras-oferta-eletricas&orientation=landscape',
        },
        {
          title: 'Usadas revisadas',
          subtitle: 'Equipamentos seminovos com revisão e garantia, prontos para entrar em operação.',
          category: 'Usadas',
          image:
            'https://readdy.ai/api/search-image?query=Used%20industrial%20forklift%20parked%20in%20a%20workshop%20yard%20with%20concrete%20floor%20and%20tools%20nearby%2C%20mechanic%20inspection%20scene%2C%20natural%20daylight%2C%20rustic%20industrial%20atmosphere%2C%20high%20detail&width=1200&height=600&seq=empilhadeiras-oferta-usadas&orientation=landscape',
        },
      ]}
      ctaTitle="Precisa de uma empilhadeira sob medida?"
      ctaText="Conte a capacidade de carga e o tipo de operação — indicamos o modelo certo e passamos o orçamento."
      ctaButton="Pedir cotação"
    />
  );
}