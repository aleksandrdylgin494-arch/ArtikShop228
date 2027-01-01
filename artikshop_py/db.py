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


async def create_login_token(
    conn: asyncpg.Connection,
    user_id: int,
    ttl_minutes: int = 15,
) -> str:
    """One-time web-login token (used by the bot deep-link)."""
    import secrets as _secrets

    token = _secrets.token_urlsafe(32)
    await conn.execute(
        """
        INSERT INTO web_login_tokens (token, user_id, expires_at)
        VALUES ($1, $2, NOW() + ($3 || ' minutes')::interval)
        """,
        token,
        user_id,
        str(ttl_minutes),
    )
    return token


async def consume_login_token(conn: asyncpg.Connection, token: str) -> int | None:
    row = await conn.fetchrow(
        "SELECT user_id FROM web_login_tokens WHERE token = $1 AND expires_at > NOW()",
        token,
    )
    if not row:
        return None
    await conn.execute("DELETE FROM web_login_tokens WHERE token = $1", token)
    return row["user_id"]


async def get_or_create_telegram_user(
    conn: asyncpg.Connection,
    telegram_id: int,
    username: str | None = None,
    name: str | None = None,
) -> int:
    return await conn.fetchval(
        """
        INSERT INTO users (telegram_id, telegram_username, name, accepted_terms_at)
        VALUES ($1, $2, COALESCE($3, 'Пользователь'), NOW())
        ON CONFLICT (telegram_id) DO UPDATE
            SET telegram_username = COALESCE(EXCLUDED.telegram_username, users.telegram_username)
        RETURNING id
        """,
        telegram_id,
        username,
        name,
    )
