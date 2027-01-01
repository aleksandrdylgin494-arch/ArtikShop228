"""ARTIKSHOP Telegram Bot (aiogram 3.x) — separate systemd process (bot.py).

Меню: «Открыть магазин» (Mini App), «Мои объявления», «Чаты», «Поддержка»,
«⚙️ Админка» (только для владельца). Также рассылает уведомления сайта в Telegram.
"""
import asyncio
import os
from contextlib import suppress

from aiogram import Bot, Dispatcher, F, types
from aiogram.filters import CommandStart
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo
from dotenv import load_dotenv

from billing import fulfill_service_order
from db import (
    add_notification,
    close_db,
    consume_login_token,  # noqa: F401 (kept for symmetry / deep-link tokens)
    create_login_token,
    get_or_create_telegram_user,
    get_pool,
    init_db,
)
from receipts import register_receipt_for_order

load_dotenv()

BOT_TOKEN = os.environ.get("BOT_TOKEN", "")
SITE_URL = os.environ.get("SITE_URL", "https://artikshop.ru")
ADMIN_ID = int(os.environ.get("ADMIN_TELEGRAM_ID", "0") or 0)
CHANNEL_URL = os.environ.get("CHANNEL_URL", "")
REQUIRE_SUB = os.environ.get("REQUIRE_CHANNEL_SUB", "0") == "1"

bot = Bot(token=BOT_TOKEN)
dp = Dispatcher()


async def _login_url(tg_id: int) -> str:
    pool = await get_pool()
    async with pool.acquire() as conn:
        user = await conn.fetchrow("SELECT id FROM users WHERE telegram_id = $1", tg_id)
        if not user:
            return f"{SITE_URL}/"
        token = await create_login_token(conn, user["id"])
    return f"{SITE_URL}/auth/tg?token={token}"


def build_main_menu(tg_id: int, login_url: str) -> InlineKeyboardMarkup:
    rows = [
        [InlineKeyboardButton(text="🛍 Открыть магазин", web_app=WebAppInfo(url=SITE_URL))],
        [InlineKeyboardButton(text="🔑 Войти на сайт", url=login_url)],
        [
            InlineKeyboardButton(text="📦 Мои объявления", callback_data="my_ads"),
            InlineKeyboardButton(text="💬 Чаты", callback_data="my_chats"),
        ],
        [
            InlineKeyboardButton(text="🆘 Поддержка", url=f"{SITE_URL}/support"),
            InlineKeyboardButton(text="🏠 Продать", url=f"{SITE_URL}/sell"),
        ],
    ]
    if CHANNEL_URL:
        rows.append([InlineKeyboardButton(text="📢 Канал", url=CHANNEL_URL)])
    if tg_id == ADMIN_ID:
        rows.append([InlineKeyboardButton(text="⚙️ Админка", web_app=WebAppInfo(url=f"{SITE_URL}/admin"))])
    return InlineKeyboardMarkup(inline_keyboard=rows)


async def is_subscribed(tg_id: int) -> bool:
    if not REQUIRE_SUB or tg_id == ADMIN_ID or not CHANNEL_URL:
        return True
    username = CHANNEL_URL.rstrip("/").split("/")[-1]
    chat_ref = username if username.startswith("@") else f"@{username}"
    try:
        member = await bot.get_chat_member(chat_id=chat_ref, user_id=tg_id)
        return member.status in ("creator", "administrator", "member")
    except Exception:
        return False


@dp.message(CommandStart())
async def cmd_start(message: types.Message) -> None:
    tg_id = message.from_user.id
    pooled = await get_pool()
    async with pooled.acquire() as conn:
        user_id = await get_or_create_telegram_user(
            conn, tg_id, message.from_user.username, message.from_user.full_name
        )
        user = await conn.fetchrow("SELECT * FROM users WHERE id = $1", user_id)
        if user["is_banned"]:
            await message.answer("Доступ ограничен.")
            return

    if not await is_subscribed(tg_id):
        kb = InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="📢 Подписаться", url=CHANNEL_URL)],
                [InlineKeyboardButton(text="✅ Проверить", callback_data="check_sub")],
            ]
        )
        await message.answer("Подпишитесь на канал, чтобы продолжить:", reply_markup=kb)
        return

    login_url = await _login_url(tg_id)
    await message.answer(
        "ARTIKSHOP — доска объявлений и каталог игр.\nВыберите раздел:",
        reply_markup=build_main_menu(tg_id, login_url),
    )


