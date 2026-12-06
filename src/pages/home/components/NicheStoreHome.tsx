import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useProducts, useCategories } from '@/hooks/useProducts';
import { useBrand } from '@/hooks/useBrand';
import ProductCard from '@/pages/products/components/ProductCard';

export interface NicheBenefit {
  icon: string;
  title: string;
  text: string;
}

export interface NicheOffer {
  title: string;
  subtitle: string;
  category: string;
  image: string;
}

export interface NicheStoreHomeProps {
  badge: string;
  title: string;
  subtitle: string;
  heroImage: string;
  heroAlt: string;
  ctaLabel: string;
  categoriesBadge: string;
  categoriesTitle: string;
  categoriesSubtitle: string;
  featuredTitle: string;
  benefits: NicheBenefit[];
  offers: NicheOffer[];
  ctaTitle: string;
  ctaText: string;
  ctaButton: string;
}

/**
 * Vitrine genérica para lojas que não seguem o layout de veículos.
 * Monta hero + categorias + destaques + diferenciais + ofertas + CTA usando
 * apenas a configuração da marca ativa e o catálogo do Backend.
 */
export default function NicheStoreHome({
  badge,
  title,
  subtitle,
  heroImage,
  heroAlt,
  ctaLabel,
  categoriesBadge,
  categoriesTitle,
  categoriesSubtitle,
  featuredTitle,
  benefits,
  offers,
  ctaTitle,
  ctaText,
  ctaButton,
}: NicheStoreHomeProps) {
  const { products, loading } = useProducts();
  const { categories } = useCategories();
  const { config } = useBrand();
  const navigate = useNavigate();

  const featured = useMemo(() => products.slice(0, 6), [products]);

  return (
    <>
      {/* Hero */}
      <section className="relative h-[420px] md:h-[600px] w-full overflow-hidden">
        <img
          src={heroImage}
          alt={heroAlt}
          title={`${config.name} - ${heroAlt}`}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-foreground-950/55 via-foreground-950/35 to-foreground-950/70" />
        <div className="absolute inset-0 flex items-center">
          <div className="w-full px-4 md:px-6">
            <div className="max-w-2xl">
              <span className="inline-block px-3 py-1 bg-accent-500 text-background-50 text-xs font-semibold rounded-full mb-4 whitespace-nowrap">
                {badge}
              </span>
              <h1 className="text-2xl md:text-5xl font-heading font-bold text-background-50 mb-3 leading-tight">
                {title}
              </h1>
              <p className="text-sm md:text-base text-background-200 mb-6 max-w-lg leading-relaxed">
                {subtitle}
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={() => navigate('/produtos')}
                  className="px-6 py-3 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {ctaLabel}
                </button>
                <a
                  href="/produtos"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/produtos');
                  }}
                  className="px-5 py-3 border border-background-50/40 text-background-50 text-sm font-semibold rounded-lg hover:bg-background-50/10 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Ver catálogo completo
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categorias */}
      {categories.length > 0 && (
        <section className="py-12 md:py-16 px-4 md:px-6 bg-background-100">
          <div className="mb-8 text-center">
            <span className="inline-block px-3 py-1 bg-secondary-100 text-secondary-700 text-xs font-semibold rounded-full mb-3 whitespace-nowrap">
              {categoriesBadge}
            </span>
            <h2 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-2">
              {categoriesTitle}
            </h2>
            <p className="text-sm text-foreground-500 max-w-lg mx-auto">{categoriesSubtitle}</p>
          </div>
          <div className="max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => navigate(`/produtos?category=${encodeURIComponent(cat.name)}`)}
                className="group bg-background-50 border border-background-200/70 rounded-xl p-5 text-center hover:border-primary-300/60 transition-all cursor-pointer"
              >
                <span className="w-12 h-12 md:w-14 md:h-14 mx-auto flex items-center justify-center rounded-full bg-primary-100 text-primary-600 group-hover:bg-primary-500 group-hover:text-background-50 transition-colors mb-3">
                  <i className={`${config.categoryIcons[cat.name] || config.defaultCategoryIcon} text-xl`}></i>
                </span>
                <p className="text-sm font-semibold text-foreground-800 leading-snug">{cat.name}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Destaques */}
      <section className="py-12 md:py-16 px-4 md:px-6">
        <div className="mb-8 md:mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <span className="text-xs font-semibold text-primary-600 uppercase tracking-wider">Seleção</span>
            <h2 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mt-1">
              {featuredTitle}
            </h2>
          </div>
          <Link
            to="/produtos"
            className="text-sm font-medium text-primary-600 hover:text-primary-700 flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            Ver todos os {config.productPlural}
            <i className="ri-arrow-right-line"></i>
          </Link>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <span className="w-8 h-8 flex items-center justify-center mx-auto animate-spin">
              <i className="ri-loader-4-line text-2xl text-foreground-300"></i>
            </span>
          </div>
        ) : featured.length === 0 ? (
          <div className="text-center py-12 bg-background-100 rounded-xl border border-background-200/70">
            <span className="w-12 h-12 flex items-center justify-center mx-auto mb-3">
              <i className="ri-inbox-line text-3xl text-foreground-300"></i>
            </span>
            <p className="text-sm text-foreground-600 mb-1">Nenhum {config.productSingular || 'item'} cadastrado nesta loja ainda.</p>
            <p className="text-xs text-foreground-400">Cadastre produtos no Painel para eles aparecerem aqui.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {featured.map((product) => (
              <ProductCard key={product.id} motorcycle={product} />
            ))}
          </div>
        )}
      </section>

      {/* Diferenciais */}
      <section className="py-12 md:py-14 px-4 md:px-6 bg-background-100">
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {benefits.map((item) => (
            <div key={item.title} className="bg-background-50 border border-background-200/70 rounded-xl p-5 flex gap-3">
              <span className="w-10 h-10 rounded-lg bg-secondary-100 text-secondary-700 flex items-center justify-center flex-shrink-0">
                <i className={`${item.icon} text-lg`}></i>
              </span>
              <div className="min-w-0">
                <h3 className="font-heading font-semibold text-foreground-900 text-sm mb-1">{item.title}</h3>
                <p className="text-xs text-foreground-500 leading-relaxed">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Ofertas / categorias em destaque */}
      <section id="ofertas" className="py-12 md:py-16 px-4 md:px-6">
        <div className="mb-8 md:mb-10">
          <span className="text-xs font-semibold text-accent-600 uppercase tracking-wider">Destaques</span>
          <h2 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mt-1">
            Categorias em Evidência
          </h2>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {offers.map((offer) => (
            <Link
              key={offer.title}
              to={`/produtos?category=${encodeURIComponent(offer.category)}`}
              className="relative rounded-2xl overflow-hidden group cursor-pointer block"
            >
              <img
                src={offer.image}
                alt={offer.title}
                title={`${offer.title} - ${config.name}`}
                className="w-full h-64 md:h-72 object-cover object-center group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-foreground-950/85 via-foreground-950/45 to-foreground-950/10" />
              <div className="absolute inset-0 p-6 md:p-8 flex flex-col justify-end">
                <h3 className="font-heading font-bold text-xl md:text-2xl text-background-50 mb-2">{offer.title}</h3>
                <p className="text-sm text-background-200 mb-4 max-w-md leading-relaxed">{offer.subtitle}</p>
                <span className="px-5 py-2.5 bg-background-50 text-foreground-900 text-sm font-semibold rounded-lg w-fit inline-flex items-center gap-1.5 whitespace-nowrap">
                  Ver categoria
                  <span className="w-4 h-4 flex items-center justify-center">
                    <i className="ri-arrow-right-line text-sm"></i>
                  </span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="py-12 md:py-16 px-4 md:px-6 bg-foreground-950">
        <div className="max-w-2xl mx-auto text-center">
          <span className="inline-block px-3 py-1 bg-primary-500 text-background-50 text-xs font-semibold rounded-full mb-3 whitespace-nowrap">
            Atendimento Especializado
          </span>
          <h2 className="font-heading font-bold text-2xl md:text-3xl text-background-50 mb-3">{ctaTitle}</h2>
          <p className="text-sm text-background-300 mb-6 leading-relaxed">{ctaText}</p>
          <button
            onClick={() => navigate('/produtos')}
            className="px-6 py-3 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
          >
            {ctaButton}
          </button>
        </div>
      </section>
    </>
  );
}