import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCategories } from '@/hooks/useProducts';

const CATEGORY_ICONS: Record<string, string> = {
  Urbana: 'ri-building-line',
  Esportiva: 'ri-flashlight-line',
  'Off-Road': 'ri-landscape-line',
  Scooter: 'ri-bike-line',
  Touring: 'ri-road-map-line',
  'Bike Motor': 'ri-motorbike-line',
};

const DEFAULT_CATEGORY_ICON = 'ri-grid-line';

export default function SearchFilters() {
  const { categories: dbCategories } = useCategories();
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState<number | 'todas'>('todas');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 50000]);
  const [minAutonomy, setMinAutonomy] = useState(0);

  const handleApplyFilters = () => {
    const params = new URLSearchParams();
    if (activeCategory !== 'todas') {
      const cat = dbCategories.find((c) => c.id === activeCategory);
      if (cat) params.set('category', cat.name);
    }
    if (priceRange[1] < 50000) params.set('price', String(priceRange[1]));
    if (minAutonomy > 0) params.set('autonomy', String(minAutonomy));
    const qs = params.toString();
    navigate(qs ? `/produtos?${qs}` : '/produtos');
  };

  return (
    <section className="py-10 md:py-14 px-4 md:px-6 bg-background-100">
      <div className="mb-8 text-center">
        <span className="inline-block px-3 py-1 bg-secondary-100 text-secondary-700 text-xs font-semibold rounded-full mb-3 whitespace-nowrap">
          Filtros Inteligentes
        </span>
        <h2 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-2">
          Encontre a Moto Ideal
        </h2>
        <p className="text-sm text-foreground-500 max-w-lg mx-auto">
          Filtre por categoria, faixa de preço e autonomia para encontrar o modelo perfeito para você
        </p>
      </div>

      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <label className="block text-xs font-semibold text-foreground-600 mb-3">Categoria</label>
          <div className="flex items-center gap-2 flex-wrap">
            {[
              { id: 'todas' as const, name: 'Todas', icon: 'ri-motorbike-line' },
              ...dbCategories.map((cat) => ({
                id: cat.id as number,
                name: cat.name,
                icon: CATEGORY_ICONS[cat.name] || DEFAULT_CATEGORY_ICON,
              })),
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  activeCategory === cat.id
                    ? 'bg-primary-500 text-background-50'
                    : 'bg-background-50 text-foreground-600 hover:bg-background-200 border border-background-200/70'
                }`}
              >
                <span className="w-4 h-4 flex items-center justify-center">
                  <i className={`${cat.icon} text-xs`}></i>
                </span>
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-semibold text-foreground-600 mb-3">
              Faixa de Preço: R$ {priceRange[0].toLocaleString('pt-BR')} - R$ {priceRange[1].toLocaleString('pt-BR')}
            </label>
            <input
              type="range"
              min={0}
              max={50000}
              step={1000}
              value={priceRange[1]}
              onChange={(e) => setPriceRange([priceRange[0], Number(e.target.value)])}
              className="w-full h-2 bg-background-200 rounded-full appearance-none cursor-pointer accent-primary-500"
            />
            <div className="flex justify-between text-[11px] text-foreground-400 mt-1">
              <span>R$ 0</span>
              <span>R$ 50.000</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground-600 mb-3">
              Autonomia Mínima: {minAutonomy}km
            </label>
            <input
              type="range"
              min={0}
              max={300}
              step={10}
              value={minAutonomy}
              onChange={(e) => setMinAutonomy(Number(e.target.value))}
              className="w-full h-2 bg-background-200 rounded-full appearance-none cursor-pointer accent-primary-500"
            />
            <div className="flex justify-between text-[11px] text-foreground-400 mt-1">
              <span>0 km</span>
              <span>300 km</span>
            </div>
          </div>
        </div>

        <div className="flex justify-center pt-2">
          <button
            onClick={handleApplyFilters}
            className="px-8 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
          >
            Aplicar Filtros
          </button>
        </div>
      </div>
    </section>
  );
}