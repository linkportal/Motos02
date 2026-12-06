import { Link } from 'react-router-dom';

const offers = [
  {
    id: 'offer-1',
    title: 'Semana da Mobilidade Elétrica',
    description: 'Até 15% de desconto em todos os modelos urbanos + carregador portátil grátis',
    discount: '15% OFF',
    validUntil: '2026-08-15',
    category: 'Urbana',
    image: 'https://readdy.ai/api/search-image?query=Dynamic%20promotional%20banner%20for%20electric%20motorcycles%2C%20green%20gradient%20background%20with%20abstract%20energy%20waves%2C%20modern%20clean%20design%2C%20minimalist%20geometric%20patterns%2C%20professional%20marketing%20visual%2C%20no%20text&width=1200&height=500&seq=offer-mobility&orientation=landscape',
    bgColor: 'from-primary-600 to-primary-800',
  },
  {
    id: 'offer-2',
    title: 'Combo Aventura Off-Road',
    description: 'Leve uma Trail Blazer X + kit de proteção completo com 20% de desconto',
    discount: '20% OFF',
    validUntil: '2026-08-10',
    category: 'Off-Road',
    image: 'https://readdy.ai/api/search-image?query=Adventure%20themed%20promotional%20banner%2C%20warm%20amber%20and%20dark%20olive%20gradient%20background%2C%20abstract%20mountain%20and%20trail%20shapes%2C%20modern%20bold%20design%2C%20professional%20marketing%20visual%2C%20no%20text&width=1200&height=500&seq=offer-offroad&orientation=landscape',
    bgColor: 'from-accent-600 to-accent-800',
  },
];

export default function SpecialOffers() {
  return (
    <section id="ofertas" className="py-12 md:py-16 px-4 md:px-6 bg-background-100">
      <div className="mb-8 md:mb-10">
        <div className="flex items-center gap-2 mb-2">
          <span className="w-1 h-5 bg-accent-500 rounded-full" />
          <span className="text-xs font-semibold text-accent-600 uppercase tracking-wider">Ofertas Especiais</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900">
              Promoções Imperdíveis
            </h2>
            <p className="text-sm text-foreground-500 mt-1">
              Ofertas por tempo limitado com descontos exclusivos
            </p>
          </div>
          <a
            href="/produtos"
            className="text-sm font-medium text-accent-600 hover:text-accent-700 flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            Ver todas as ofertas
            <i className="ri-arrow-right-line"></i>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {offers.map((offer) => (
          <Link
            key={offer.id}
            to={`/produtos?category=${encodeURIComponent(offer.category)}`}
            className="relative rounded-2xl overflow-hidden group cursor-pointer block"
          >
            <img
              src={offer.image}
              alt={offer.title}
              className="w-full h-64 md:h-72 object-cover object-center group-hover:scale-105 transition-transform duration-500"
            />
            <div className={`absolute inset-0 bg-gradient-to-r ${offer.bgColor} opacity-90`} />
            <div className="absolute inset-0 p-6 md:p-8 flex flex-col justify-end">
              <span className="inline-block px-3 py-1 bg-background-50/20 backdrop-blur-sm text-background-50 text-xs font-bold rounded-full mb-3 w-fit whitespace-nowrap">
                {offer.discount}
              </span>
              <h3 className="font-heading font-bold text-xl md:text-2xl text-background-50 mb-2">
                {offer.title}
              </h3>
              <p className="text-sm text-background-200 mb-4 max-w-md leading-relaxed">
                {offer.description}
              </p>
              <div className="flex items-center gap-3">
                <span className="px-5 py-2.5 bg-background-50 text-foreground-900 text-sm font-semibold rounded-lg hover:bg-background-100 transition-colors whitespace-nowrap inline-flex items-center gap-1.5">
                  Aproveitar
                  <span className="w-4 h-4 flex items-center justify-center">
                    <i className="ri-arrow-right-line text-sm"></i>
                  </span>
                </span>
                <span className="text-xs text-background-300 whitespace-nowrap">
                  Válido até {new Date(offer.validUntil).toLocaleDateString('pt-BR')}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}