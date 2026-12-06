export type BrandKey = 'moto' | 'bike' | 'calcados' | 'joias' | 'eroticos' | 'imoveis' | 'empilhadeiras';

export interface BrandConfig {
  key: BrandKey;
  /** Nome curto usado no seletor de marca */
  shortLabel: string;
  /** Nome completo da loja (rodapé, título) */
  name: string;
  /** Slogan exibido no rodapé */
  tagline: string;
  /** Ícone Remix da marca (logo) */
  logoIcon: string;
  /** Título de página/document */
  titleTag: string;
  /** Links de navegação da vitrine */
  navLinks: { label: string; path: string }[];
  /** Rótulo do botão principal (CTA) */
  ctaLabel: string;
  /** Nome do produto genérico usado nos textos ("motos", "calçados") */
  productPlural: string;
  /** Singular do produto (quando não é apenas remover a última letra) */
  productSingular?: string;
  catalogTitle: string;
  catalogSubtitle: string;
  /** Teto padrão da faixa de preço nos filtros */
  defaultPriceMax: number;
  /** Incremento do slider de preço (padrão: 1000 para motos, 50 para as demais) */
  priceStep?: number;
  /** Ícone default das categorias */
  defaultCategoryIcon: string;
  /** Ícones por nome de categoria */
  categoryIcons: Record<string, string>;
  /** Moeda exibida na vitrine (padrão BRL) */
  currency?: string;
}

