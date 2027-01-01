"""Shared billing helpers for platform service orders (used by web app and bot)."""
import os
from decimal import Decimal

import asyncpg

from db import add_notification


async def fulfill_service_order(conn: asyncpg.Connection, svc_order) -> None:
    """Активирует оплаченную услугу платформы: размещение / продвижение / подписка / пакет."""
    days = str(svc_order["duration_days"])
    stype = svc_order["service_type"]
    if stype in ("listing", "package") and svc_order["ad_id"]:
        await conn.execute(
            """
            UPDATE ads
            SET status = CASE WHEN status = 'draft' THEN 'moderation' ELSE status END,
                paid_until = GREATEST(COALESCE(paid_until, NOW()), NOW()) + ($2 || ' days')::interval,
                updated_at = NOW()
            WHERE id = $1
            """,
            svc_order["ad_id"],
            days,
        )
    elif stype == "promotion" and svc_order["ad_id"]:
        await conn.execute(
            """
            UPDATE ads
            SET promoted_until = GREATEST(COALESCE(promoted_until, NOW()), NOW()) + ($2 || ' days')::interval,
                updated_at = NOW()
            WHERE id = $1
            """,
            svc_order["ad_id"],
            days,
        )
    elif stype == "subscription":
        await conn.execute("UPDATE users SET is_verified = TRUE WHERE id = $1", svc_order["user_id"])
    await conn.execute(
        """
        UPDATE service_orders
        SET status = 'done', starts_at = COALESCE(starts_at, NOW()),
            ends_at = COALESCE(ends_at, NOW() + ($2 || ' days')::interval), updated_at = NOW()
        WHERE id = $1
        """,
        svc_order["id"],
        days,
    )
    if svc_order["user_id"]:
        await add_notification(
            conn, "buyer", "service_paid",
            "Услуга оплачена",
            f"Услуга «{stype}» активирована. Объявление отправлено на модерацию.",
            svc_order["user_id"],
        )


def stars_amount_for(amount_rub: Decimal) -> int:
    rate = os.environ.get("STARS_RATE_RUB", "1.7")
    try:
        return max(1, int(Decimal(str(amount_rub)) / Decimal(rate)))
    except Exception:
        return max(1, int(amount_rub))
