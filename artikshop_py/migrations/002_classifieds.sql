-- ARTIKSHOP 002 — Доска объявлений + каталог игр (Playerok-модель)
-- Миграция аддитивная: существующие таблицы (products/services/orders/...) не ломаются.
-- Платформа НЕ держит деньги за товары: продавец получает оплату напрямую.
-- Платформа продаёт только свои услуги (размещение/продвижение/подписка).

-- ---------------------------------------------------------------------------
-- Игры (плитки каталога). Картинки загружает владелец через админку.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS games (
    id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    image_file_id UUID REFERENCES files(id) ON DELETE SET NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Объявления продавцов
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ads (
    id BIGSERIAL PRIMARY KEY,
    seller_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id BIGINT REFERENCES categories(id) ON DELETE SET NULL,
    game_id BIGINT REFERENCES games(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price_rub NUMERIC(12, 2) NOT NULL CHECK (price_rub >= 0),
    old_price_rub NUMERIC(12, 2),
    city TEXT NOT NULL DEFAULT '',
    delivery_method TEXT NOT NULL DEFAULT '',
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
    images JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_autodelivery BOOLEAN NOT NULL DEFAULT FALSE,
    is_from_store BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN (
        'draft', 'moderation', 'active', 'rejected', 'sold', 'archived'
    )),
    reject_reason TEXT,
    views INTEGER NOT NULL DEFAULT 0,
    promoted_until TIMESTAMPTZ,
    paid_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Избранное
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS favorites (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ad_id BIGINT NOT NULL REFERENCES ads(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, ad_id)
);

-- ---------------------------------------------------------------------------
-- Чаты покупатель <-> продавец
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chats (
    id BIGSERIAL PRIMARY KEY,
    ad_id BIGINT REFERENCES ads(id) ON DELETE SET NULL,
    buyer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    seller_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (ad_id, buyer_id, seller_id)
);

CREATE TABLE IF NOT EXISTS messages (
    id BIGSERIAL PRIMARY KEY,
    chat_id BIGINT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL DEFAULT '',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Жалобы на объявления
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reports (
    id BIGSERIAL PRIMARY KEY,
    ad_id BIGINT REFERENCES ads(id) ON DELETE SET NULL,
    reporter_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_review', 'resolved', 'rejected')),
    resolution TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Одноразовые токены веб-входа по Telegram deep-link
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS web_login_tokens (
    token TEXT PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Платные услуги платформы (НПД). Оплата владельцу через Robokassa/Stars.
-- order_id — ссылка на заказ услуги (создаётся в CORE-таблице "orders").
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS service_orders (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    ad_id BIGINT REFERENCES ads(id) ON DELETE SET NULL,
    service_type TEXT NOT NULL CHECK (service_type IN ('listing', 'promotion', 'subscription', 'package')),
    amount_rub NUMERIC(12, 2) NOT NULL DEFAULT 0,
    amount_stars INTEGER NOT NULL DEFAULT 0,
    duration_days INTEGER NOT NULL DEFAULT 30,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'done', 'cancelled')),
    provider TEXT NOT NULL DEFAULT 'robokassa' CHECK (provider IN ('robokassa', 'stars')),
    external_charge_id TEXT,
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Тарифы услуг (редактируются владельцем в админке)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS service_tariffs (
    type TEXT PRIMARY KEY CHECK (type IN ('listing', 'promotion', 'subscription', 'package')),
    title TEXT NOT NULL,
    price_rub NUMERIC(12, 2) NOT NULL DEFAULT 0,
    price_stars INTEGER NOT NULL DEFAULT 0,
    duration_days INTEGER NOT NULL DEFAULT 30,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Расширение users: баланс, рейтинг, бейдж «Проверен», признак продавца
-- ---------------------------------------------------------------------------
ALTER TABLE users ADD COLUMN IF NOT EXISTS balance_rub NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS rating NUMERIC(3, 2) NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reviews_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_seller BOOLEAN NOT NULL DEFAULT FALSE;

-- ---------------------------------------------------------------------------
-- Расширение reviews: отзывы по объявлениям и продавцам (отзыв только после сделки)
-- ---------------------------------------------------------------------------
ALTER TABLE reviews ALTER COLUMN order_id DROP NOT NULL;
ALTER TABLE reviews ALTER COLUMN product_id DROP NOT NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS ad_id BIGINT REFERENCES ads(id) ON DELETE CASCADE;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS seller_id BIGINT REFERENCES users(id) ON DELETE CASCADE;

-- ---------------------------------------------------------------------------
-- Сиды: тарифы услуг платформы
-- ---------------------------------------------------------------------------
INSERT INTO service_tariffs (type, title, price_rub, price_stars, duration_days) VALUES
    ('listing', 'Размещение объявления', 100.00, 60, 30),
    ('promotion', 'Продвижение VIP/TOP на главной', 30.00, 20, 30),
    ('subscription', 'Подписка продавца (безлимит + бейдж)', 990.00, 590, 30),
    ('package', 'Пакет: 10 размещений', 900.00, 530, 30)
ON CONFLICT (type) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Сиды: каталог игр (картинки загрузит владелец через админку)
-- ---------------------------------------------------------------------------
INSERT INTO games (name, slug, sort_order) VALUES
    ('PUBG Mobile', 'pubg-mobile', 1),
    ('Telegram', 'telegram', 2),
    ('Roblox', 'roblox', 3),
    ('PlayStation', 'playstation', 4),
    ('Fortnite', 'fortnite', 5),
    ('GTA 6', 'gta-6', 6),
    ('Apple', 'apple', 7),
    ('Standoff 2', 'standoff-2', 8),
    ('ChatGPT', 'chatgpt', 9),
    ('Spotify', 'spotify', 10),
    ('Steam', 'steam', 11),
    ('TikTok', 'tiktok', 12),
    ('Brawl Stars', 'brawl-stars', 13),
    ('Genshin Impact', 'genshin-impact', 14),
    ('Claude', 'claude', 15),
    ('OX: Island', 'ox-island', 16),
    ('Mobile Legends', 'mobile-legends', 17),
    ('Nintendo', 'nintendo', 18),
    ('EA Sports FC', 'ea-sports-fc', 19)
ON CONFLICT (slug) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Сиды: настройки цен услуг и лимитов
-- ---------------------------------------------------------------------------
INSERT INTO settings (key, value) VALUES
    ('service_listing_price', '100'),
    ('service_promotion_price', '30'),
    ('service_subscription_price', '990'),
    ('free_listing_quota', '3'),
    ('deal_warning_text', 'ARTIKSHOP — доска объявлений. Платформа не принимает оплату за товары, не является агентом, эскроу или гарантом сделки. Деньги за товар покупатель переводит продавцу напрямую. Проверяйте продавца и соблюдайте чек-лист безопасности.'),
    ('banner_text', 'Разместите объявление и продавайте уже сегодня — 100 ₽ / 30 дней')
ON CONFLICT (key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Индексы
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_ads_status ON ads(status);
CREATE INDEX IF NOT EXISTS idx_ads_seller ON ads(seller_id);
CREATE INDEX IF NOT EXISTS idx_ads_game ON ads(game_id);
CREATE INDEX IF NOT EXISTS idx_ads_category ON ads(category_id);
CREATE INDEX IF NOT EXISTS idx_ads_promoted ON ads(promoted_until DESC);
CREATE INDEX IF NOT EXISTS idx_games_sort ON games(sort_order, id);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_chats_buyer ON chats(buyer_id);
CREATE INDEX IF NOT EXISTS idx_chats_seller ON chats(seller_id);
CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_service_orders_user ON service_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_service_orders_status ON service_orders(status);