export const BRANDS: BrandConfig[] = [
  {
    key: 'moto',
    shortLabel: 'Motos',
    name: 'E-MotoStore',
    tagline:
      'Sua loja especializada em motos elétricas. Os melhores modelos, os melhores preços e a melhor experiência de compra.',
    logoIcon: 'ri-motorbike-line',
    titleTag: 'E-MotoStore | Loja de Motos Elétricas - Modelos, Preços e Ofertas',
    navLinks: [
      { label: 'Início', path: '/' },
      { label: 'Modelos', path: '/produtos' },
      { label: 'Ofertas', path: '/#ofertas' },
    ],
    ctaLabel: 'Ver Modelos',
    productPlural: 'motos',
    catalogTitle: 'Catálogo de Motos Elétricas',
    catalogSubtitle:
      'Explore todos os nossos modelos. Filtre por categoria, preço e encontre a moto elétrica perfeita para você.',
    defaultPriceMax: 50000,
    defaultCategoryIcon: 'ri-grid-line',
    categoryIcons: {
      Urbana: 'ri-building-line',
      Esportiva: 'ri-flashlight-line',
      'Off-Road': 'ri-landscape-line',
      Scooter: 'ri-bike-line',
      Touring: 'ri-road-map-line',
    },
  },
  {
    key: 'bike',
    shortLabel: 'Bikes',
    name: 'E-BikeStore',
    tagline:
      'Bicicletas elétricas e acessórios para pedalar pela cidade com leveza, economia e estilo. Mobilidade inteligente em duas rodas.',
    logoIcon: 'ri-bike-line',
    titleTag: 'E-BikeStore | Bicicletas Elétricas - E-Bikes Urbanas, Dobráveis e Ofertas',
    navLinks: [
      { label: 'Início', path: '/' },
      { label: 'Bikes', path: '/produtos' },
      { label: 'Ofertas', path: '/#ofertas' },
    ],
    ctaLabel: 'Ver Bikes',
    productPlural: 'bicicletas',
    catalogTitle: 'Catálogo de Bicicletas Elétricas',
    catalogSubtitle:
      'Explore nossa linha de e-bikes. Filtre por categoria e preço e encontre a bike elétrica ideal para o seu dia a dia.',
    defaultPriceMax: 18000,
    defaultCategoryIcon: 'ri-bike-line',
    categoryIcons: {
      Urbana: 'ri-building-line',
      Dobrável: 'ri-collage-line',
      Mountain: 'ri-landscape-line',
      Speed: 'ri-flashlight-line',
      'Fat Bike': 'ri-roadster-line',
      'Fat-Bikes': 'ri-roadster-line',
      Cargo: 'ri-truck-line',
      'E-Bike': 'ri-battery-charge-line',
      'Bike Motor': 'ri-settings-5-line',
      Acessórios: 'ri-tools-line',
    },
  },
  {
    key: 'calcados',
    shortLabel: 'Calçados',
    name: 'CalçadosStore',
    tagline:
      'Tênis, botas, sapatênis, chinelos e sociais. Moda e conforto para cada passo, do dia a dia à pista.',
    logoIcon: 'ri-footprint-line',
    titleTag: 'CalçadosStore | Loja de Calçados - Tênis, Botas, Sapatênis e Ofertas',
    navLinks: [
      { label: 'Início', path: '/' },
      { label: 'Calçados', path: '/produtos' },
      { label: 'Ofertas', path: '/#ofertas' },
    ],
    ctaLabel: 'Ver Calçados',
    productPlural: 'calçados',
    catalogTitle: 'Catálogo de Calçados',
    catalogSubtitle:
      'Explore toda a nossa coleção. Filtre por categoria e preço e encontre o calçado perfeito para você.',
    defaultPriceMax: 1500,
    defaultCategoryIcon: 'ri-footprint-line',
    categoryIcons: {
      Tênis: 'ri-run-line',
      Botas: 'ri-walk-line',
      Sapatênis: 'ri-footprint-line',
      Chinelos: 'ri-sun-line',
      Social: 'ri-shirt-line',
    },
  },
  {
    key: 'joias',
    shortLabel: 'Joias',
    name: 'JoiaStore',
    tagline:
      'Joias finas e delicadas que acompanham cada momento do seu estilo. Brilho, elegância e tendência para você brilhar todos os dias.',
    logoIcon: 'ri-vip-crown-2-line',
    titleTag: 'JoiaStore | Joias Finas para Mulheres - Anéis, Colares, Brincos e Ofertas',
    navLinks: [
      { label: 'Início', path: '/' },
      { label: 'Joias', path: '/produtos' },
      { label: 'Ofertas', path: '/#ofertas' },
    ],
    ctaLabel: 'Explorar Joias',
    productPlural: 'joias',
    catalogTitle: 'Coleção de Joias',
    catalogSubtitle:
      'Anéis, colares, brincos e conjuntos para celebrar seus melhores momentos. Encontre a peça perfeita para o seu brilho.',
    defaultPriceMax: 3500,
    defaultCategoryIcon: 'ri-vip-crown-line',
    categoryIcons: {
      Anéis: 'ri-vip-crown-2-line',
      Colares: 'ri-links-line',
      Brincos: 'ri-sparkling-2-line',
      Pulseiras: 'ri-honour-line',
      Conjuntos: 'ri-shopping-bag-3-line',
      Pingentes: 'ri-heart-2-line',
    },
  },
  {
    key: 'eroticos',
    shortLabel: 'Íntimos',
    name: 'DesejoStore',
    tagline:
      'Bem-estar, intimidade e autoconhecimento. Produtos selecionados com discrição, qualidade e entrega confidencial.',
    logoIcon: 'ri-heart-pulse-line',
    titleTag: 'DesejoStore | Loja de Produtos Íntimos - Bem-Estar, Brinquedos e Ofertas',
    navLinks: [
      { label: 'Início', path: '/' },
      { label: 'Produtos', path: '/produtos' },
      { label: 'Ofertas', path: '/#ofertas' },
    ],
    ctaLabel: 'Ver Produtos',
    productPlural: 'produtos íntimos',
    catalogTitle: 'Catálogo de Produtos Íntimos',
    catalogSubtitle:
      'Explore nossa seleção discreta e de qualidade. Filtre por categoria e encontre o que é perfeito para o seu bem-estar.',
    defaultPriceMax: 600,
    defaultCategoryIcon: 'ri-heart-line',
    categoryIcons: {
      Vibradores: 'ri-flashlight-line',
      Brinquedos: 'ri-gift-line',
      'Roupas Íntimas': 'ri-shirt-line',
      Lingerie: 'ri-shirt-line',
      Massageadores: 'ri-mental-health-line',
      'Óleos & Géis': 'ri-drop-line',
      Kits: 'ri-apps-2-line',
      'Jogos & Kit': 'ri-apps-2-line',
      'Bem-estar': 'ri-heart-pulse-line',
      Acessórios: 'ri-heart-line',
    },
  },
  {
    key: 'imoveis',
    shortLabel: 'Imóveis',
    name: 'Imóveis',
    tagline:
      'Casas, apartamentos, prédios e terrenos selecionados. Assessoria completa para comprar, vender e investir com segurança em Curitiba e região.',
    logoIcon: 'ri-home-5-line',
    titleTag: 'Imóveis | Casas, Apartamentos, Prédios e Terrenos à Venda',
    navLinks: [
      { label: 'Início', path: '/' },
      { label: 'Imóveis', path: '/produtos' },
      { label: 'Destaques', path: '/#ofertas' },
    ],
    ctaLabel: 'Ver Imóveis',
    productPlural: 'imóveis',
    productSingular: 'imóvel',
    catalogTitle: 'Imóveis Disponíveis',
    catalogSubtitle:
      'Casas, apartamentos, prédios, terrenos e áreas comerciais. Filtre por categoria e faixa de preço para encontrar o imóvel ideal.',
    defaultPriceMax: 40000000,
    priceStep: 10000,
    defaultCategoryIcon: 'ri-home-5-line',
    categoryIcons: {
      Casas: 'ri-home-5-line',
      Apartamentos: 'ri-building-line',
      Prédios: 'ri-building-4-line',
      Terrenos: 'ri-landscape-line',
      Comercial: 'ri-store-3-line',
      Industrial: 'ri-community-line',
      Sobrados: 'ri-home-4-line',
      'Lojas e Salas': 'ri-store-2-line',
      'Chácaras e Sítios': 'ri-plant-line',
    },
  },
  {
    key: 'empilhadeiras',
    shortLabel: 'Empilhadeiras',
    name: 'Empilhadeiras',
    tagline:
      'Empilhadeiras elétricas, a diesel e GLP para operação de movimentação de cargas. Equipamentos revisados, à pronta entrega e com suporte técnico.',
    logoIcon: 'ri-truck-line',
    titleTag: 'Empilhadeiras | Elétricas, Diesel, GLP e Usadas para Cargas',
    navLinks: [
      { label: 'Início', path: '/' },
      { label: 'Empilhadeiras', path: '/produtos' },
      { label: 'Destaques', path: '/#ofertas' },
    ],
    ctaLabel: 'Ver Empilhadeiras',
    productPlural: 'empilhadeiras',
    productSingular: 'empilhadeira',
    catalogTitle: 'Empilhadeiras e Equipamentos de Carga',
    catalogSubtitle:
      'Selecione o modelo e a capacidade de carga ideal para a sua operação. Equipamentos novos e usados com procedência.',
    defaultPriceMax: 300000,
    priceStep: 500,
    defaultCategoryIcon: 'ri-truck-line',
    categoryIcons: {
      Elétricas: 'ri-flashlight-line',
      Diesel: 'ri-oil-line',
      GLP: 'ri-fire-line',
      Usadas: 'ri-recycle-line',
      'Peças e Acessórios': 'ri-tools-line',
    },
  },
];

export const DEFAULT_BRAND: BrandKey = 'moto';

export function getBrandConfig(key: BrandKey): BrandConfig {
  return BRANDS.find((b) => b.key === key) || BRANDS[0];
}

/** True quando a loja é voltada a veículos motorizados (usa filtros de autonomia no catálogo) */
export function isMotoBrand(key: BrandKey): boolean {
  return key === 'moto';
}