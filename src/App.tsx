/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useState } from 'react';
import {
  Grid2x2,
  Heart,
  Home,
  ShoppingBag,
  User,
} from 'lucide-react';
import { BrandWordmark } from './components/ChromeCrownLogo';
import { AdminAuthScreen } from './components/AdminAuthScreen';
import { AdminPanel } from './components/AdminPanel';
import {
  CartView,
  CatalogView,
  CheckoutView,
  HomeView,
  LegalView,
  OrderResultView,
  ProductDetailView,
  ProfileView,
  ServicesView,
  SupportView,
  type PublicProduct,
} from './components/StorefrontViews';
import type {
  CartItem,
  Category,
  DesignSettings,
  LegalPage,
  Order,
  ServiceItem,
  StoreSettings,
} from './types';

interface BootstrapData {
  design: DesignSettings;
  settings: StoreSettings;
  categories: Category[];
  products: PublicProduct[];
  services: ServiceItem[];
  legalPages: LegalPage[];
}

interface AdminSessionState {
  token: string;
  login: string;
  role: string;
  telegramId: string;
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [search, setSearch] = useState<string>(() => window.location.search || '');
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [cart, setCart] = useState<CartItem[]>(() => readLocalJson<CartItem[]>('artikshop_cart', []));
  const [favorites, setFavorites] = useState<number[]>(() => readLocalJson<number[]>('artikshop_favorites', []));
  const [promoCode, setPromoCode] = useState('');
  const [toast, setToast] = useState<string>('');
  const [adminSession, setAdminSession] = useState<AdminSessionState | null>(null);

