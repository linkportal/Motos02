import { useState, useEffect, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useCart } from '@/hooks/useCart';
import { useAuth } from '@/hooks/useAuth';
import { useBrand } from '@/hooks/useBrand';
import { useStoreProfile } from '@/hooks/useStoreProfile';
import { BRANDS } from '@/config/brands';

const adminLinks = [
  { label: 'Fornecedores', path: '/admin/suppliers' },
  { label: 'Gestão', path: '/admin/purchase-orders' },
];

function BrandSwitcher({ compact = false }: { compact?: boolean }) {
  const { brand, setBrand } = useBrand();
  return (
    <div className={`inline-flex items-center bg-background-200/70 rounded-full p-1 max-w-full overflow-x-auto ${compact ? 'w-full' : ''}`}>
      {BRANDS.map((b) => {
        const active = brand === b.key;
        return (
          <button
            key={b.key}
            onClick={() => setBrand(b.key)}
            title={b.shortLabel}
            className={`px-2.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 flex-shrink-0 ${
              active
                ? 'bg-primary-500 text-background-50'
                : 'text-foreground-600 hover:text-foreground-900'
            }`}
          >
            <span className="w-3.5 h-3.5 flex items-center justify-center">
              <i className={`${b.logoIcon} text-xs`}></i>
            </span>
            {active && <span className="hidden lg:inline">{b.shortLabel}</span>}
          </button>
        );
      })}
    </div>
  );
}

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const location = useLocation();
  const { totalItems } = useCart();
  const { user, isAdmin, signOut } = useAuth();
  const { config } = useBrand();
  const { profile } = useStoreProfile();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
  }, [location]);

  const navigate = useNavigate();

  const handleAnchorScroll = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileOpen(false);
    setUserMenuOpen(false);
    if (location.pathname === '/') {
      document.getElementById('ofertas')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/');
      window.setTimeout(() => {
        document.getElementById('ofertas')?.scrollIntoView({ behavior: 'smooth' });
      }, 200);
    }
  };

  const handleLogout = async () => {
    await signOut();
    setUserMenuOpen(false);
  };

  const userInitial = user?.user_metadata?.name
    ? user.user_metadata.name.charAt(0).toUpperCase()
    : user?.email?.charAt(0).toUpperCase() || 'U';

  const storeName = profile.name;
  const displayName =
    storeName.split(' ').length > 1 ? (
      <>
        {storeName.split(' ').slice(0, -1).join(' ')}{' '}
        <span className="text-primary-500">{storeName.split(' ').slice(-1)}</span>
      </>
    ) : (
      <span className="text-primary-500">{storeName}</span>
    );

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-background-50/95 backdrop-blur-md border-b border-background-200/70'
          : 'bg-transparent'
      }`}
    >
      <div className="w-full px-4 md:px-6">
        <div className="flex items-center justify-between h-16 md:h-18">
          <Link to="/" className="flex items-center gap-2 group">
            <span className="w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden">
              {profile.logoUrl ? (
                <img
                  src={profile.logoUrl}
                  alt={profile.name}
                  className="w-full h-full object-cover object-top rounded-lg"
                />
              ) : (
                <i className={`${config.logoIcon} text-2xl text-primary-500`}></i>
              )}
            </span>
            <span className="font-heading font-bold text-lg text-foreground-900 whitespace-nowrap">
              {displayName}
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {config.navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={link.path === '/#ofertas' ? handleAnchorScroll : undefined}
                className="px-4 py-2 text-sm font-medium text-foreground-700 hover:text-primary-600 rounded-lg hover:bg-primary-100/60 transition-colors whitespace-nowrap"
              >
                {link.label}
              </Link>
            ))}
            {isAdmin && adminLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className="px-4 py-2 text-sm font-medium text-secondary-600 hover:text-secondary-700 rounded-lg hover:bg-secondary-100/60 transition-colors whitespace-nowrap"
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2">
            <BrandSwitcher />

            <Link
              to="/carrinho"
              className="relative p-2 text-foreground-600 hover:text-foreground-900 transition-colors rounded-lg hover:bg-background-200/70 cursor-pointer"
            >
              <span className="w-5 h-5 flex items-center justify-center">
                <i className="ri-shopping-cart-2-line text-lg"></i>
              </span>
              {totalItems > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-primary-500 text-background-50 text-[10px] font-bold rounded-full flex items-center justify-center">
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              )}
            </Link>

            {isAdmin && (
              <Link
                to="/admin"
                className="px-3 py-2 rounded-lg text-sm font-medium bg-secondary-100 text-secondary-700 hover:bg-secondary-200 transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5"
                title="Ir para o Painel Administrativo"
              >
                <span className="w-4 h-4 flex items-center justify-center">
                  <i className="ri-dashboard-line text-sm"></i>
                </span>
                Painel
              </Link>
            )}

            {user ? (
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="w-8 h-8 rounded-full bg-primary-500 text-background-50 text-sm font-bold flex items-center justify-center cursor-pointer hover:bg-primary-600 transition-colors"
                  title={user.email}
                >
                  {userInitial}
                </button>
                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setUserMenuOpen(false)} />
                    <div className="absolute right-0 top-full mt-1 w-48 bg-background-50 border border-background-200/70 rounded-lg shadow-lg py-1 z-20">
                    <div className="px-3 py-2 border-b border-background-200/70">
                      <p className="text-xs font-medium text-foreground-800 truncate">{user.user_metadata?.name || user.email}</p>
                      <p className="text-[10px] text-foreground-400 truncate">{user.email}</p>
                    </div>
                    <Link
                      to="/meus-pedidos"
                      className="flex items-center gap-2 px-3 py-2 text-sm text-foreground-600 hover:bg-background-100 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span className="w-4 h-4 flex items-center justify-center">
                        <i className="ri-list-check-3 text-sm"></i>
                      </span>
                      Meus Pedidos
                    </Link>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        className="flex items-center gap-2 px-3 py-2 text-sm text-foreground-600 hover:bg-background-100 transition-colors whitespace-nowrap cursor-pointer border-b border-background-200/70"
                      >
                        <span className="w-4 h-4 flex items-center justify-center">
                          <i className="ri-dashboard-line text-sm"></i>
                        </span>
                        Painel Admin
                      </Link>
                    )}
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-foreground-600 hover:bg-background-100 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span className="w-4 h-4 flex items-center justify-center">
                        <i className="ri-logout-box-line text-sm"></i>
                      </span>
                      Sair
                    </button>
                  </div>
                  </>
                )}
              </div>
            ) : (
              <Link
                to="/auth"
                className="px-4 py-2 text-sm font-medium text-foreground-600 hover:text-foreground-900 rounded-lg hover:bg-background-200/70 transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5"
              >
                <span className="w-4 h-4 flex items-center justify-center">
                  <i className="ri-user-line"></i>
                </span>
                Entrar
              </Link>
            )}

            <Link
              to="/produtos"
              className="px-5 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              {config.ctaLabel}
            </Link>
          </div>

          <div className="flex md:hidden items-center gap-2">
            <Link
              to="/carrinho"
              className="relative p-2 text-foreground-600 hover:text-foreground-900 transition-colors rounded-lg cursor-pointer"
            >
              <span className="w-5 h-5 flex items-center justify-center">
                <i className="ri-shopping-cart-2-line text-lg"></i>
              </span>
              {totalItems > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-primary-500 text-background-50 text-[10px] font-bold rounded-full flex items-center justify-center">
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              )}
            </Link>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="p-2 text-foreground-700 hover:text-foreground-900 transition-colors cursor-pointer"
            >
              <span className="w-6 h-6 flex items-center justify-center">
                <i className={`text-xl ${mobileOpen ? 'ri-close-line' : 'ri-menu-line'}`}></i>
              </span>
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-background-50 border-t border-background-200/70">
          <div className="px-4 py-3 flex flex-col gap-1">
            <div className="mb-1">
              <BrandSwitcher compact />
            </div>
            {config.navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={link.path === '/#ofertas' ? handleAnchorScroll : undefined}
                className="px-4 py-3 text-sm font-medium text-foreground-700 hover:text-primary-600 hover:bg-background-100 rounded-lg transition-colors whitespace-nowrap"
              >
                {link.label}
              </Link>
            ))}
            {isAdmin && adminLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className="px-4 py-3 text-sm font-medium text-secondary-600 hover:text-secondary-700 hover:bg-secondary-100 rounded-lg transition-colors whitespace-nowrap"
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link
                  to="/meus-pedidos"
                  className="px-4 py-3 text-sm font-medium text-foreground-700 hover:text-primary-600 hover:bg-background-100 rounded-lg transition-colors whitespace-nowrap flex items-center gap-2"
                >
                  <span className="w-4 h-4 flex items-center justify-center">
                    <i className="ri-list-check-3"></i>
                  </span>
                  Meus Pedidos
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="px-4 py-3 text-sm font-medium text-foreground-700 hover:text-primary-600 hover:bg-background-100 rounded-lg transition-colors whitespace-nowrap flex items-center gap-2"
                  >
                    <span className="w-4 h-4 flex items-center justify-center">
                      <i className="ri-dashboard-line"></i>
                    </span>
                    Painel Admin
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="px-4 py-3 text-sm font-medium text-left text-foreground-700 hover:text-primary-600 hover:bg-background-100 rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 cursor-pointer"
                >
                  <span className="w-4 h-4 flex items-center justify-center">
                    <i className="ri-logout-box-line"></i>
                  </span>
                  Sair
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                className="px-4 py-3 text-sm font-medium text-foreground-700 hover:text-primary-600 hover:bg-background-100 rounded-lg transition-colors whitespace-nowrap flex items-center gap-2"
              >
                <span className="w-4 h-4 flex items-center justify-center">
                  <i className="ri-user-line"></i>
                </span>
                Entrar / Criar Conta
              </Link>
            )}
            <Link
              to="/produtos"
              className="mt-2 px-5 py-3 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors text-center whitespace-nowrap cursor-pointer"
            >
              {config.ctaLabel}
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
}