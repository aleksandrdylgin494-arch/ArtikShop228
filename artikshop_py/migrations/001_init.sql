-- ARTIKSHOP PostgreSQL 16 Initial Schema (001_init.sql)
-- Strictly NO demo products, fake reviews, or test users.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    telegram_id BIGINT UNIQUE,
    telegram_username TEXT,
    email TEXT UNIQUE,
    password_hash TEXT,
    name TEXT NOT NULL DEFAULT 'Покупатель',
    accepted_terms_at TIMESTAMPTZ,
    accepted_ip INET,
    is_banned BOOLEAN NOT NULL DEFAULT FALSE,
    ban_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS telegram_link_tokens (
    token TEXT PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
    id BIGSERIAL PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    original_name TEXT NOT NULL,
    stored_path TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes BIGINT NOT NULL,
    visibility TEXT NOT NULL CHECK (visibility IN ('public_image', 'private_digital', 'support_attachment', 'service_result')),
    uploaded_by_login TEXT,
    linked_product_id BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id BIGSERIAL PRIMARY KEY,
    category_id BIGINT REFERENCES categories(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    short_description TEXT NOT NULL DEFAULT '',
    full_description TEXT NOT NULL DEFAULT '',
    price_rub NUMERIC(12, 2) NOT NULL CHECK (price_rub >= 0),
    price_stars INTEGER NOT NULL DEFAULT 0 CHECK (price_stars >= 0),
    image_file_id UUID REFERENCES files(id) ON DELETE SET NULL,
    gallery JSONB NOT NULL DEFAULT '[]'::jsonb,
    digital_file_id UUID REFERENCES files(id) ON DELETE SET NULL,
    whats_included TEXT NOT NULL DEFAULT '',
    delivery_term TEXT NOT NULL DEFAULT 'Мгновенная автовыдача',
    terms TEXT NOT NULL DEFAULT '',
    stock INTEGER,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'hidden')),
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_keys (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    key_payload TEXT NOT NULL,
    is_used BOOLEAN NOT NULL DEFAULT FALSE,
    order_id BIGINT,
    used_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS services (
    id BIGSERIAL PRIMARY KEY,
    category_id BIGINT REFERENCES categories(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    short_description TEXT NOT NULL DEFAULT '',
    full_description TEXT NOT NULL DEFAULT '',
    price_rub NUMERIC(12, 2) NOT NULL CHECK (price_rub >= 0),
    price_stars INTEGER NOT NULL DEFAULT 0 CHECK (price_stars >= 0),
    delivery_term TEXT NOT NULL DEFAULT '',
    examples_text TEXT NOT NULL DEFAULT '',
    accepting_orders BOOLEAN NOT NULL DEFAULT TRUE,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'hidden')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS promocodes (
    id BIGSERIAL PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
    value NUMERIC(12, 2) NOT NULL CHECK (value > 0),
    max_uses INTEGER,
    used_count INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ,
    product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    buyer_name TEXT NOT NULL,
    buyer_email TEXT NOT NULL DEFAULT '',
    buyer_telegram_id BIGINT,
    subtotal_rub NUMERIC(12, 2) NOT NULL,
    discount_rub NUMERIC(12, 2) NOT NULL DEFAULT 0,
    total_rub NUMERIC(12, 2) NOT NULL,
    total_stars INTEGER NOT NULL DEFAULT 0,
    promocode_code TEXT,
    payment_method TEXT NOT NULL CHECK (payment_method IN ('robokassa', 'stars')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
        'pending', 'paid', 'processing', 'waiting', 'in_progress',
        'ready', 'delivered', 'confirmed', 'cancelled', 'refunded', 'dispute'
    )),
    accepted_offer_at TIMESTAMPTZ NOT NULL,
    accepted_ip INET,
    comment TEXT NOT NULL DEFAULT '',
    confirmed_at TIMESTAMPTZ,
    dispute_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    item_type TEXT NOT NULL CHECK (item_type IN ('product', 'service')),
    ref_id BIGINT NOT NULL,
    title TEXT NOT NULL,
    unit_price_rub NUMERIC(12, 2) NOT NULL,
    unit_price_stars INTEGER NOT NULL DEFAULT 0,
    quantity INTEGER NOT NULL CHECK (quantity > 0)
);

CREATE TABLE IF NOT EXISTS download_tokens (
    token TEXT PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    file_id UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    downloaded_at TIMESTAMPTZ,
    download_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('robokassa', 'stars')),
    external_charge_id TEXT UNIQUE,
    amount_rub NUMERIC(12, 2) NOT NULL DEFAULT 0,
    amount_stars INTEGER NOT NULL DEFAULT 0,
    fee_rub NUMERIC(12, 2) NOT NULL DEFAULT 0,
    refund_amount_rub NUMERIC(12, 2) NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('pending', 'success', 'failed', 'cancelled', 'refunded', 'checking')),
    verified_signature BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_logs (
    id BIGSERIAL PRIMARY KEY,
    provider TEXT NOT NULL,
    order_id BIGINT,
    payload JSONB NOT NULL,
    signature_valid BOOLEAN NOT NULL,
    result_text TEXT NOT NULL,
    ip INET,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refunds (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    amount_rub NUMERIC(12, 2) NOT NULL DEFAULT 0,
    amount_stars INTEGER NOT NULL DEFAULT 0,
    provider TEXT NOT NULL CHECK (provider IN ('robokassa', 'stars')),
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected', 'completed')),
    resolution_comment TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS receipts (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    amount_rub NUMERIC(12, 2) NOT NULL,
    item_name TEXT NOT NULL,
    provider TEXT NOT NULL CHECK (provider IN ('robochecks_smz', 'moy_nalog')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'issued', 'error', 'cancelled')),
    receipt_number TEXT,
    error_text TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS service_tasks (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    service_id BIGINT REFERENCES services(id) ON DELETE SET NULL,
    buyer_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN (
        'new', 'waiting', 'in_progress', 'needs_info', 'review', 'done', 'cancelled', 'refunded'
    )),
    brief TEXT NOT NULL DEFAULT '',
    comments JSONB NOT NULL DEFAULT '[]'::jsonb,
    result_file_id UUID REFERENCES files(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    buyer_name TEXT NOT NULL,
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    text TEXT NOT NULL,
    admin_reply TEXT,
    is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
    id BIGSERIAL PRIMARY KEY,
    audience TEXT NOT NULL CHECK (audience IN ('admin', 'buyer')),
    user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_messages (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    buyer_name TEXT NOT NULL,
    buyer_contact TEXT NOT NULL,
    order_id BIGINT REFERENCES orders(id) ON DELETE SET NULL,
    subject TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'open', 'waiting_buyer', 'waiting_admin', 'resolved', 'closed')),
    messages JSONB NOT NULL DEFAULT '[]'::jsonb,
    attachment_file_id UUID REFERENCES files(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS staff_roles (
    code TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    permissions JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS staff (
    id BIGSERIAL PRIMARY KEY,
    login TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    telegram_id BIGINT NOT NULL,
    password_hash TEXT NOT NULL,
    totp_secret TEXT,
    totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    role_code TEXT NOT NULL REFERENCES staff_roles(code),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor TEXT NOT NULL,
    role TEXT NOT NULL,
    action TEXT NOT NULL,
    entity TEXT NOT NULL,
    description TEXT NOT NULL,
    ip INET,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS design_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS broadcasts (
    id BIGSERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    audience TEXT NOT NULL CHECK (audience IN ('all', 'active', 'buyers')),
    message_text TEXT NOT NULL,
    button_text TEXT NOT NULL DEFAULT '',
    button_url TEXT NOT NULL DEFAULT '',
    total_targets INTEGER NOT NULL DEFAULT 0,
    delivered_count INTEGER NOT NULL DEFAULT 0,
    failed_count INTEGER NOT NULL DEFAULT 0,
    blocked_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS broadcast_logs (
    id BIGSERIAL PRIMARY KEY,
    broadcast_id BIGINT NOT NULL REFERENCES broadcasts(id) ON DELETE CASCADE,
    telegram_id BIGINT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('delivered', 'failed', 'blocked')),
    error_text TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed system roles only (no demo products/users/reviews)
INSERT INTO staff_roles (code, title, permissions) VALUES
    ('owner', 'Владелец', '["*"]'::jsonb),
    ('admin', 'Администратор', '["orders","products","services","buyers","support","stats"]'::jsonb),
    ('order_manager', 'Менеджер заказов', '["orders","buyers","support"]'::jsonb),
    ('service_specialist', 'Специалист услуг', '["services","support"]'::jsonb),
    ('support_specialist', 'Специалист поддержки', '["support","buyers"]'::jsonb)
ON CONFLICT (code) DO NOTHING;

-- Seed default store section categories (empty of products until owner adds them)
INSERT INTO categories (slug, name, description, sort_order) VALUES
    ('digital-goods', 'Цифровые товары', 'Файлы, шаблоны и наборы с автовыдачей', 1),
    ('design', 'Дизайн', 'Брендинг, оформление и визуальные системы', 2),
    ('avatars', 'Аватарки', 'Авторские аватарки и оформление профилей', 3),
    ('video-editing', 'Видеомонтаж', 'Монтаж роликов и динамичные тизеры', 4),
    ('websites', 'Создание сайтов', 'Лендинги, магазины и веб-интерфейсы', 5),
    ('telegram-bots', 'Telegram-боты', 'Боты, Mini App и автоматизация', 6),
    ('programming', 'Программирование', 'Скрипты, API и серверные интеграции', 7),
    ('custom-services', 'Индивидуальные услуги', 'Персональные задачи под ключ', 8)
ON CONFLICT (slug) DO NOTHING;

-- Default design settings
INSERT INTO design_settings (key, value) VALUES
    ('brand_name', 'ARTIKSHOP'),
    ('slogan', 'ТВОИ ВОЗМОЖНОСТИ. ТВОЙ ВЫБОР. ТВОЙ СТИЛЬ.'),
    ('hero_title', 'Цифровая точность в чистом хроме'),
    ('hero_description', 'Премиальный цифровой магазин и индивидуальные услуги напрямую от владельца. Официальные чеки НПД и защищённая автовыдача.'),
    ('primary_cta', 'ОТКРЫТЬ КАТАЛОГ'),
    ('secondary_cta', 'НАШИ УСЛУГИ'),
    ('crown_glow', '1'),
    ('shimmer', '1')
ON CONFLICT (key) DO NOTHING;

-- Default store settings (seller details empty until owner fills them)
INSERT INTO settings (key, value) VALUES
    ('seller_full_name', ''),
    ('seller_inn', ''),
    ('seller_email', ''),
    ('seller_telegram', ''),
    ('support_contact', ''),
    ('channel_url', ''),
    ('require_channel_sub', '0'),
    ('auto_confirm_days', '7'),
    ('npd_annual_limit', '2400000'),
    ('notify_sound', '1'),
    ('notify_telegram', '1'),
    ('stars_rate_rub', '1.7')
ON CONFLICT (key) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_services_status ON services(status);
CREATE INDEX IF NOT EXISTS idx_payment_logs_order ON payment_logs(order_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_tasks_status ON service_tasks(status);