  const [lastOrder, setLastOrder] = useState<{
    orderId: number | null;
    paymentUrl: string | null;
    paymentNote: string;
  }>({ orderId: null, paymentUrl: null, paymentNote: '' });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? '' : prev)), 3200);
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/public/bootstrap');
      if (res.ok) {
        setBootstrap((await res.json()) as BootstrapData);
      }
    } catch {
      showToast('Не удалось загрузить данные магазина.');
    }
  }, [showToast]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    try {
      localStorage.setItem('artikshop_cart', JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('artikshop_favorites', JSON.stringify(favorites));
    } catch {
      // ignore storage errors
    }
  }, [favorites]);

  useEffect(() => {
    const onPop = () => {
      setPathname(window.location.pathname || '/');
      setSearch(window.location.search || '');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    const [nextPath, nextQuery] = to.split('?');
    const q = nextQuery ? `?${nextQuery}` : '';
    window.history.pushState({}, '', to);
    setPathname(nextPath || '/');
    setSearch(q);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const addToCart = useCallback(
    (type: 'product' | 'service', refId: number) => {
      setCart((prev) => {
        const idx = prev.findIndex((x) => x.type === type && x.refId === refId);
        if (idx >= 0) {
          if (type === 'service') return prev;
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
          return copy;
        }
        return [...prev, { type, refId, quantity: 1 }];
      });
      showToast('Добавлено в корзину.');
    },
    [showToast]
  );

  const buyNow = useCallback(
    (type: 'product' | 'service', refId: number) => {
      addToCart(type, refId);
      navigate('/checkout');
    },
    [addToCart, navigate]
  );

  const updateCartQty = useCallback((type: 'product' | 'service', refId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.type === type && item.refId === refId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((type: 'product' | 'service', refId: number) => {
    setCart((prev) => prev.filter((item) => !(item.type === type && item.refId === refId)));
  }, []);

  const toggleFavorite = useCallback((productId: number) => {
    setFavorites((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, []);

  const handleOrderCreated = useCallback(
    (order: Order, paymentUrl: string | null, paymentNote: string) => {
      setCart([]);
      setPromoCode('');
      setLastOrder({ orderId: order.id, paymentUrl, paymentNote });
      navigate(`/robokassa/success?order=${order.id}`);
    },
    [navigate]
  );

  const handleAdminLogout = useCallback(async () => {
    if (adminSession) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminSession.token}` },
      }).catch(() => {});
    }
    setAdminSession(null);
  }, [adminSession]);

  // Admin Console (closed route)
  if (pathname.startsWith('/admin')) {
    if (!adminSession) {
      return (
        <AdminAuthScreen
          onAuthenticated={(s) => setAdminSession(s)}
          onBackToStore={() => navigate('/')}
        />
      );
    }
    return (
      <>
        <AdminPanel
          session={adminSession}
          onLogout={handleAdminLogout}
          onBackToStore={() => navigate('/')}
          onStoreChanged={loadBootstrap}
          onNotify={showToast}
        />
        {toast && (
          <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-lg bg-[#E5E7EB] text-[#050505] text-xs font-semibold shadow-xl">
            {toast}
          </div>
        )}
      </>
    );
  }

  if (!bootstrap) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050505] text-sm text-[#BFC3C8]">
        Загрузка ARTIKSHOP…
      </div>
    );
  }

  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);
  const queryOrder = new URLSearchParams(search).get('order');
  const orderIdFromUrl = queryOrder && /^\d+$/.test(queryOrder) ? Number(queryOrder) : lastOrder.orderId;

  const isProductRoute = pathname.startsWith('/product/');
  const productRouteId = isProductRoute ? Number(pathname.split('/')[2]) : 0;
  const isLegalRoute = pathname.startsWith('/legal');
  const legalSlug = isLegalRoute ? pathname.split('/')[2] || 'offer' : 'offer';

  return (
    <div className="min-h-screen flex flex-col bg-[#050505] text-[#F7F8FA]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 border-b border-[#1E2024] bg-[#060607]/88 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <button
            onClick={() => navigate('/')}
            className="cursor-pointer whitespace-nowrap shrink-0"
            aria-label="ARTIKSHOP на главную"
          >
            <BrandWordmark
              name={bootstrap.design.brandName}
              shimmer={bootstrap.design.showShimmer}
              glow={bootstrap.design.crownGlowEnabled}
            />
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#BFC3C8]">
            {[
              { path: '/', label: 'Главная' },
              { path: '/catalog', label: 'Каталог' },
              { path: '/services', label: 'Услуги' },
              { path: '/profile', label: 'Профиль' },
              { path: '/support', label: 'Поддержка' },
            ].map((link) => (
              <button
                key={link.path}
                onClick={() => navigate(link.path)}
                className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors pb-0.5 ${
                  pathname === link.path
                    ? 'text-[#F7F8FA] border-b border-[#E5E7EB]'
                    : 'hover:text-[#F7F8FA]'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <button
            onClick={() => navigate('/cart')}
            className="chrome-btn-primary px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag size={14} />
            <span className="tabular-nums">Корзина ({cartCount})</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-8">
        {pathname === '/' && (
          <HomeView
            design={bootstrap.design}
            categories={bootstrap.categories}
            products={bootstrap.products}
            services={bootstrap.services}
            favorites={favorites}
            onNavigate={navigate}
            onSelectProduct={(id) => navigate(`/product/${id}`)}
            onAddToCart={addToCart}
            onToggleFavorite={toggleFavorite}
          />
        )}

        {pathname === '/catalog' && (
          <CatalogView
            categories={bootstrap.categories}
            products={bootstrap.products}
            favorites={favorites}
            onSelectProduct={(id) => navigate(`/product/${id}`)}
            onAddToCart={addToCart}
            onToggleFavorite={toggleFavorite}
            onNavigateAdmin={() => navigate('/admin')}
          />
        )}

        {pathname === '/services' && (
          <ServicesView
            categories={bootstrap.categories}
            services={bootstrap.services}
            onAddToCart={addToCart}
            onNavigateAdmin={() => navigate('/admin')}
          />
        )}

        {isProductRoute && productRouteId > 0 && (
          <ProductDetailView
            productId={productRouteId}
            categories={bootstrap.categories}
            isFavorite={favorites.includes(productRouteId)}
            onBack={() => navigate('/catalog')}
            onAddToCart={addToCart}
            onBuyNow={buyNow}
            onToggleFavorite={toggleFavorite}
          />
        )}

        {pathname === '/cart' && (
          <CartView
            cart={cart}
            products={bootstrap.products}
            services={bootstrap.services}
            promoCode={promoCode}
            onPromoChange={setPromoCode}
            onUpdateQty={updateCartQty}
            onRemove={removeFromCart}
            onCheckout={() => navigate('/checkout')}
            onBrowseCatalog={() => navigate('/catalog')}
          />
        )}

        {pathname === '/checkout' && (
          <CheckoutView
            cart={cart}
            products={bootstrap.products}
            services={bootstrap.services}
            promoCode={promoCode}
            onOrderCreated={handleOrderCreated}
            onOpenLegal={(slug) => navigate(`/legal/${slug}`)}
          />
        )}

        {pathname === '/robokassa/success' && (
          <OrderResultView
            orderId={orderIdFromUrl}
            mode="success"
            paymentUrl={lastOrder.paymentUrl}
            paymentNote={lastOrder.paymentNote}
            onNavigate={navigate}
          />
        )}

        {pathname === '/robokassa/fail' && (
          <OrderResultView
            orderId={orderIdFromUrl}
            mode="fail"
            paymentUrl={lastOrder.paymentUrl}
            paymentNote="Повторите попытку оплаты или обратитесь в поддержку."
            onNavigate={navigate}
          />
        )}

        {(pathname === '/profile' || pathname === '/favorites') && (
          <ProfileView
            favorites={favorites}
            products={bootstrap.products}
            onSelectProduct={(id) => navigate(`/product/${id}`)}
            onToggleFavorite={toggleFavorite}
            onNavigate={navigate}
          />
        )}

        {pathname === '/support' && <SupportView />}

        {isLegalRoute && (
          <LegalView
            legalPages={bootstrap.legalPages}
            activeSlug={legalSlug}
            settings={bootstrap.settings}
            onSelectSlug={(slug) => navigate(`/legal/${slug}`)}
          />
        )}
      </main>

      {/* Footer with legal pages & seller details */}
      <footer className="border-t border-[#1E2024] bg-[#08080A] pb-20 md:pb-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid md:grid-cols-12 gap-8 text-xs">
          <div className="md:col-span-4 space-y-3">
            <BrandWordmark name={bootstrap.design.brandName} shimmer={false} glow={false} />
            <p className="text-[#8A8F96] leading-relaxed">
              {bootstrap.design.slogan} Один продавец — самозанятый (НПД). Чеки формируются по каждому подтверждённому платежу.
            </p>
            <div className="text-[#8A8F96] space-y-1 pt-2">
              {bootstrap.settings.sellerFullName && <div>Продавец: {bootstrap.settings.sellerFullName}</div>}
              {bootstrap.settings.sellerInn && <div className="font-mono">ИНН: {bootstrap.settings.sellerInn}</div>}
              {bootstrap.settings.sellerTelegram && <div>Telegram: {bootstrap.settings.sellerTelegram}</div>}
            </div>
          </div>

          <div className="md:col-span-3 space-y-2">
            <div className="text-[#E5E7EB] font-semibold mb-2">Магазин</div>
            <div className="flex flex-col items-start gap-2 text-[#8A8F96]">
              <button onClick={() => navigate('/catalog')} className="hover:text-white cursor-pointer">Каталог товаров</button>
              <button onClick={() => navigate('/services')} className="hover:text-white cursor-pointer">Услуги</button>
              <button onClick={() => navigate('/support')} className="hover:text-white cursor-pointer">Поддержка</button>
              <button onClick={() => navigate('/profile')} className="hover:text-white cursor-pointer">Личный кабинет</button>
              <button onClick={() => navigate('/admin')} className="hover:text-white cursor-pointer">Панель владельца</button>
            </div>
          </div>

          <div className="md:col-span-5 space-y-2">
            <div className="text-[#E5E7EB] font-semibold mb-2">Правовая информация</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#8A8F96]">
              {bootstrap.legalPages.map((lp) => (
                <button
                  key={lp.slug}
                  onClick={() => navigate(`/legal/${lp.slug}`)}
                  className="text-left hover:text-white cursor-pointer truncate"
                >
                  {lp.title}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 border-t border-[#181A1E] flex flex-wrap justify-between gap-2 text-[11px] text-[#8A8F96]">
          <span>© {new Date().getFullYear()} {bootstrap.design.brandName}. Все права защищены.</span>
          <span>Robokassa (сайт) · Telegram Stars (внутри Telegram)</span>
        </div>
      </footer>

      {/* Mobile Bottom Navigation (5 exact items requested) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 border-t border-[#22252A] bg-[#08080A]/95 backdrop-blur-lg grid grid-cols-5">
        {[
          { path: '/', label: 'Главная', icon: <Home size={18} /> },
          { path: '/catalog', label: 'Каталог', icon: <Grid2x2 size={18} /> },
          { path: '/favorites', label: 'Избранное', icon: <Heart size={18} /> },
          { path: '/cart', label: `Корзина`, icon: <ShoppingBag size={18} />, count: cartCount },
          { path: '/profile', label: 'Профиль', icon: <User size={18} /> },
        ].map((item) => {
          const active = pathname === item.path;
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer ${
                active ? 'text-[#F7F8FA]' : 'text-[#8A8F96]'
              }`}
            >
              <span className="relative">
                {item.icon}
                {item.count ? (
                  <span className="absolute -top-1.5 -right-2.5 px-1 rounded bg-[#E5E7EB] text-[#050505] text-[9px] font-mono font-bold tabular-nums">
                    {item.count}
                  </span>
                ) : null}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Monochrome Toast Notification */}
      {toast && (
        <div className="fixed bottom-18 md:bottom-6 right-4 md:right-6 z-50 px-4 py-2.5 rounded-lg bg-[#E5E7EB] text-[#050505] text-xs font-semibold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