@dp.callback_query(F.data == "check_sub")
async def on_check_sub(call: types.CallbackQuery) -> None:
    if await is_subscribed(call.from_user.id):
        login_url = await _login_url(call.from_user.id)
        await call.message.edit_text("Подписка подтверждена.", reply_markup=build_main_menu(call.from_user.id, login_url))
    else:
        await call.answer("Подписка пока не найдена.", show_alert=True)


@dp.callback_query(F.data == "my_ads")
async def on_my_ads(call: types.CallbackQuery) -> None:
    pool = await get_pool()
    async with pool.acquire() as conn:
        user = await conn.fetchrow("SELECT id FROM users WHERE telegram_id = $1", call.from_user.id)
        if not user:
            await call.message.answer("Аккаунт не найден. Откройте /start.")
            return
        rows = await conn.fetch(
            "SELECT id, title, price_rub, status FROM ads WHERE seller_id = $1 ORDER BY id DESC LIMIT 10",
            user["id"],
        )
    if not rows:
        await call.message.answer(f"У вас пока нет объявлений. Создать: {SITE_URL}/sell")
        return
    status_map = {
        "draft": "черновик", "moderation": "на модерации", "active": "активно",
        "rejected": "отклонено", "sold": "продано", "archived": "в архиве",
    }
    lines = [f"• #{r['id']} {r['title']} — {r['price_rub']} ₽ ({status_map.get(r['status'], r['status'])})" for r in rows]
    await call.message.answer("Ваши объявления:\n" + "\n".join(lines))


@dp.callback_query(F.data == "my_chats")
async def on_my_chats(call: types.CallbackQuery) -> None:
    pool = await get_pool()
    async with pool.acquire() as conn:
        user = await conn.fetchrow("SELECT id FROM users WHERE telegram_id = $1", call.from_user.id)
        if not user:
            await call.message.answer("Аккаунт не найден. Откройте /start.")
            return
        rows = await conn.fetch(
            """
            SELECT c.id, a.title AS ad_title,
                   (SELECT COUNT(*) FROM messages WHERE chat_id = c.id AND sender_id <> $1 AND is_read = FALSE) AS unread
            FROM chats c LEFT JOIN ads a ON a.id = c.ad_id
            WHERE c.buyer_id = $1 OR c.seller_id = $1
            ORDER BY c.last_message_at DESC LIMIT 10
            """,
            user["id"],
        )
    if not rows:
        await call.message.answer("У вас пока нет чатов.")
        return
    lines = [f"• Чат #{r['id']} — {r['ad_title'] or 'объявление'} ({r['unread']} новых)" for r in rows]
    await call.message.answer(
        "Ваши чаты:\n" + "\n".join(lines) + f"\nОткрыть: {SITE_URL}/chats",
    )


@dp.pre_checkout_query()
async def on_pre_checkout(query: types.PreCheckoutQuery) -> None:
    await query.answer(ok=True)


@dp.message(F.successful_payment)
async def on_stars_payment(message: types.Message) -> None:
    sp = message.successful_payment
    if not sp:
        return
    payload = sp.invoice_payload or ""
    charge_id = sp.telegram_payment_charge_id
    if payload.startswith("svc:"):
        await _handle_service_stars(message, int(payload.split(":")[1]), charge_id, sp.total_amount)
    elif payload.startswith("order:"):
        await _handle_order_stars(message, int(payload.split(":")[1]), charge_id, sp.total_amount)


