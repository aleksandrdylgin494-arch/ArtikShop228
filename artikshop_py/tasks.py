"""APScheduler background jobs: auto-confirm delivered orders and purge expired tokens."""
import os

from apscheduler.schedulers.asyncio import AsyncIOScheduler

from db import get_pool, write_audit

AUTO_CONFIRM_DAYS = int(os.environ.get("AUTO_CONFIRM_DAYS", "7") or 7)
scheduler = AsyncIOScheduler()


async def cleanup_expired_link_tokens() -> None:
    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute("DELETE FROM telegram_link_tokens WHERE expires_at < NOW()")


async def auto_confirm_old_orders() -> None:
    pool = await get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            UPDATE orders
            SET status = 'confirmed', confirmed_at = NOW(), updated_at = NOW()
            WHERE status = 'delivered'
              AND confirmed_at IS NULL
              AND updated_at < NOW() - ($1 || ' days')::interval
            RETURNING id
            """,
            str(AUTO_CONFIRM_DAYS),
        )
        for row in rows:
            await write_audit(
                conn,
                "scheduler",
                "system",
                "order_auto_confirmed",
                f"order:{row['id']}",
                f"Автоподтверждение получения через {AUTO_CONFIRM_DAYS} дн.",
            )


def start_scheduler() -> None:
    if scheduler.running:
        return
    scheduler.add_job(cleanup_expired_link_tokens, "interval", minutes=15, id="cleanup_link_tokens", replace_existing=True)
    scheduler.add_job(auto_confirm_old_orders, "interval", hours=6, id="auto_confirm_orders", replace_existing=True)
    scheduler.start()


def stop_scheduler() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
