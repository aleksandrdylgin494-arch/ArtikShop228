# Чек-лист запуска и проверки ARTIKSHOP (/opt/artikshop)

> Модель проекта: **доска объявлений + каталог игр/товаров** (как Playerok).
> Платформа НЕ держит деньги за товары — покупатель платит продавцу напрямую.
> Платформа зарабатывает только на своих услугах (размещение/продвижение/подписка),
> оплата идёт владельцу через Robokassa (сайт) и Telegram Stars (Mini App).
> Владелец — самозанятый (НПД), чек по каждому платежу за услугу.

1. Перевыпустите `BOT_TOKEN` через `/revoke` в BotFather, пароли Robokassa и пароль PostgreSQL.
2. Обновите код на сервере:
   ```bash
   cd /opt/artikshop
   git pull origin main
   ```
   (или скопируйте содержимое `artikshop_py/` в `/opt/artikshop/`).
3. Создайте/обновите `.env` на основе `.env.example`. Обязательно задайте:
   `DATABASE_URL`, `SITE_URL=https://artikshop.ru`, `BOT_TOKEN`, `BOT_USERNAME`,
   `SESSION_SECRET`, `ROBOKASSA_*`, `ADMIN_LOGIN=artikshop`, `ADMIN_PASSWORD`.
   Вход в админку: логин `artikshop`, пароль `A17qqqqqq@11`, **Telegram-ID и 2FA отключены**
   (`ADMIN_REQUIRE_TELEGRAM=0`, `ADMIN_TOTP_SECRET` пустой).
4. Установите зависимости:
   ```bash
   cd /opt/artikshop
   source venv/bin/activate
   pip install -r requirements.txt
   ```
5. Примените миграции PostgreSQL 16 (по порядку, миграция 002 — аддитивная):
   ```bash
   psql "$DATABASE_URL" -f migrations/001_init.sql
   psql "$DATABASE_URL" -f migrations/002_classifieds.sql
   ```
   Миграция 002 создаёт: `games`, `ads`, `favorites`, `chats`, `messages`, `reports`,
   `web_login_tokens`, `service_orders`, `service_tariffs`; расширяет `users`
   (баланс, рейтинг, бейдж «Проверен», признак продавца) и `reviews` (отзывы по
   объявлениям/продавцам); сидирует тарифы услуг, 19 игр каталога и настройки.
6. Скопируйте systemd-юниты из `deploy/` в `/etc/systemd/system/` и Caddyfile в `/etc/caddy/Caddyfile`:
   ```bash
   systemctl daemon-reload
   systemctl enable --now artikshop
   systemctl enable --now artikshop-bot
   systemctl restart caddy
   ```
7. Перезапустите сервисы после обновления кода/миграций:
   ```bash
   systemctl restart artikshop artikshop-bot
   systemctl status artikshop artikshop-bot --no-pager
   ```
8. Пройдите проверку:
   - Главная `/` — каталог игр (плитки), категории, «Топ и продвигаемые», «От магазина», «Свежие».
   - Вход в `/admin` (логин `artikshop` + пароль, без Telegram-ID/2FA).
   - Вход покупателя `/login` → бот `/start` → «Войти на сайт» (deep-link + одноразовый токен).
   - Продавец: `/sell` → форма объявления → загрузка до 5 фото → превью → оплата услуги
     размещения (Robokassa/Stars) → статус `moderation`.
   - Админка → **Модерация**: одобрить/отклонить с причиной → статус `active`/`rejected`.
   - Админка → **Игры**: загрузка картинок игр (плитки без «битых» ссылок).
   - Админка → **Свои товары** (раздел «От магазина»): CRUD, картинки, публикация.
   - Каталог `/catalog` — поиск, фильтры (категория, игра, цена, автовыдача/проверен/скидка), сортировка.
   - Карточка `/ad/{id}` — галерея, продавец, избранное, жалоба, «Как проходит сделка».
   - Избранное `/favorites`, чаты `/chats` и `/chat/{id}` (покупатель ↔ продавец), отзывы после сделки.
   - Оплата услуг: `/pay/service/{id}?method=robokassa` → Result URL → `OK` → чек НПД
     (контроль лимита 2 400 000 ₽/год); Telegram Stars (XTR) внутри Telegram —
     идемпотентность по `telegram_payment_charge_id`.
   - Админка: платежи за услуги, чеки, жалобы, пользователи (бан/разбан), журнал `audit_logs`.
   - Проверка `/robots.txt` (`Disallow: /admin`) и закрытие `/uploads/`.
