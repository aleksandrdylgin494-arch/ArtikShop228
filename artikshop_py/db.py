"""PostgreSQL asyncpg pool and parameterized audit/notification helpers."""
import os
from typing import Any

import asyncpg
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.environ.get("DATABASE_URL", "")
_pool: asyncpg.Pool | None = None


async def init_db() -> asyncpg.Pool:
    global _pool
    if _pool is None:
        if not DATABASE_URL:
            raise RuntimeError("DATABASE_URL не задан в .env")
        _pool = await asyncpg.create_pool(DATABASE_URL, min_size=2, max_size=12)
    return _pool


async def close_db() -> None:
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None


async def get_pool() -> asyncpg.Pool:
    return await init_db()


async def write_audit(
    conn: asyncpg.Connection,
    actor: str,
    role: str,
    action: str,
    entity: str,
    description: str,
    ip: str | None = None,
) -> None:
    await conn.execute(
        """
        INSERT INTO audit_logs (actor, role, action, entity, description, ip)
        VALUES ($1, $2, $3, $4, $5, $6)
        """,
        actor,
        role,
        action,
        entity,
        description,
        ip,
    )


async def add_notification(
    conn: asyncpg.Connection,
    audience: str,
    event_type: str,
    title: str,
    body: str,
    user_id: int | None = None,
) -> None:
    await conn.execute(
        """
        INSERT INTO notifications (audience, user_id, event_type, title, body)
        VALUES ($1, $2, $3, $4, $5)
        """,
        audience,
        user_id,
        event_type,
        title,
        body,
    )


async def fetch_kv(conn: asyncpg.Connection, table: str) -> dict[str, Any]:
    if table not in ("settings", "design_settings"):
        raise ValueError("Invalid KV table")
    rows = await conn.fetch(f"SELECT key, value FROM {table}")
    return {row["key"]: row["value"] for row in rows}
