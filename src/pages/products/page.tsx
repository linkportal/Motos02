import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import Navbar from '@/components/feature/Navbar';
import Footer from '@/components/feature/Footer';
import ProductCard from './components/ProductCard';
import { useProducts, useCategories } from '@/hooks/useProducts';
import { useBrand } from '@/hooks/useBrand';

const ITEMS_PER_PAGE = 8;

export default function Products() {
  const { products, loading, error, refetch } = useProducts();
  const { categories: dbCategories } = useCategories();
  const { config, isMoto } = useBrand();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<number | 'todas'>('todas');
  const [sortBy, setSortBy] = useState('destaque');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, config.defaultPriceMax]);
  const [minAutonomy, setMinAutonomy] = useState(0);
  // Rascunhos da sidebar: só são aplicados ao clicar no botão "Filtro"
  const [draftPriceMax, setDraftPriceMax] = useState(config.defaultPriceMax);
  const [draftMinAutonomy, setDraftMinAutonomy] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Mantém os sliders da sidebar sincronizados com os filtros realmente aplicados
  useEffect(() => {
    setDraftPriceMax(priceRange[1]);
    setDraftMinAutonomy(minAutonomy);
  }, [priceRange, minAutonomy]);

  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get('category');

  // Reseta filtros quando muda de loja (config.defaultPriceMax muda)
  useEffect(() => {
    setActiveCategory('todas');
    setPriceRange([0, config.defaultPriceMax]);
    setMinAutonomy(0);
    setSearch('');
    setCurrentPage(1);
    setSortBy('destaque');
  }, [isMoto, config.defaultPriceMax]);

  // Pré-seleciona a categoria quando o catálogo é aberto com ?category=... (ex: botão "Aproveitar" das ofertas)
  useEffect(() => {
    if (!categoryParam) {
      // Se não há categoria na URL, garante que não fique preso em categoria anterior
      if (activeCategory !== 'todas') setActiveCategory('todas');
      return;
    }
    const found = dbCategories.find(
      (c) => c.name.toLowerCase() === categoryParam.toLowerCase()
    );
    if (found) {
      setActiveCategory(found.id);
      setCurrentPage(1);
    } else if (dbCategories.length > 0 && activeCategory !== 'todas') {
      // Categoria da URL não existe nas categorias atuais (trocou de loja?) → limpa
      setActiveCategory('todas');
      setCurrentPage(1);
    }
  }, [categoryParam, dbCategories]);

  // Aplica faixa de preço e autonomia mínima vindos da URL (ex: botão "Aplicar Filtros" da home)
  useEffect(() => {
    const priceParam = searchParams.get('price');
    if (priceParam) {
      const val = Number(priceParam);
      if (!Number.isNaN(val) && val > 0) {
        setPriceRange([0, Math.min(val, config.defaultPriceMax)]);
        setCurrentPage(1);
      }
    } else {
      // Se não há parâmetro de preço na URL, reseta para o máximo da loja atual
      setPriceRange([0, config.defaultPriceMax]);
    }
    const autonomyParam = searchParams.get('autonomy');
    if (autonomyParam) {
      const val = Number(autonomyParam);
      if (!Number.isNaN(val) && val > 0) {
        setMinAutonomy(val);
        setCurrentPage(1);
      }
    } else {
      setMinAutonomy(0);
    }
  }, [searchParams, config.defaultPriceMax]);

  const applySidebarFilters = () => {
    setPriceRange([priceRange[0], draftPriceMax]);
    setMinAutonomy(draftMinAutonomy);
    setCurrentPage(1);
  };

  const sidebarCategories = [
    { id: 'todas' as const, name: 'Todas', icon: config.logoIcon },
    ...dbCategories.map((cat) => ({
      id: cat.id as number,
      name: cat.name,
      icon: config.categoryIcons[cat.name] || config.defaultCategoryIcon,
    })),
  ];

  const activeCategoryName =
    activeCategory === 'todas'
      ? ''
      : sidebarCategories.find((c) => c.id === activeCategory)?.name || '';

  const hasActiveFilters =
    activeCategory !== 'todas' || priceRange[1] < config.defaultPriceMax || minAutonomy > 0 || search.trim() !== '';

  const clearAllFilters = () => {
    setActiveCategory('todas');
    setPriceRange([0, config.defaultPriceMax]);
    setMinAutonomy(0);
    setSearch('');
    setCurrentPage(1);
  };

  const filtered = useMemo(() => {
    let result = [...products];

    if (activeCategory !== 'todas') {
      result = result.filter((m) => m.categoryId === activeCategory);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.brand.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q)
      );
    }

    result = result.filter((m) => m.price >= priceRange[0] && m.price <= priceRange[1]);
    result = result.filter((m) => m.autonomy >= minAutonomy);

    switch (sortBy) {
      case 'menor-preco':
        result.sort((a, b) => a.price - b.price);
        break;
      case 'maior-preco':
        result.sort((a, b) => b.price - a.price);
        break;
      case 'avaliacao':
        result.sort((a, b) => b.rating - a.rating);
        break;
      case 'autonomia':
        if (isMoto) result.sort((a, b) => b.autonomy - a.autonomy);
        break;
      default:
        break;
    }

    return result;
  }, [products, search, activeCategory, sortBy, priceRange, minAutonomy, isMoto]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const safePage = Math.min(currentPage, Math.max(totalPages, 1));
  const paginated = filtered.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-background-50">
      <Navbar />

      <main className="pt-16 md:pt-18">
        <section className="bg-background-100 border-b border-background-200/70">
          <div className="max-w-7xl mx-auto px-4 md:px-6 py-10 md:py-14">
            <h1 className="font-heading font-bold text-2xl md:text-4xl text-foreground-900 mb-2">
              {config.catalogTitle}
            </h1>
            <p className="text-sm text-foreground-500 max-w-lg">
              {config.catalogSubtitle}
            </p>
          </div>
        </section>

        <div className="max-w-7xl mx-auto px-4 md:px-6 py-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-6">
            <div className="relative flex-1 w-full max-w-md">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
                <i className="ri-search-line text-foreground-400 text-sm"></i>
              </span>
              <input
                type="text"
                placeholder={`Buscar ${config.productPlural}, marcas...`}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 placeholder:text-foreground-400"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-4 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-700 cursor-pointer"
            >
              <option value="destaque">Em Destaque</option>
              <option value="menor-preco">Menor Preço</option>
              <option value="maior-preco">Maior Preço</option>
              <option value="avaliacao">Melhor Avaliados</option>
              {isMoto && <option value="autonomia">Maior Autonomia</option>}
            </select>
            <button
              onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
              className="sm:hidden px-4 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg text-foreground-700 whitespace-nowrap cursor-pointer flex items-center gap-1.5"
            >
              <span className="w-4 h-4 flex items-center justify-center">
                <i className="ri-equalizer-line text-sm"></i>
              </span>
              Filtros
            </button>
          </div>

          {hasActiveFilters && (
            <div className="flex items-center gap-2 flex-wrap mb-6">
              <span className="text-xs font-medium text-foreground-500 whitespace-nowrap">Filtros ativos:</span>
              {activeCategory !== 'todas' && activeCategoryName && (
                <button
                  onClick={() => { setActiveCategory('todas'); setCurrentPage(1); }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-100 text-primary-700 text-xs font-medium rounded-full hover:bg-primary-200 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {activeCategoryName}
                  <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-close-line text-xs"></i></span>
                </button>
              )}
              {priceRange[1] < config.defaultPriceMax && (
                <button
                  onClick={() => { setPriceRange([0, config.defaultPriceMax]); setCurrentPage(1); }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-100 text-primary-700 text-xs font-medium rounded-full hover:bg-primary-200 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Até R$ {priceRange[1].toLocaleString('pt-BR')}
                  <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-close-line text-xs"></i></span>
                </button>
              )}
              {minAutonomy > 0 && (
                <button
                  onClick={() => { setMinAutonomy(0); setCurrentPage(1); }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-100 text-primary-700 text-xs font-medium rounded-full hover:bg-primary-200 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Autonomia mín. {minAutonomy} km
                  <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-close-line text-xs"></i></span>
                </button>
              )}
              {search.trim() && (
                <button
                  onClick={() => { setSearch(''); setCurrentPage(1); }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-100 text-primary-700 text-xs font-medium rounded-full hover:bg-primary-200 transition-colors whitespace-nowrap cursor-pointer"
                >
                  "{search}"
                  <span className="w-3.5 h-3.5 flex items-center justify-center"><i className="ri-close-line text-xs"></i></span>
                </button>
              )}
              <button
                onClick={clearAllFilters}
                className="text-xs font-medium text-foreground-500 hover:text-foreground-700 underline underline-offset-2 whitespace-nowrap cursor-pointer"
              >
                Limpar tudo
              </button>
            </div>
          )}

          <div className="flex flex-col lg:flex-row gap-8">
            <aside
              className={`lg:w-64 flex-shrink-0 ${
                mobileFiltersOpen ? 'block' : 'hidden'
              } lg:block`}
            >
              <div className="bg-background-50 border border-background-200/70 rounded-lg p-5 sticky top-24">
                <h3 className="font-heading font-semibold text-foreground-900 text-sm mb-4">Categorias</h3>
                <div className="flex flex-wrap lg:flex-col gap-2 mb-6">
                  {sidebarCategories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => { setActiveCategory(cat.id); setCurrentPage(1); }}
                      className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                        activeCategory === cat.id
                          ? 'bg-primary-500 text-background-50'
                          : 'bg-background-100 text-foreground-600 hover:bg-background-200'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 flex items-center justify-center">
                        <i className={`${cat.icon} text-xs`}></i>
                      </span>
                      {cat.name}
                    </button>
                  ))}
                </div>

                <h3 className="font-heading font-semibold text-foreground-900 text-sm mb-3">Faixa de Preço</h3>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs text-foreground-500">R$ {priceRange[0].toLocaleString('pt-BR')}</span>
                  <span className="text-xs text-foreground-400">até</span>
                  <span className="text-xs text-foreground-500">R$ {draftPriceMax.toLocaleString('pt-BR')}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={config.defaultPriceMax}
                  step={config.priceStep ?? (isMoto ? 1000 : 50)}
                  value={draftPriceMax}
                  onChange={(e) => setDraftPriceMax(Number(e.target.value))}
                  className="w-full accent-primary-500 cursor-pointer"
                />

                {isMoto && (
                  <>
                    <h3 className="font-heading font-semibold text-foreground-900 text-sm mb-3 mt-6">
                      Autonomia Mínima
                    </h3>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs text-foreground-500">{draftMinAutonomy} km</span>
                      <span className="text-xs text-foreground-400">ou mais</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={300}
                      step={10}
                      value={draftMinAutonomy}
                      onChange={(e) => setDraftMinAutonomy(Number(e.target.value))}
                      className="w-full accent-primary-500 cursor-pointer"
                    />
                  </>
                )}

                <button
                  onClick={applySidebarFilters}
                  className="w-full mt-6 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span className="w-4 h-4 flex items-center justify-center">
                    <i className="ri-equalizer-line text-sm"></i>
                  </span>
                  Filtro
                </button>
              </div>
            </aside>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-5">
                <p className="text-xs text-foreground-500">
                  {loading ? 'Carregando...' : `${filtered.length} ${filtered.length === 1 ? `${config.productSingular || config.productPlural.slice(0, -1)} encontrado` : `${config.productPlural} encontrados`}`}
                </p>
              </div>

              {loading ? (
                <div className="text-center py-16">
                  <span className="w-10 h-10 flex items-center justify-center mx-auto animate-spin mb-4">
                    <i className="ri-loader-4-line text-2xl text-foreground-300"></i>
                  </span>
                  <p className="text-sm text-foreground-500">Carregando {config.productPlural}...</p>
                </div>
              ) : error ? (
                <div className="text-center py-16">
                  <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
                    <i className="ri-error-warning-line text-3xl text-foreground-300"></i>
                  </span>
                  <p className="text-sm text-foreground-500 mb-2">Erro ao carregar produtos</p>
                  <p className="text-xs text-foreground-400 mb-4">{error}</p>
                  <button
                    onClick={() => refetch()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span className="w-4 h-4 flex items-center justify-center">
                      <i className="ri-refresh-line text-sm"></i>
                    </span>
                    Tentar novamente
                  </button>
                </div>
              ) : paginated.length === 0 ? (
                <div className="text-center py-16">
                  <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
                    <i className="ri-emotion-sad-line text-3xl text-foreground-300"></i>
                  </span>
                  <p className="text-sm text-foreground-500 mb-2">Nenhum {config.productPlural} encontrado</p>
                  <p className="text-xs text-foreground-400">Tente ajustar os filtros ou buscar por outro termo.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {paginated.map((moto) => (
                    <ProductCard key={moto.id} motorcycle={moto} />
                  ))}
                </div>
              )}

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-1.5 mt-10">
                  <button
                    onClick={() => handlePageChange(safePage - 1)}
                    disabled={safePage <= 1}
                    className="w-9 h-9 flex items-center justify-center rounded-lg text-sm text-foreground-600 hover:bg-background-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <i className="ri-arrow-left-s-line"></i>
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      onClick={() => handlePageChange(p)}
                      className={`w-9 h-9 flex items-center justify-center rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        p === safePage
                          ? 'bg-primary-500 text-background-50'
                          : 'text-foreground-600 hover:bg-background-100'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    onClick={() => handlePageChange(safePage + 1)}
                    disabled={safePage >= totalPages}
                    className="w-9 h-9 flex items-center justify-center rounded-lg text-sm text-foreground-600 hover:bg-background-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <i className="ri-arrow-right-s-line"></i>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}