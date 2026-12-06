import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSuppliers } from '@/hooks/useSuppliers';

export default function SupplierSearch() {
  const { suppliers, loading } = useSuppliers();
  const [searchTerm, setSearchTerm] = useState('');
  const [countryFilter, setCountryFilter] = useState<'todos' | 'Brasil' | 'China'>('todos');

  const filteredSuppliers = suppliers.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.platform.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCountry = countryFilter === 'todos' || s.country === countryFilter;
    return matchesSearch && matchesCountry;
  });

  return (
    <section id="fornecedores" className="py-12 md:py-16 px-4 md:px-6">
      <div className="mb-8 md:mb-10">
        <div className="flex items-center gap-2 mb-2">
          <span className="w-1 h-5 bg-accent-500 rounded-full" />
          <span className="text-xs font-semibold text-accent-600 uppercase tracking-wider">Fornecedores</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900">
              Buscar Fornecedores
            </h2>
            <p className="text-sm text-foreground-500 mt-1">
              Encontre os melhores fornecedores nacionais e internacionais
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-6">
        <div className="relative flex-1 w-full max-w-md">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
            <i className="ri-search-line text-foreground-400 text-sm"></i>
          </span>
          <input
            type="text"
            placeholder="Buscar fornecedor ou canal..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-background-50 border border-background-200/70 rounded-lg text-sm text-foreground-900 placeholder-foreground-400 focus:outline-none focus:border-primary-300/60 focus:ring-1 focus:ring-primary-300/30 transition-colors"
          />
        </div>
        <div className="flex items-center gap-1.5 bg-background-100 rounded-lg p-1">
          {[
            { id: 'todos' as const, label: 'Todos' },
            { id: 'Brasil' as const, label: 'Brasil' },
            { id: 'China' as const, label: 'China' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setCountryFilter(f.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                countryFilter === f.id
                  ? 'bg-background-50 text-foreground-900'
                  : 'text-foreground-500 hover:text-foreground-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="text-center py-10">
          <span className="w-8 h-8 mx-auto mb-3 flex items-center justify-center">
            <i className="ri-loader-4-line text-xl text-foreground-400 animate-spin"></i>
          </span>
          <p className="text-xs text-foreground-400">Carregando fornecedores...</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSuppliers.map((supplier) => (
              <div
                key={supplier.id}
                className="flex items-center gap-4 p-4 bg-background-50 border border-background-200/70 rounded-xl hover:border-accent-200/60 transition-colors"
              >
                <img
                  src={supplier.logo}
                  alt={supplier.name}
                  className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <h4 className="font-heading font-semibold text-sm text-foreground-900 truncate">{supplier.name}</h4>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[11px] text-foreground-500 whitespace-nowrap">
                      {supplier.country === 'Brasil' ? '🇧🇷' : '🇨🇳'} {supplier.country}
                    </span>
                    <span className="text-[11px] text-foreground-400">·</span>
                    <span className="text-[11px] text-foreground-500 whitespace-nowrap">{supplier.platform}</span>
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="w-3 h-3 flex items-center justify-center">
                      <i className="ri-star-fill text-accent-500 text-[10px]"></i>
                    </span>
                    <span className="text-[11px] text-foreground-600">{supplier.rating}</span>
                  </div>
                </div>
                <Link
                  to="/admin/suppliers"
                  className="w-8 h-8 flex items-center justify-center rounded-lg border border-background-200/70 text-foreground-400 hover:text-primary-500 hover:border-primary-200/60 transition-colors cursor-pointer flex-shrink-0"
                >
                  <i className="ri-external-link-line text-sm"></i>
                </Link>
              </div>
            ))}
          </div>

          {filteredSuppliers.length === 0 && (
            <div className="text-center py-10">
              <span className="w-12 h-12 mx-auto mb-3 flex items-center justify-center">
                <i className="ri-search-line text-2xl text-foreground-300"></i>
              </span>
              <p className="text-sm text-foreground-500">Nenhum fornecedor encontrado</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}