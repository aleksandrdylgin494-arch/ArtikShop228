"""Telegram Stars (XTR) invoice link creation and refunds via aiogram 3 Bot API."""
from aiogram import Bot
from aiogram.types import LabeledPrice


async def create_stars_invoice_link(
    bot: Bot,
    order_id: int,
    title: str,
    description: str,
    stars_amount: int,
) -> str:
    return await bot.create_invoice_link(
        title=title[:32],
        description=description[:255],
        payload=f"order:{order_id}",
        provider_token="",
        currency="XTR",
        prices=[LabeledPrice(label=title[:32], amount=int(stars_amount))],
    )


async def refund_star_payment(
    bot: Bot,
    user_telegram_id: int,
    telegram_payment_charge_id: str,
) -> bool:
    return bool(
        await bot.refund_star_payment(
            user_id=user_telegram_id,
            telegram_payment_charge_id=telegram_payment_charge_id,
        )
    )
