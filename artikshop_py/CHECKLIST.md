# Чек-лист запуска и проверки ARTIKSHOP (/opt/artikshop)

1. Перевыпустите `BOT_TOKEN` через `/revoke` в BotFather, пароли Robokassa и пароль PostgreSQL.
2. Скопируйте содержимое `artikshop_py/` в `/opt/artikshop/`.
3. Создайте `.env` на основе `.env.example` (задайте `ADMIN_PASSWORD_HASH`, `ADMIN_TOTP_SECRET`, `SESSION_SECRET`).
4. Установите зависимости:
   ```bash
   cd /opt/artikshop
   source venv/bin/activate
   pip install -r requirements.txt
   ```
5. Примените миграцию PostgreSQL 16:
   ```bash
   psql "$DATABASE_URL" -f migrations/001_init.sql
   ```
6. Скопируйте systemd-юниты из `deploy/` в `/etc/systemd/system/` и Caddyfile в `/etc/caddy/Caddyfile`:
   ```bash
   systemctl daemon-reload
   systemctl enable --now artikshop
   systemctl enable --now artikshop-bot
   systemctl restart caddy
   ```
7. Пройдите проверку:
   - Вход в `/admin` (владелец, Telegram ID, пароль bcrypt, 2FA).
   - Создание первого товара (цена, описание, обложка, цифровой файл, галочка «Проверено»).
   - Появление товара в `/catalog` и Telegram Mini App.
   - Корзина → оформление → согласие с офертой → Robokassa (тест) → Result URL → `OK{InvId}` → автовыдача `/download/{token}`.
   - Telegram Stars (XTR) внутри Telegram → проверка идемпотентности по `telegram_payment_charge_id`.
   - Услуга → очередь `service_tasks` → статусы.
   - Подтверждение получения, возврат, чек НПД (контроль лимита 2 400 000 ₽/год), роли, `audit_logs`, бан/разбан, рассылка.
   - Проверка `/robots.txt` (`Disallow: /admin`) и закрытие `/uploads/`.