async def _handle_service_stars(message: types.Message, order_id: int, charge_id: str, stars: int) -> None:
    pool = await get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            if await conn.fetchval("SELECT id FROM payments WHERE external_charge_id = $1", charge_id):
                return
            so = await conn.fetchrow("SELECT * FROM service_orders WHERE order_id = $1 FOR UPDATE", order_id)
            order = await conn.fetchrow("SELECT * FROM orders WHERE id = $1 FOR UPDATE", order_id)
            if not so or not order:
                return
            await conn.execute("UPDATE orders SET status = 'paid', updated_at = NOW() WHERE id = $1", order_id)
            await conn.execute(
                "INSERT INTO payments (order_id, provider, external_charge_id, amount_stars, status, verified_signature) VALUES ($1,'stars',$2,$3,'success',TRUE)",
                order_id, charge_id, stars,
            )
            await register_receipt_for_order(conn, order_id, order["total_rub"], f"Услуги платформы #{order_id}")
            await conn.execute("UPDATE service_orders SET provider = 'stars', external_charge_id = $2 WHERE id = $1", so["id"], charge_id)
            await fulfill_service_order(conn, so)
            await add_notification(conn, "admin", "service_paid", f"Оплата услуги #{so['id']}", f"{stars} XTR")
    await message.answer("Оплата услуг платформы подтверждена. Объявление отправлено на модерацию.")
    if ADMIN_ID:
        with suppress(Exception):
            await bot.send_message(ADMIN_ID, f"Оплата услуги {stars} XTR (order #{order_id})")


async def _handle_order_stars(message: types.Message, order_id: int, charge_id: str, stars: int) -> None:
    import secrets

    pool = await get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            if await conn.fetchval("SELECT id FROM payments WHERE external_charge_id = $1", charge_id):
                return
            order = await conn.fetchrow("SELECT * FROM orders WHERE id = $1 FOR UPDATE", order_id)
            if not order:
                return
            await conn.execute("UPDATE orders SET status = 'paid', updated_at = NOW() WHERE id = $1", order_id)
            await conn.execute(
                "INSERT INTO payments (order_id, provider, external_charge_id, amount_stars, status, verified_signature) VALUES ($1,'stars',$2,$3,'success',TRUE)",
                order_id, charge_id, stars,
            )
            await register_receipt_for_order(conn, order_id, order["total_rub"], f"Заказ Stars #{order_id}")
            items = await conn.fetch("SELECT * FROM order_items WHERE order_id = $1", order_id)
            for item in items:
                if item["item_type"] == "product":
                    prod = await conn.fetchrow("SELECT digital_file_id FROM products WHERE id = $1", item["ref_id"])
                    if prod and prod["digital_file_id"]:
                        token = secrets.token_urlsafe(32)
                        await conn.execute(
                            "INSERT INTO download_tokens (token, order_id, user_id, file_id, expires_at) VALUES ($1,$2,$3,$4,NOW() + INTERVAL '72 hours')",
                            token, order_id, order["user_id"], prod["digital_file_id"],
                        )
                        await message.answer(f"Ссылка для скачивания: {SITE_URL}/download/{token}")
                else:
                    await conn.execute(
                        "INSERT INTO service_tasks (order_id, service_id, buyer_user_id, status, brief) VALUES ($1,$2,$3,'new',$4)",
                        order_id, item["ref_id"], order["user_id"], order["comment"],
                    )
            await add_notification(conn, "admin", "stars_payment", f"Оплата Stars #{order_id}", f"Получено {stars} XTR.")


async def notify_loop() -> None:
    """Периодически рассылает уведомления сайта в Telegram и помечает их прочитанными."""
    while True:
        try:
            pool = await get_pool()
            async with pool.acquire() as conn:
                rows = await conn.fetch(
                    """
                    SELECT n.id, n.audience, n.user_id, n.title, n.body, u.telegram_id
                    FROM notifications n
                    LEFT JOIN users u ON u.id = n.user_id
                    WHERE n.is_read = FALSE AND (n.audience = 'admin' OR u.telegram_id IS NOT NULL)
                    ORDER BY n.id ASC LIMIT 50
                    """
                )
                for n in rows:
                    target = ADMIN_ID if n["audience"] == "admin" else n["telegram_id"]
                    if target:
                        with suppress(Exception):
                            await bot.send_message(target, f"{n['title']}\n{n['body']}")
                    await conn.execute("UPDATE notifications SET is_read = TRUE WHERE id = $1", n["id"])
        except Exception:
            pass
        await asyncio.sleep(20)


async def main() -> None:
    if not BOT_TOKEN:
        raise RuntimeError("BOT_TOKEN не задан в .env")
    await init_db()
    task = asyncio.create_task(notify_loop())
    try:
        await dp.start_polling(bot)
    finally:
        task.cancel()
        await close_db()


if __name__ == "__main__":
    asyncio.run(main())
