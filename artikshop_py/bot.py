"""ARTIKSHOP Telegram Bot (aiogram 3.x) — separate systemd process (bot.py)."""
import asyncio
import os
import secrets

from aiogram import Bot, Dispatcher, F, types
from aiogram.filters import CommandStart
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo
from dotenv import load_dotenv

from db import add_notification, close_db, get_pool, init_db
from receipts import register_receipt_for_order

load_dotenv()

BOT_TOKEN = os.environ.get("BOT_TOKEN", "")
SITE_URL = os.environ.get("SITE_URL", "https://artikshop.ru")
ADMIN_ID = int(os.environ.get("ADMIN_TELEGRAM_ID", "0") or 0)
CHANNEL_URL = os.environ.get("CHANNEL_URL", "")
REQUIRE_SUB = os.environ.get("REQUIRE_CHANNEL_SUB", "0") == "1"

bot = Bot(token=BOT_TOKEN)
dp = Dispatcher()


def build_main_menu(tg_id: int) -> InlineKeyboardMarkup:
    rows = [
        [InlineKeyboardButton(text="🛍 Открыть магазин", web_app=WebAppInfo(url=SITE_URL))],
        [
            InlineKeyboardButton(text="📦 Мои заказы", callback_data="my_orders"),
            InlineKeyboardButton(text="🆘 Поддержка", callback_data="support"),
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
    args = (message.text or "").split(maxsplit=1)
    payload = args[1].strip() if len(args) > 1 else ""

    pool = await get_pool()
    async with pool.acquire() as conn:
        # Handle deep-link account binding token (10 min one-time)
        if payload.startswith("link_"):
            token = payload[5:]
            row = await conn.fetchrow(
                "SELECT user_id FROM telegram_link_tokens WHERE token = $1 AND expires_at > NOW()",
                token,
            )
            if row:
                await conn.execute(
                    "UPDATE users SET telegram_id = $1, telegram_username = $2 WHERE id = $3",
                    tg_id,
                    message.from_user.username,
                    row["user_id"],
                )
                await conn.execute("DELETE FROM telegram_link_tokens WHERE token = $1", token)
                await message.answer("Telegram успешно привязан к вашему аккаунту ARTIKSHOP.")

        user = await conn.fetchrow("SELECT * FROM users WHERE telegram_id = $1", tg_id)
        if user and user["is_banned"]:
            await message.answer("Доступ ограничен.")
            return

        if not user or not user["accepted_terms_at"]:
            kb = InlineKeyboardMarkup(
                inline_keyboard=[
                    [InlineKeyboardButton(text="✅ Согласен", callback_data="accept_terms")],
                    [
                        InlineKeyboardButton(text="📄 Оферта", url=f"{SITE_URL}/legal/offer"),
                        InlineKeyboardButton(text="Политика ПД", url=f"{SITE_URL}/legal/privacy"),
                    ],
                ]
            )
            await message.answer(
                "Добро пожаловать в ARTIKSHOP.\n"
                "Для доступа к магазину подтвердите согласие с публичной офертой и политикой обработки ПД.",
                reply_markup=kb,
            )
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

    await message.answer("ARTIKSHOP — выберите раздел:", reply_markup=build_main_menu(tg_id))


@dp.callback_query(F.data == "accept_terms")
async def on_accept_terms(call: types.CallbackQuery) -> None:
    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            INSERT INTO users (telegram_id, telegram_username, name, accepted_terms_at)
            VALUES ($1, $2, $3, NOW())
            ON CONFLICT (telegram_id)
            DO UPDATE SET accepted_terms_at = NOW(), telegram_username = EXCLUDED.telegram_username
            """,
            call.from_user.id,
            call.from_user.username,
            call.from_user.full_name,
        )
    await call.message.edit_text(
        "Согласие принято. Добро пожаловать в ARTIKSHOP!",
        reply_markup=build_main_menu(call.from_user.id),
    )


@dp.callback_query(F.data == "check_sub")
async def on_check_sub(call: types.CallbackQuery) -> None:
    if await is_subscribed(call.from_user.id):
        await call.message.edit_text("Подписка подтверждена.", reply_markup=build_main_menu(call.from_user.id))
    else:
        await call.answer("Подписка пока не найдена.", show_alert=True)


@dp.callback_query(F.data == "my_orders")
async def on_my_orders(call: types.CallbackQuery) -> None:
    pool = await get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            "SELECT id, total_rub, status FROM orders WHERE buyer_telegram_id = $1 ORDER BY id DESC LIMIT 10",
            call.from_user.id,
        )
    if not rows:
        await call.message.answer("У вас пока нет заказов.")
        return
    lines = [f"• Заказ #{r['id']} — {r['total_rub']} ₽ ({r['status']})" for r in rows]
    await call.message.answer("Ваши последние заказы:\n" + "\n".join(lines))


@dp.callback_query(F.data == "support")
async def on_support(call: types.CallbackQuery) -> None:
    await call.message.answer(f"Создать обращение в поддержку: {SITE_URL}/support")


@dp.pre_checkout_query()
async def on_pre_checkout(query: types.PreCheckoutQuery) -> None:
    await query.answer(ok=True)


@dp.message(F.successful_payment)
async def on_stars_payment(message: types.Message) -> None:
    sp = message.successful_payment
    if not sp or not sp.invoice_payload.startswith("order:"):
        return
    order_id = int(sp.invoice_payload.split(":")[1])
    charge_id = sp.telegram_payment_charge_id

    pool = await get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            exists = await conn.fetchval("SELECT id FROM payments WHERE external_charge_id = $1", charge_id)
            if exists:
                return
            order = await conn.fetchrow("SELECT * FROM orders WHERE id = $1 FOR UPDATE", order_id)
            if not order:
                return
            await conn.execute("UPDATE orders SET status = 'paid', updated_at = NOW() WHERE id = $1", order_id)
            await conn.execute(
                """
                INSERT INTO payments (order_id, provider, external_charge_id, amount_stars, status, verified_signature)
                VALUES ($1,'stars',$2,$3,'success',TRUE)
                """,
                order_id,
                charge_id,
                sp.total_amount,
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
                            token,
                            order_id,
                            order["user_id"],
                            prod["digital_file_id"],
                        )
                        await message.answer(f"Ссылка для скачивания: {SITE_URL}/download/{token}")
                else:
                    await conn.execute(
                        "INSERT INTO service_tasks (order_id, service_id, buyer_user_id, status, brief) VALUES ($1,$2,$3,'new',$4)",
                        order_id,
                        item["ref_id"],
                        order["user_id"],
                        order["comment"],
                    )
            await add_notification(conn, "admin", "stars_payment", f"Оплата Stars #{order_id}", f"Получено {sp.total_amount} XTR.")

    await message.answer(f"Оплата заказа #{order_id} через Telegram Stars подтверждена.")
    if ADMIN_ID:
        await bot.send_message(ADMIN_ID, f"Новая оплата Stars: заказ #{order_id}, {sp.total_amount} XTR")


async def main() -> None:
    if not BOT_TOKEN:
        raise RuntimeError("BOT_TOKEN не задан в .env")
    await init_db()
    try:
        await dp.start_polling(bot)
    finally:
        await close_db()


if __name__ == "__main__":
    asyncio.run(main())
