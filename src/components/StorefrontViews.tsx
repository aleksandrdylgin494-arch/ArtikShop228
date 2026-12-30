import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Download,
  Heart,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Upload,
  AlertCircle,
  Link2,
  Shield,
  FileText,
  Star,
} from 'lucide-react';
import { ChromeCrownIcon } from './ChromeCrownLogo';
import {
  EDITORIAL_IMAGE,
  HERO_IMAGE,
  ORDER_STATUS_LABEL,
  SERVICES_IMAGE,
  SERVICE_TASK_STATUS_LABEL,
  TICKET_STATUS_LABEL,
  formatDateTime,
  formatRub,
} from './Formatters';
import type {
  AppUser,
  CartItem,
  Category,
  DesignSettings,
  LegalPage,
  NotificationItem,
  Order,
  Product,
  ReceiptRecord,
  Review,
  ServiceItem,
  ServiceTask,
  StoreSettings,
  SupportTicket,
} from '../types';

export type PublicProduct = Omit<Product, 'digitalFileId'> & { hasDigitalFile?: boolean };

function ProductCardImage({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#191919] via-[#101010] to-[#0a0a0a] text-[#8A8F96] p-6 text-center">
        <ChromeCrownIcon size={34} className="opacity-65 mb-2" />
        <span className="text-xs tracking-wide line-clamp-1">{alt}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
}

// ============================================================
// HOME VIEW
// ============================================================
export function HomeView({
  design,
  categories,
  products,
  services,
  favorites,
  onNavigate,
  onSelectProduct,
  onAddToCart,
  onToggleFavorite,
}: {
  design: DesignSettings;
  categories: Category[];
  products: PublicProduct[];
  services: ServiceItem[];
  favorites: number[];
  onNavigate: (path: string) => void;
  onSelectProduct: (id: number) => void;
  onAddToCart: (type: 'product' | 'service', refId: number) => void;
  onToggleFavorite: (productId: number) => void;
}) {
  const featured = products.slice(0, 6);

  return (
    <div className="space-y-20 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#1E2024]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="flex items-center gap-3 mb-5">
                <ChromeCrownIcon size={32} glow={design.crownGlowEnabled} />
                <span className="text-xs tracking-[0.2em] text-[#BFC3C8]">
                  {design.slogan}
                </span>
              </div>
              <h1
                className={`font-display font-bold leading-[1.08] tracking-tight chrome-text ${
                  design.showShimmer ? 'chrome-sheen-anim' : ''
                }`}
                style={{ fontSize: 'clamp(2.1rem, 4.2vw, 3.6rem)', textWrap: 'balance' }}
              >
                {design.brandName}
              </h1>
              <p className="mt-4 text-lg sm:text-xl font-medium text-[#E5E7EB] leading-snug max-w-xl" style={{ textWrap: 'balance' }}>
                {design.heroTitle}
              </p>
              <p className="mt-4 text-sm sm:text-base text-[#BFC3C8] leading-relaxed max-w-lg">
                {design.heroDescription}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  onClick={() => onNavigate('/catalog')}
                  className="chrome-btn-primary px-6 py-3 rounded-lg text-xs sm:text-sm font-semibold tracking-wide inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {design.primaryCtaLabel}
                  <ArrowRight size={16} />
                </button>
                <button
                  onClick={() => onNavigate('/services')}
                  className="chrome-btn-ghost px-6 py-3 rounded-lg text-xs sm:text-sm font-semibold tracking-wide cursor-pointer whitespace-nowrap shrink-0"
                >
                  {design.secondaryCtaLabel}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[260px] lg:min-h-[380px] rounded-2xl overflow-hidden border border-[#2C2F35] bg-[#09090A]">
                <img
                  src={HERO_IMAGE}
                  alt="Хромированная корона ARTIKSHOP на обсидиановом постаменте"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#050505]/70 via-transparent to-transparent pointer-events-none" />
              </div>
            </div>
          </div>

          {/* 4-column Trust Strip below split */}
          <div className="mt-12 pt-8 border-t border-[#1E2024] grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
            <div>
              <div className="text-[#F7F8FA] font-semibold">Один продавец — НПД</div>
              <p className="text-xs text-[#8A8F96] mt-1">Официальные чеки самозанятого по каждому платежу</p>
            </div>
            <div>
              <div className="text-[#F7F8FA] font-semibold">Robokassa и Stars</div>
              <p className="text-xs text-[#8A8F96] mt-1">На сайте — Robokassa, внутри Telegram — Stars (XTR)</p>
            </div>
            <div>
              <div className="text-[#F7F8FA] font-semibold">Защищённая автовыдача</div>
              <p className="text-xs text-[#8A8F96] mt-1">Одноразовые ссылки с проверкой срока и владельца</p>
            </div>
            <div>
              <div className="text-[#F7F8FA] font-semibold">Прямая поддержка</div>
              <p className="text-xs text-[#8A8F96] mt-1">Сопровождение заказов и споров напрямую владельцем</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Catalog Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F8FA]">Каталог</h2>
            <p className="text-sm text-[#8A8F96] mt-1.5">
              Цифровые товары публикуются исключительно владельцем магазина через панель управления.
            </p>
          </div>
          <button
            onClick={() => onNavigate('/catalog')}
            className="text-sm text-[#E5E7EB] hover:text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            Все категории
            <ArrowRight size={15} />
          </button>
        </div>

        {featured.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 sm:p-12 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 aspect-[4/3] rounded-xl overflow-hidden border border-[#2C2F35]">
              <img
                src={EDITORIAL_IMAGE}
                alt="Цифровая витрина ARTIKSHOP"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-7">
              <h3 className="text-xl font-semibold text-[#F7F8FA]">Каталог готов к наполнению</h3>
              <p className="text-sm text-[#BFC3C8] mt-3 leading-relaxed max-w-xl">
                В магазине нет демонстрационных товаров, фиктивных отзывов и тестовых заказов.
                Как только владелец создаст и опубликует первую позицию в панели управления, она мгновенно появится здесь и в Telegram Mini App.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  onClick={() => onNavigate('/admin')}
                  className="chrome-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Открыть панель владельца
                </button>
                <button
                  onClick={() => onNavigate('/services')}
                  className="chrome-btn-ghost px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Перейти к услугам
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featured.map((p) => {
              const cat = categories.find((c) => c.id === p.categoryId)?.name || 'Цифровой товар';
              const isFav = favorites.includes(p.id);
              return (
                <article
                  key={p.id}
                  className="group glass-panel rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <button
                    onClick={() => onSelectProduct(p.id)}
                    className="aspect-[4/3] w-full overflow-hidden border-b border-[#22252A] cursor-pointer text-left"
                  >
                    <ProductCardImage src={p.imageUrl} alt={p.title} />
                  </button>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs text-[#8A8F96] mb-1.5">
                      <span>{cat}</span>
                      {p.isVerified && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[#E5E7EB]">
                            <BadgeCheck size={13} /> Проверено
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      onClick={() => onSelectProduct(p.id)}
                      className="text-left text-base font-semibold text-[#F7F8FA] hover:underline line-clamp-1 cursor-pointer"
                    >
                      {p.title}
                    </button>
                    <p className="text-xs text-[#BFC3C8] mt-1.5 line-clamp-2 leading-relaxed">
                      {p.shortDescription || p.fullDescription}
                    </p>
                    <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-[#1E2024]">
                      <span className="text-base font-semibold font-mono tabular-nums text-[#F7F8FA]">
                        {formatRub(p.priceRub)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          aria-label={isFav ? 'Убрать из избранного' : 'В избранное'}
                          onClick={() => onToggleFavorite(p.id)}
                          className="p-2 rounded-lg chrome-btn-ghost cursor-pointer"
                        >
                          <Heart size={15} fill={isFav ? '#F7F8FA' : 'none'} />
                        </button>
                        <button
                          onClick={() => onAddToCart('product', p.id)}
                          className="px-3.5 py-2 rounded-lg chrome-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          В корзину
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Services Editorial Band */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="glass-panel rounded-2xl overflow-hidden grid lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#F7F8FA]">
              Индивидуальные услуги и разработка
            </h2>
            <p className="text-sm text-[#BFC3C8] mt-3 leading-relaxed">
              Дизайн, аватарки, видеомонтаж, создание сайтов, Telegram-боты и программирование.
              После оплаты создаётся отдельная задача с прозрачными статусами и загрузкой результата.
            </p>
            <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#8A8F96]">
              {categories.slice(0, 8).map((c, idx) => (
                <React.Fragment key={c.id}>
                  <span>{c.name}</span>
                  {idx < Math.min(categories.length, 8) - 1 && <span aria-hidden="true">·</span>}
                </React.Fragment>
              ))}
            </div>
            <div className="mt-8 flex items-center gap-4">
              <button
                onClick={() => onNavigate('/services')}
                className="chrome-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                Смотреть услуги ({services.length})
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
          <div className="lg:col-span-6 min-h-[240px]">
            <img
              src={SERVICES_IMAGE}
              alt="Точная архитектура услуг ARTIKSHOP"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

// ============================================================
// CATALOG VIEW
// ============================================================
export function CatalogView({
  categories,
  products,
  favorites,
  onSelectProduct,
  onAddToCart,
  onToggleFavorite,
  onNavigateAdmin,
}: {
  categories: Category[];
  products: PublicProduct[];
  favorites: number[];
  onSelectProduct: (id: number) => void;
  onAddToCart: (type: 'product' | 'service', refId: number) => void;
  onToggleFavorite: (productId: number) => void;
  onNavigateAdmin: () => void;
}) {
  const [activeCat, setActiveCat] = useState<number | 'all'>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'new' | 'price_asc' | 'price_desc'>('new');

  const filtered = products
    .filter((p) => (activeCat === 'all' ? true : p.categoryId === activeCat))
    .filter((p) =>
      query.trim()
        ? `${p.title} ${p.shortDescription} ${p.fullDescription}`.toLowerCase().includes(query.trim().toLowerCase())
        : true
    )
    .sort((a, b) => {
      if (sort === 'price_asc') return a.priceRub - b.priceRub;
      if (sort === 'price_desc') return b.priceRub - a.priceRub;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F8FA]">Каталог товаров</h1>
          <p className="text-sm text-[#8A8F96] mt-1">
            Опубликовано позиций: <span className="font-mono tabular-nums text-[#E5E7EB]">{filtered.length}</span>
          </p>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A8F96]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по названию…"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#101010] border border-[#2C2F35] text-sm text-[#F7F8FA] focus:outline-none focus:border-[#BFC3C8]"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as 'new' | 'price_asc' | 'price_desc')}
            className="px-3 py-2 rounded-lg bg-[#101010] border border-[#2C2F35] text-sm text-[#F7F8FA] focus:outline-none focus:border-[#BFC3C8]"
          >
            <option value="new">Сначала новые</option>
            <option value="price_asc">Сначала дешевле</option>
            <option value="price_desc">Сначала дороже</option>
          </select>
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        <button
          onClick={() => setActiveCat('all')}
          className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            activeCat === 'all' ? 'bg-[#E5E7EB] text-[#050505]' : 'bg-[#121214] text-[#BFC3C8] hover:text-[#F7F8FA]'
          }`}
        >
          Все категории
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCat(cat.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeCat === cat.id ? 'bg-[#E5E7EB] text-[#050505]' : 'bg-[#121214] text-[#BFC3C8] hover:text-[#F7F8FA]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center">
          <ChromeCrownIcon size={36} className="mx-auto opacity-60 mb-4" />
          <h2 className="text-lg font-semibold text-[#F7F8FA]">
            {products.length === 0 ? 'Каталог пока пуст' : 'По выбранным фильтрам ничего не найдено'}
          </h2>
          <p className="text-sm text-[#8A8F96] mt-2 max-w-md mx-auto">
            {products.length === 0
              ? 'Демо-товары отключены по требованиям безопасности. Владелец добавляет товары через закрытую админку.'
              : 'Попробуйте сбросить строку поиска или выбрать другую категорию.'}
          </p>
          {products.length === 0 && (
            <button
              onClick={onNavigateAdmin}
              className="mt-6 chrome-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Добавить товар в админке
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((p) => {
            const cat = categories.find((c) => c.id === p.categoryId)?.name || 'Товар';
            const isFav = favorites.includes(p.id);
            return (
              <article key={p.id} className="group glass-panel rounded-xl overflow-hidden flex flex-col">
                <button
                  onClick={() => onSelectProduct(p.id)}
                  className="aspect-[4/3] w-full overflow-hidden border-b border-[#22252A] cursor-pointer"
                >
                  <ProductCardImage src={p.imageUrl} alt={p.title} />
                </button>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 text-xs text-[#8A8F96] mb-1.5">
                    <span>{cat}</span>
                    {p.isVerified && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[#E5E7EB]">
                          <BadgeCheck size={13} /> Проверено
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    onClick={() => onSelectProduct(p.id)}
                    className="text-left text-base font-semibold text-[#F7F8FA] hover:underline line-clamp-1 cursor-pointer"
                  >
                    {p.title}
                  </button>
                  <p className="text-xs text-[#BFC3C8] mt-1.5 line-clamp-2 leading-relaxed">{p.shortDescription}</p>
                  <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-[#1E2024]">
                    <div>
                      <div className="text-base font-semibold font-mono tabular-nums text-[#F7F8FA]">
                        {formatRub(p.priceRub)}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#8A8F96]">
                        {p.stock === null ? 'Автовыдача' : `Остаток: ${p.stock}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        aria-label="В избранное"
                        onClick={() => onToggleFavorite(p.id)}
                        className="p-2 rounded-lg chrome-btn-ghost cursor-pointer"
                      >
                        <Heart size={15} fill={isFav ? '#F7F8FA' : 'none'} />
                      </button>
                      <button
                        onClick={() => onSelectProduct(p.id)}
                        className="px-3 py-2 rounded-lg chrome-btn-ghost text-xs font-medium cursor-pointer"
                      >
                        Подробнее
                      </button>
                      <button
                        onClick={() => onAddToCart('product', p.id)}
                        className="px-3 py-2 rounded-lg chrome-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        В корзину
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================
// SERVICES VIEW
// ============================================================
export function ServicesView({
  categories,
  services,
  onAddToCart,
  onNavigateAdmin,
}: {
  categories: Category[];
  services: ServiceItem[];
  onAddToCart: (type: 'product' | 'service', refId: number) => void;
  onNavigateAdmin: () => void;
}) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F8FA]">Услуги ARTIKSHOP</h1>
        <p className="text-sm text-[#8A8F96] mt-1">
          Индивидуальная работа владельца: после оплаты создаётся задача с контролем сроков и загрузкой результата.
        </p>
      </div>

      {services.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center">
          <ChromeCrownIcon size={34} className="mx-auto opacity-60 mb-4" />
          <h2 className="text-lg font-semibold text-[#F7F8FA]">Список услуг пока не заполнен</h2>
          <p className="text-sm text-[#8A8F96] mt-2 max-w-md mx-auto">
            Владелец добавляет услуги, сроки и стоимость через раздел «Услуги» панели управления.
          </p>
          <button
            onClick={onNavigateAdmin}
            className="mt-6 chrome-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
          >
            Перейти в панель владельца
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {services.map((s) => {
            const cat = categories.find((c) => c.id === s.categoryId)?.name || 'Услуга';
            return (
              <div key={s.id} className="glass-panel rounded-xl p-6 flex flex-col">
                <div className="flex items-center gap-2 text-xs text-[#8A8F96] mb-2">
                  <span>{cat}</span>
                  <span aria-hidden="true">·</span>
                  <span>{s.deliveryTerm || 'Срок по согласованию'}</span>
                  <span aria-hidden="true">·</span>
                  <span className={s.acceptingOrders ? 'text-[#E5E7EB]' : 'text-[#8A8F96]'}>
                    {s.acceptingOrders ? 'Приём открыт' : 'Пауза'}
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-[#F7F8FA]">{s.title}</h2>
                <p className="text-sm text-[#BFC3C8] mt-2 leading-relaxed whitespace-pre-line">{s.fullDescription || s.shortDescription}</p>
                {s.examplesText && (
                  <p className="text-xs text-[#8A8F96] mt-3 pt-3 border-t border-[#1E2024]">
                    Примеры: {s.examplesText}
                  </p>
                )}
                <div className="mt-auto pt-5 flex items-center justify-between gap-4 border-t border-[#1E2024]">
                  <span className="text-lg font-semibold font-mono tabular-nums text-[#F7F8FA]">
                    {formatRub(s.priceRub)}
                  </span>
                  <button
                    disabled={!s.acceptingOrders}
                    onClick={() => onAddToCart('service', s.id)}
                    className="chrome-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {s.acceptingOrders ? 'Заказать услугу' : 'Приём приостановлен'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================
// PRODUCT DETAIL VIEW
// ============================================================
export function ProductDetailView({
  productId,
  categories,
  isFavorite,
  onBack,
  onAddToCart,
  onBuyNow,
  onToggleFavorite,
}: {
  productId: number;
  categories: Category[];
  isFavorite: boolean;
  onBack: () => void;
  onAddToCart: (type: 'product' | 'service', refId: number) => void;
  onBuyNow: (type: 'product' | 'service', refId: number) => void;
  onToggleFavorite: (productId: number) => void;
}) {
  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/public/products/${productId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setProduct(data.product);
          setReviews(data.reviews || []);
        }
      })
      .finally(() => setLoading(false));
  }, [productId]);

  if (loading) {
    return <div className="max-w-6xl mx-auto px-4 py-16 text-sm text-[#8A8F96]">Загрузка товара…</div>;
  }
  if (!product) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center">
        <p className="text-[#F7F8FA] font-medium">Товар не найден или снят с публикации.</p>
        <button onClick={onBack} className="mt-4 chrome-btn-ghost px-4 py-2 rounded-lg text-xs cursor-pointer">
          Вернуться в каталог
        </button>
      </div>
    );
  }

  const cat = categories.find((c) => c.id === product.categoryId)?.name || 'Цифровой товар';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <button onClick={onBack} className="text-xs text-[#8A8F96] hover:text-[#F7F8FA] cursor-pointer">
        ← Назад в каталог
      </button>

      <div className="grid lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-6 aspect-[4/3] rounded-2xl overflow-hidden border border-[#2C2F35] bg-[#101010]">
          <ProductCardImage src={product.imageUrl} alt={product.title} />
        </div>

        <div className="lg:col-span-6 glass-panel rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-xs text-[#8A8F96]">
            <span>{cat}</span>
            {product.isVerified && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#E5E7EB]">
                  <BadgeCheck size={14} /> Проверено / Оригинал
                </span>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F8FA]">{product.title}</h1>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#F7F8FA]">
            {formatRub(product.priceRub)}
          </div>
          <p className="text-sm text-[#BFC3C8] leading-relaxed whitespace-pre-line">{product.fullDescription}</p>

          <div className="pt-4 border-t border-[#1E2024] space-y-2.5 text-xs text-[#BFC3C8]">
            {product.whatsIncluded && (
              <div><span className="text-[#8A8F96]">Что входит:</span> {product.whatsIncluded}</div>
            )}
            <div><span className="text-[#8A8F96]">Срок выдачи:</span> {product.deliveryTerm}</div>
            {product.terms && (
              <div><span className="text-[#8A8F96]">Условия:</span> {product.terms}</div>
            )}
            <div>
              <span className="text-[#8A8F96]">Доступность:</span>{' '}
              {product.stock === null ? 'В наличии (цифровой товар)' : `Осталось ${product.stock} шт.`}
            </div>
          </div>

          <div className="pt-4 flex flex-wrap gap-3">
            <button
              onClick={() => onBuyNow('product', product.id)}
              className="flex-1 chrome-btn-primary py-3 px-6 rounded-lg text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              Купить сейчас
            </button>
            <button
              onClick={() => onAddToCart('product', product.id)}
              className="chrome-btn-ghost py-3 px-5 rounded-lg text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <ShoppingBag size={16} /> В корзину
            </button>
            <button
              aria-label="В избранное"
              onClick={() => onToggleFavorite(product.id)}
              className="chrome-btn-ghost p-3 rounded-lg cursor-pointer"
            >
              <Heart size={16} fill={isFavorite ? '#F7F8FA' : 'none'} />
            </button>
          </div>
        </div>
      </div>

      {/* Real Reviews Section */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#F7F8FA]">
          Отзывы покупателей ({reviews.length})
        </h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-[#8A8F96]">Отзывов пока нет. Искусственные отзывы не размещаются.</p>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {reviews.map((r) => (
              <div key={r.id} className="glass-panel rounded-xl p-5">
                <div className="flex items-center justify-between text-xs text-[#8A8F96]">
                  <span className="font-medium text-[#E5E7EB]">{r.buyerName} · Заказ #{r.orderId}</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[#F7F8FA]">
                    <Star size={12} fill="#F7F8FA" /> {r.rating}/5
                  </span>
                </div>
                <p className="text-sm text-[#BFC3C8] mt-2 leading-relaxed">{r.text}</p>
                {r.adminReply && (
                  <p className="text-xs text-[#8A8F96] mt-3 pt-2 border-t border-[#1E2024]">
                    Ответ продавца: {r.adminReply}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ============================================================
// CART VIEW
// ============================================================
export function CartView({
  cart,
  products,
  services,
  promoCode,
  onPromoChange,
  onUpdateQty,
  onRemove,
  onCheckout,
  onBrowseCatalog,
}: {
  cart: CartItem[];
  products: PublicProduct[];
  services: ServiceItem[];
  promoCode: string;
  onPromoChange: (code: string) => void;
  onUpdateQty: (type: 'product' | 'service', refId: number, delta: number) => void;
  onRemove: (type: 'product' | 'service', refId: number) => void;
  onCheckout: () => void;
  onBrowseCatalog: () => void;
}) {
  const [promoMsg, setPromoMsg] = useState('');
  const [discountRub, setDiscountRub] = useState(0);

  const enriched = cart
    .map((item) => {
      if (item.type === 'product') {
        const p = products.find((x) => x.id === item.refId);
        return p ? { ...item, title: p.title, unitRub: p.priceRub, imageUrl: p.imageUrl } : null;
      }
      const s = services.find((x) => x.id === item.refId);
      return s ? { ...item, title: s.title, unitRub: s.priceRub, imageUrl: s.imageUrl } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const subtotal = enriched.reduce((sum, i) => sum + i.unitRub * i.quantity, 0);
  const total = Math.max(0, subtotal - discountRub);

  async function applyPromo() {
    setPromoMsg('');
    if (!promoCode.trim()) return;
    const res = await fetch('/api/cart/apply-promo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: cart, promocode: promoCode.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setDiscountRub(0);
      setPromoMsg(data.error || 'Промокод не применён.');
    } else {
      setDiscountRub(data.discountRub || 0);
      setPromoMsg(`Скидка применена: −${formatRub(data.discountRub || 0)}`);
    }
  }

  if (enriched.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <ShoppingBag size={36} className="mx-auto text-[#55585D] mb-4" />
        <h1 className="font-display text-2xl font-semibold text-[#F7F8FA]">Корзина пуста</h1>
        <p className="text-sm text-[#8A8F96] mt-2">Выберите цифровые товары или услуги в каталоге.</p>
        <button onClick={onBrowseCatalog} className="mt-6 chrome-btn-primary px-6 py-2.5 rounded-lg text-xs font-semibold cursor-pointer">
          Открыть каталог
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F8FA] mb-8">Корзина</h1>
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          {enriched.map((item) => (
            <div key={`${item.type}-${item.refId}`} className="glass-panel rounded-xl p-4 sm:p-5 flex items-center gap-4">
              <div className="w-20 h-16 rounded-lg overflow-hidden border border-[#2C2F35] shrink-0">
                <ProductCardImage src={item.imageUrl} alt={item.title} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-[#8A8F96]">{item.type === 'product' ? 'Цифровой товар' : 'Услуга'}</div>
                <div className="text-sm sm:text-base font-semibold text-[#F7F8FA] truncate">{item.title}</div>
                <div className="text-sm font-mono tabular-nums text-[#E5E7EB] mt-0.5">{formatRub(item.unitRub)}</div>
              </div>
              {item.type === 'product' && (
                <div className="flex items-center gap-1.5 bg-[#0C0C0D] border border-[#2C2F35] rounded-lg p-1">
                  <button
                    onClick={() => onUpdateQty(item.type, item.refId, -1)}
                    className="p-1.5 text-[#BFC3C8] hover:text-white cursor-pointer"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="w-6 text-center text-xs font-mono tabular-nums">{item.quantity}</span>
                  <button
                    onClick={() => onUpdateQty(item.type, item.refId, 1)}
                    className="p-1.5 text-[#BFC3C8] hover:text-white cursor-pointer"
                  >
                    <Plus size={13} />
                  </button>
                </div>
              )}
              <button
                aria-label="Удалить"
                onClick={() => onRemove(item.type, item.refId)}
                className="p-2 text-[#8A8F96] hover:text-[#F7F8FA] cursor-pointer"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>

        <aside className="lg:col-span-4 glass-panel rounded-xl p-6 space-y-5">
          <h2 className="text-base font-semibold text-[#F7F8FA]">Итого заказа</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-[#BFC3C8]">
              <span>Позиций</span>
              <span className="font-mono tabular-nums">{enriched.reduce((s, i) => s + i.quantity, 0)}</span>
            </div>
            <div className="flex justify-between text-[#BFC3C8]">
              <span>Сумма</span>
              <span className="font-mono tabular-nums">{formatRub(subtotal)}</span>
            </div>
            {discountRub > 0 && (
              <div className="flex justify-between text-[#E5E7EB]">
                <span>Скидка</span>
                <span className="font-mono tabular-nums">−{formatRub(discountRub)}</span>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#1E2024] space-y-2">
            <label className="text-xs text-[#8A8F96]">Промокод (проверяется на сервере)</label>
            <div className="flex gap-2">
              <input
                value={promoCode}
                onChange={(e) => onPromoChange(e.target.value)}
                placeholder="Введите код"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs text-[#F7F8FA] uppercase"
              />
              <button onClick={applyPromo} className="chrome-btn-ghost px-3 py-2 rounded-lg text-xs font-medium cursor-pointer shrink-0">
                OK
              </button>
            </div>
            {promoMsg && <p className="text-xs text-[#BFC3C8]">{promoMsg}</p>}
          </div>

          <div className="pt-3 border-t border-[#1E2024] flex justify-between items-baseline">
            <span className="text-sm text-[#BFC3C8]">К оплате</span>
            <span className="text-xl font-bold font-mono tabular-nums text-[#F7F8FA]">{formatRub(total)}</span>
          </div>

          <button onClick={onCheckout} className="w-full chrome-btn-primary py-3 rounded-lg text-sm font-semibold cursor-pointer">
            Оформить заказ
          </button>
        </aside>
      </div>
    </div>
  );
}

// ============================================================
// CHECKOUT VIEW
// ============================================================
export function CheckoutView({
  cart,
  products,
  services,
  promoCode,
  onOrderCreated,
  onOpenLegal,
}: {
  cart: CartItem[];
  products: PublicProduct[];
  services: ServiceItem[];
  promoCode: string;
  onOrderCreated: (order: Order, paymentUrl: string | null, paymentNote: string) => void;
  onOpenLegal: (slug: string) => void;
}) {
  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerTelegramId, setBuyerTelegramId] = useState('');
  const [comment, setComment] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'robokassa' | 'stars'>('robokassa');
  const [acceptedOffer, setAcceptedOffer] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const itemsSummary = cart
    .map((item) => {
      const ref = item.type === 'product'
        ? products.find((p) => p.id === item.refId)
        : services.find((s) => s.id === item.refId);
      return ref ? { title: ref.title, qty: item.quantity, price: ref.priceRub } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const subtotal = itemsSummary.reduce((acc, i) => acc + i.price * i.qty, 0);

  async function submitOrder(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!acceptedOffer) {
      setError('Необходимо подтвердить согласие с публичной офертой.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerName,
          buyerEmail,
          buyerTelegramId,
          comment,
          promocode: promoCode,
          paymentMethod,
          acceptedOffer: true,
          items: cart,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Не удалось оформить заказ.');
      } else {
        onOrderCreated(data.order, data.paymentUrl, data.paymentNote || '');
      }
    } catch {
      setError('Ошибка соединения с сервером.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F8FA] mb-8">Оформление заказа</h1>
      <form onSubmit={submitOrder} className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 glass-panel rounded-2xl p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#BFC3C8] mb-1.5">Имя покупателя</label>
              <input
                required
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm text-[#F7F8FA]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BFC3C8] mb-1.5">Email (для чека НПД и доступа)</label>
              <input
                required
                type="email"
                value={buyerEmail}
                onChange={(e) => setBuyerEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm text-[#F7F8FA]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#BFC3C8] mb-1.5">Telegram ID (необязательно для сайта)</label>
            <input
              value={buyerTelegramId}
              onChange={(e) => setBuyerTelegramId(e.target.value.replace(/\D/g, ''))}
              placeholder="Числовой ID для уведомлений бота"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm font-mono text-[#F7F8FA]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#BFC3C8] mb-1.5">Комментарий / ТЗ (для услуг)</label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm text-[#F7F8FA]"
              placeholder="Опишите задачу или пожелания к заказу"
            />
          </div>

          <div className="space-y-2.5">
            <div className="text-xs text-[#BFC3C8]">Способ оплаты</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod('robokassa')}
                className={`p-4 rounded-xl border text-left cursor-pointer transition-colors ${
                  paymentMethod === 'robokassa'
                    ? 'bg-[#1D1F22] border-[#E5E7EB]'
                    : 'bg-[#0C0C0D] border-[#2C2F35] hover:border-[#55585D]'
                }`}
              >
                <div className="text-sm font-semibold text-[#F7F8FA]">Robokassa</div>
                <div className="text-xs text-[#8A8F96] mt-1">Оплата на сайте (₽)</div>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('stars')}
                className={`p-4 rounded-xl border text-left cursor-pointer transition-colors ${
                  paymentMethod === 'stars'
                    ? 'bg-[#1D1F22] border-[#E5E7EB]'
                    : 'bg-[#0C0C0D] border-[#2C2F35] hover:border-[#55585D]'
                }`}
              >
                <div className="text-sm font-semibold text-[#F7F8FA]">Telegram Stars (XTR)</div>
                <div className="text-xs text-[#8A8F96] mt-1">Внутри Telegram Mini App</div>
              </button>
            </div>
          </div>

          <label className="flex items-start gap-3 text-xs text-[#BFC3C8] cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={acceptedOffer}
              onChange={(e) => setAcceptedOffer(e.target.checked)}
              className="mt-0.5 accent-[#E5E7EB]"
            />
            <span>
              Я принимаю условия{' '}
              <button type="button" onClick={() => onOpenLegal('offer')} className="underline text-[#F7F8FA] cursor-pointer">
                публичной оферты
              </button>{' '}
              и{' '}
              <button type="button" onClick={() => onOpenLegal('consent')} className="underline text-[#F7F8FA] cursor-pointer">
                согласия на обработку ПД
              </button>
              . Факт согласия и IP фиксируются в базе данных.
            </span>
          </label>

          {error && (
            <p className="text-xs text-[#F7F8FA] bg-[#1C1D20] border border-[#55585D] rounded-lg px-3 py-2">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full chrome-btn-primary py-3 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {submitting
              ? 'Создание заказа…'
              : paymentMethod === 'robokassa'
              ? 'Перейти к оплате (Robokassa)'
              : 'Создать счёт Telegram Stars'}
          </button>
        </div>

        <aside className="lg:col-span-5 glass-panel rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#F7F8FA]">Состав заказа</h2>
          <div className="space-y-3">
            {itemsSummary.map((item, idx) => (
              <div key={idx} className="flex justify-between gap-3 text-sm">
                <span className="text-[#BFC3C8] truncate">
                  {item.title} × {item.qty}
                </span>
                <span className="font-mono tabular-nums text-[#F7F8FA] shrink-0">
                  {formatRub(item.price * item.qty)}
                </span>
              </div>
            ))}
          </div>
          <div className="pt-4 border-t border-[#1E2024] flex justify-between items-baseline">
            <span className="text-sm text-[#BFC3C8]">Предварительная сумма</span>
            <span className="text-xl font-bold font-mono tabular-nums text-[#F7F8FA]">{formatRub(subtotal)}</span>
          </div>
          <p className="text-xs text-[#8A8F96] leading-relaxed">
            Итоговая сумма и промокод пересчитываются строго на сервере. После подтверждения оплаты формируется чек НПД.
          </p>
        </aside>
      </form>
    </div>
  );
}

// ============================================================
// ORDER RESULT VIEW (reads status strictly from DB!)
// ============================================================
export function OrderResultView({
  orderId,
  mode,
  paymentUrl,
  paymentNote,
  onNavigate,
}: {
  orderId: number | null;
  mode: 'created' | 'success' | 'fail';
  paymentUrl: string | null;
  paymentNote: string;
  onNavigate: (path: string) => void;
}) {
  const [order, setOrder] = useState<Order | null>(null);
  const [receipt, setReceipt] = useState<ReceiptRecord | null>(null);
  const [disputeText, setDisputeText] = useState('');
  const [msg, setMsg] = useState('');

  const loadOrder = () => {
    if (!orderId) return;
    fetch(`/api/orders/${orderId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setOrder(d.order);
          setReceipt(d.receipt);
        }
      });
  };

  useEffect(() => {
    loadOrder();
  }, [orderId]);

  async function confirmReceipt() {
    if (!order) return;
    const res = await fetch(`/api/orders/${order.id}/confirm`, { method: 'POST' });
    if (res.ok) {
      setMsg('Получение подтверждено.');
      loadOrder();
    }
  }

  async function openDispute() {
    if (!order || disputeText.trim().length < 5) return;
    const res = await fetch(`/api/orders/${order.id}/dispute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: disputeText }),
    });
    if (res.ok) {
      setMsg('Спор зарегистрирован. Продавец ответит в ближайшее время.');
      setDisputeText('');
      loadOrder();
    }
  }

  const isPaid = order && ['paid', 'processing', 'in_progress', 'ready', 'delivered', 'confirmed'].includes(order.status);

  return (
    <div className="max-w-2xl mx-auto px-4 py-14">
      <div className="glass-panel rounded-2xl p-8 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-full border border-[#55585D] bg-[#161719] flex items-center justify-center">
          {mode === 'fail' ? <AlertCircle size={26} className="text-[#E5E7EB]" /> : <Check size={28} className="text-[#F7F8FA]" />}
        </div>

        <h1 className="font-display text-2xl font-semibold text-[#F7F8FA]">
          {mode === 'fail'
            ? 'Оплата не прошла'
            : isPaid
            ? 'Оплата подтверждена'
            : `Заказ ${order ? `#${order.id}` : ''} создан`}
        </h1>

        {order && (
          <div className="text-sm text-[#BFC3C8] space-y-1">
            <div>Номер заказа: <span className="font-mono text-[#F7F8FA]">#{order.id}</span></div>
            <div>Статус в БД: <span className="text-[#F7F8FA] font-medium">{ORDER_STATUS_LABEL[order.status]}</span></div>
            <div>Сумма: <span className="font-mono tabular-nums text-[#F7F8FA]">{formatRub(order.totalRub)}</span></div>
            {receipt && (
              <div className="text-xs text-[#8A8F96]">
                Чек НПД: {receipt.status === 'issued' ? `выдан №${receipt.receiptNumber}` : receipt.status === 'error' ? receipt.errorText : 'ожидает формирования'}
              </div>
            )}
          </div>
        )}

        {paymentNote && (
          <p className="text-xs text-[#BFC3C8] bg-[#121214] border border-[#2C2F35] rounded-lg px-4 py-3 leading-relaxed">
            {paymentNote}
          </p>
        )}

        {paymentUrl && !isPaid && (
          <a
            href={paymentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex chrome-btn-primary px-6 py-3 rounded-lg text-sm font-semibold"
          >
            Перейти к оплате Robokassa
          </a>
        )}

        {order && order.downloadTokens.length > 0 && (
          <div className="pt-4 border-t border-[#1E2024] text-left space-y-2">
            <div className="text-xs text-[#8A8F96]">Ссылки автовыдачи:</div>
            {order.downloadTokens.map((dt) => (
              <a
                key={dt.token}
                href={`/api/download/${dt.token}`}
                className="flex items-center justify-between px-4 py-3 rounded-lg chrome-btn-ghost text-sm"
              >
                <span className="truncate">{dt.fileName}</span>
                <Download size={16} />
              </a>
            ))}
          </div>
        )}

        {isPaid && order && order.status !== 'confirmed' && (
          <div className="pt-4 border-t border-[#1E2024] space-y-3 text-left">
            <button onClick={confirmReceipt} className="w-full chrome-btn-primary py-2.5 rounded-lg text-xs font-semibold cursor-pointer">
              Подтвердить получение
            </button>
            <div className="flex gap-2">
              <input
                value={disputeText}
                onChange={(e) => setDisputeText(e.target.value)}
                placeholder="Причина спора / претензии…"
                className="flex-1 px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs text-[#F7F8FA]"
              />
              <button onClick={openDispute} className="chrome-btn-ghost px-3 py-2 rounded-lg text-xs cursor-pointer">
                Открыть спор
              </button>
            </div>
          </div>
        )}

        {msg && <p className="text-xs text-[#F7F8FA]">{msg}</p>}

        <div className="pt-4 flex flex-wrap justify-center gap-3">
          <button onClick={() => onNavigate('/profile')} className="chrome-btn-ghost px-5 py-2.5 rounded-lg text-xs cursor-pointer">
            Мои заказы
          </button>
          <button onClick={() => onNavigate('/catalog')} className="chrome-btn-ghost px-5 py-2.5 rounded-lg text-xs cursor-pointer">
            В каталог
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// PROFILE VIEW
// ============================================================
export function ProfileView({
  favorites,
  products,
  onSelectProduct,
  onToggleFavorite,
  onNavigate,
}: {
  favorites: number[];
  products: PublicProduct[];
  onSelectProduct: (id: number) => void;
  onToggleFavorite: (id: number) => void;
  onNavigate: (path: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [user, setUser] = useState<AppUser | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tasks, setTasks] = useState<ServiceTask[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tab, setTab] = useState<'orders' | 'digital' | 'services' | 'favorites' | 'notifications' | 'tickets'>('orders');
  const [linkToken, setLinkToken] = useState<{ token: string; expiresAt: string } | null>(null);
  const [searched, setSearched] = useState(false);

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/buyer/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    const data = await res.json();
    setSearched(true);
    if (res.ok) {
      setUser(data.user);
      setOrders(data.orders || []);
      setTasks(data.serviceTasks || []);
      setTickets(data.tickets || []);
      setNotifications(data.notifications || []);
    }
  }

  async function requestTelegramLink() {
    if (!user?.email) return;
    const res = await fetch('/api/telegram/link-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email }),
    });
    if (res.ok) {
      setLinkToken(await res.json());
    }
  }

  const favProducts = products.filter((p) => favorites.includes(p.id));
  const digitalDownloads = orders.flatMap((o) => o.downloadTokens.map((dt) => ({ ...dt, orderId: o.id })));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F8FA]">Личный кабинет</h1>
          <p className="text-sm text-[#8A8F96] mt-1">Заказы, цифровые файлы, услуги, избранное и привязка Telegram.</p>
        </div>
        <form onSubmit={lookup} className="flex gap-2 w-full md:w-auto">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Email или Telegram ID"
            className="flex-1 md:w-64 px-3.5 py-2 rounded-lg bg-[#101010] border border-[#2C2F35] text-sm text-[#F7F8FA]"
          />
          <button type="submit" className="chrome-btn-primary px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer">
            Найти
          </button>
        </form>
      </div>

      {user && (
        <div className="glass-panel rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-lg font-semibold text-[#F7F8FA]">{user.name}</div>
            <div className="text-xs text-[#8A8F96] mt-1 font-mono tabular-nums">
              ID #{user.id} · {user.email} · {user.telegramId ? `TG ${user.telegramId}` : 'Telegram не привязан'} · {formatDateTime(user.createdAt)}
            </div>
          </div>
          <button
            onClick={requestTelegramLink}
            className="chrome-btn-ghost px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Link2 size={14} /> Привязать Telegram
          </button>
        </div>
      )}

      {linkToken && (
        <div className="glass-panel rounded-xl p-4 text-xs text-[#BFC3C8]">
          Одноразовый код привязки (10 минут):{' '}
          <span className="font-mono text-[#F7F8FA] select-all">{linkToken.token}</span>
        </div>
      )}

      {searched && !user && (
        <p className="text-sm text-[#8A8F96]">Покупатель с такими данными не найден. Профиль создаётся автоматически при первом заказе.</p>
      )}

      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        {[
          { id: 'orders', label: `Заказы (${orders.length})` },
          { id: 'digital', label: `Цифровые товары (${digitalDownloads.length})` },
          { id: 'services', label: `Услуги (${tasks.length})` },
          { id: 'favorites', label: `Избранное (${favProducts.length})` },
          { id: 'notifications', label: `Уведомления (${notifications.length})` },
          { id: 'tickets', label: `Поддержка (${tickets.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id ? 'bg-[#E5E7EB] text-[#050505]' : 'bg-[#121214] text-[#BFC3C8] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'favorites' && (
        favProducts.length === 0 ? (
          <p className="text-sm text-[#8A8F96]">Список избранного пуст.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {favProducts.map((p) => (
              <div key={p.id} className="glass-panel rounded-xl p-4 flex flex-col gap-3">
                <button onClick={() => onSelectProduct(p.id)} className="aspect-[4/3] rounded-lg overflow-hidden cursor-pointer">
                  <ProductCardImage src={p.imageUrl} alt={p.title} />
                </button>
                <div className="text-sm font-semibold text-[#F7F8FA]">{p.title}</div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm text-[#E5E7EB]">{formatRub(p.priceRub)}</span>
                  <button onClick={() => onToggleFavorite(p.id)} className="text-xs text-[#8A8F96] hover:text-white cursor-pointer">
                    Убрать
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'orders' && (
        orders.length === 0 ? (
          <p className="text-sm text-[#8A8F96]">Заказов пока нет.</p>
        ) : (
          <div className="space-y-3">
            {orders.map((o) => (
              <div key={o.id} className="glass-panel rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-[#F7F8FA]">Заказ #{o.id} · {ORDER_STATUS_LABEL[o.status]}</div>
                  <div className="text-xs text-[#8A8F96] mt-1 font-mono">{formatDateTime(o.createdAt)} · {o.paymentMethod}</div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono font-semibold text-[#F7F8FA]">{formatRub(o.totalRub)}</span>
                  <button onClick={() => onNavigate(`/robokassa/success?order=${o.id}`)} className="chrome-btn-ghost px-3 py-1.5 rounded-lg text-xs cursor-pointer">
                    Открыть
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'digital' && (
        digitalDownloads.length === 0 ? (
          <p className="text-sm text-[#8A8F96]">Выданных цифровых файлов пока нет.</p>
        ) : (
          <div className="space-y-3">
            {digitalDownloads.map((dt) => (
              <a
                key={dt.token}
                href={`/api/download/${dt.token}`}
                className="glass-panel rounded-xl p-4 flex items-center justify-between hover:border-[#55585D]"
              >
                <div>
                  <div className="text-sm font-medium text-[#F7F8FA]">{dt.fileName}</div>
                  <div className="text-xs text-[#8A8F96] font-mono">Заказ #{dt.orderId} · до {formatDateTime(dt.expiresAt)}</div>
                </div>
                <Download size={16} className="text-[#E5E7EB]" />
              </a>
            ))}
          </div>
        )
      )}

      {tab === 'services' && (
        tasks.length === 0 ? (
          <p className="text-sm text-[#8A8F96]">Активных задач по услугам пока нет.</p>
        ) : (
          <div className="space-y-3">
            {tasks.map((t) => (
              <div key={t.id} className="glass-panel rounded-xl p-5 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-[#F7F8FA]">{t.serviceTitle}</span>
                  <span className="text-xs text-[#E5E7EB]">{SERVICE_TASK_STATUS_LABEL[t.status]}</span>
                </div>
                <p className="text-xs text-[#8A8F96]">Ожидайте, продавец ответит. Заказ #{t.orderId}</p>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'notifications' && (
        notifications.length === 0 ? (
          <p className="text-sm text-[#8A8F96]">Уведомлений пока нет.</p>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <div key={n.id} className="glass-panel rounded-xl p-4">
                <div className="text-sm font-medium text-[#F7F8FA]">{n.title}</div>
                <p className="text-xs text-[#BFC3C8] mt-1">{n.body}</p>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'tickets' && (
        tickets.length === 0 ? (
          <p className="text-sm text-[#8A8F96]">Обращений в поддержку нет.</p>
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => (
              <div key={t.id} className="glass-panel rounded-xl p-4">
                <div className="flex justify-between text-sm">
                  <span className="font-medium text-[#F7F8FA]">#{t.id} {t.subject}</span>
                  <span className="text-xs text-[#BFC3C8]">{TICKET_STATUS_LABEL[t.status]}</span>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}

// ============================================================
// SUPPORT VIEW
// ============================================================
export function SupportView() {
  const [buyerName, setBuyerName] = useState('');
  const [buyerContact, setBuyerContact] = useState('');
  const [orderId, setOrderId] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [feedback, setFeedback] = useState('');
  const [lookupContact, setLookupContact] = useState('');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  async function submitTicket(e: React.FormEvent) {
    e.preventDefault();
    setFeedback('');
    const form = new FormData();
    form.append('buyerName', buyerName);
    form.append('buyerContact', buyerContact);
    if (orderId) form.append('orderId', orderId);
    form.append('subject', subject);
    form.append('message', message);
    if (file) form.append('attachment', file);

    const res = await fetch('/api/support/tickets', { method: 'POST', body: form });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || 'Не удалось отправить обращение.');
    } else {
      setFeedback(`Обращение #${data.ticket.id} зарегистрировано.`);
      setLookupContact(buyerContact);
      setSubject('');
      setMessage('');
      setFile(null);
      loadTickets(buyerContact);
    }
  }

  async function loadTickets(contactVal: string) {
    if (!contactVal.trim()) return;
    const res = await fetch(`/api/support/tickets?contact=${encodeURIComponent(contactVal.trim())}`);
    if (res.ok) {
      const data = await res.json();
      setTickets(data.tickets || []);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 glass-panel rounded-2xl p-6 sm:p-8 space-y-5">
        <h1 className="font-display text-2xl font-semibold text-[#F7F8FA]">Поддержка</h1>
        <p className="text-sm text-[#8A8F96]">Обращения поступают напрямую владельцу в панель управления.</p>
        <form onSubmit={submitTicket} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <input required placeholder="Ваше имя" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} className="px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm text-[#F7F8FA]" />
            <input required placeholder="Email или Telegram" value={buyerContact} onChange={(e) => setBuyerContact(e.target.value)} className="px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm text-[#F7F8FA]" />
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <input placeholder="Номер заказа (необяз.)" value={orderId} onChange={(e) => setOrderId(e.target.value.replace(/\D/g, ''))} className="px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm font-mono text-[#F7F8FA]" />
            <input required placeholder="Тема обращения" value={subject} onChange={(e) => setSubject(e.target.value)} className="sm:col-span-2 px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm text-[#F7F8FA]" />
          </div>
          <textarea required rows={4} placeholder="Подробно опишите вопрос…" value={message} onChange={(e) => setMessage(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm text-[#F7F8FA]" />
          <label className="inline-flex items-center gap-2 text-xs text-[#BFC3C8] cursor-pointer">
            <Upload size={14} />
            <span>{file ? file.name : 'Прикрепить файл (необязательно)'}</span>
            <input type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
          {feedback && <p className="text-xs text-[#F7F8FA]">{feedback}</p>}
          <button type="submit" className="chrome-btn-primary px-6 py-2.5 rounded-lg text-sm font-semibold cursor-pointer">
            Отправить обращение
          </button>
        </form>
      </div>

      <aside className="lg:col-span-5 glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#F7F8FA]">История обращений</h2>
        <div className="flex gap-2">
          <input
            value={lookupContact}
            onChange={(e) => setLookupContact(e.target.value)}
            placeholder="Ваш Email или Telegram"
            className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs text-[#F7F8FA]"
          />
          <button onClick={() => loadTickets(lookupContact)} className="chrome-btn-ghost px-3 py-2 rounded-lg text-xs cursor-pointer">
            Показать
          </button>
        </div>
        {tickets.length === 0 ? (
          <p className="text-xs text-[#8A8F96]">Обращений не найдено.</p>
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => (
              <div key={t.id} className="p-3.5 rounded-xl bg-[#0D0D0F] border border-[#25272C] space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[#F7F8FA]">#{t.id} {t.subject}</span>
                  <span className="text-[#BFC3C8]">{TICKET_STATUS_LABEL[t.status]}</span>
                </div>
                {t.messages.map((m, i) => (
                  <p key={i} className="text-xs text-[#BFC3C8]">
                    <span className="text-[#8A8F96]">{m.sender === 'admin' ? 'Продавец:' : 'Вы:'}</span> {m.text}
                  </p>
                ))}
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}

// ============================================================
// LEGAL VIEW (9 Mandatory Pages, accessible without auth)
// ============================================================
export function LegalView({
  legalPages,
  activeSlug,
  settings,
  onSelectSlug,
}: {
  legalPages: LegalPage[];
  activeSlug: string;
  settings: StoreSettings;
  onSelectSlug: (slug: string) => void;
}) {
  const page = legalPages.find((p) => p.slug === activeSlug) || legalPages[0];
  if (!page) return null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid lg:grid-cols-12 gap-8 items-start">
      <aside className="lg:col-span-4 glass-panel rounded-2xl p-4 space-y-1">
        <div className="px-3 py-2 text-xs text-[#8A8F96] flex items-center gap-2">
          <FileText size={14} /> Правовые документы
        </div>
        {legalPages.map((p) => (
          <button
            key={p.slug}
            onClick={() => onSelectSlug(p.slug)}
            className={`w-full text-left px-3 py-2.5 rounded-lg text-xs cursor-pointer transition-colors ${
              p.slug === page.slug
                ? 'bg-[#E5E7EB] text-[#050505] font-semibold'
                : 'text-[#BFC3C8] hover:bg-[#19191B] hover:text-white'
            }`}
          >
            {p.title}
          </button>
        ))}
      </aside>

      <article className="lg:col-span-8 glass-panel rounded-2xl p-7 sm:p-10 space-y-6">
        <div className="border-b border-[#1E2024] pb-5">
          <div className="flex items-center gap-2 text-xs text-[#8A8F96] mb-2">
            <Shield size={14} /> Открытый доступ без авторизации
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#F7F8FA]">{page.title}</h1>
        </div>

        {page.sections.map((sec, idx) => (
          <section key={idx} className="space-y-2.5">
            <h2 className="text-base font-semibold text-[#E5E7EB]">{sec.heading}</h2>
            {sec.paragraphs.map((para, pIdx) => (
              <p key={pIdx} className="text-sm text-[#BFC3C8] leading-relaxed">{para}</p>
            ))}
          </section>
        ))}

        {page.slug === 'contacts' && (
          <section className="pt-5 border-t border-[#1E2024] space-y-2 text-sm text-[#BFC3C8]">
            <div>Статус: <span className="text-[#F7F8FA]">Самозанятый (НПД)</span></div>
            <div>ФИО: <span className="text-[#F7F8FA]">{settings.sellerFullName || 'Не заполнено владельцем в настройках'}</span></div>
            <div>ИНН: <span className="font-mono text-[#F7F8FA]">{settings.sellerInn || 'Не заполнено'}</span></div>
            <div>Email: <span className="text-[#F7F8FA]">{settings.sellerEmail || 'Не заполнено'}</span></div>
            <div>Telegram: <span className="text-[#F7F8FA]">{settings.sellerTelegram || 'Не заполнено'}</span></div>
          </section>
        )}
      </article>
    </div>
  );
}
