"""NPD (self-employed) receipts tracking and 2 400 000 RUB annual limit guard."""
import os
from decimal import Decimal

import asyncpg

NPD_ANNUAL_LIMIT = Decimal(os.environ.get("NPD_ANNUAL_LIMIT", "2400000"))


async def get_year_issued_total(conn: asyncpg.Connection) -> Decimal:
    val = await conn.fetchval(
        """
        SELECT COALESCE(SUM(amount_rub), 0)
        FROM receipts
        WHERE status = 'issued'
          AND EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM NOW())
        """
    )
    return Decimal(str(val or 0))


async def register_receipt_for_order(
    conn: asyncpg.Connection,
    order_id: int,
    amount_rub: Decimal,
    item_name: str,
    provider: str = "robochecks_smz",
) -> bool:
    used = await get_year_issued_total(conn)
    if used + amount_rub > NPD_ANNUAL_LIMIT:
        await conn.execute(
            """
            INSERT INTO receipts (order_id, amount_rub, item_name, provider, status, error_text)
            VALUES ($1, $2, $3, $4, 'error', 'Превышение годового лимита НПД 2 400 000 ₽')
            """,
            order_id,
            amount_rub,
            item_name[:200],
            provider,
        )
        return False

    await conn.execute(
        """
        INSERT INTO receipts (order_id, amount_rub, item_name, provider, status)
        VALUES ($1, $2, $3, $4, 'pending')
        """,
        order_id,
        amount_rub,
        item_name[:200],
        provider,
    )
    return True
