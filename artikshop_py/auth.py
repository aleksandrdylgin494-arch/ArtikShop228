"""Authentication: bcrypt passwords, optional pyotp 2FA, signed HttpOnly cookies, brute-force limiter.

Two independent sessions:
  * owner/admin  — cookie ``artik_admin_session`` (login : role : telegram_id : exp : sig)
  * web user     — cookie ``artik_user``          (u : user_id : exp : sig)

Telegram-ID and 2FA checks for the owner panel are OFF by default (ADMIN_REQUIRE_TELEGRAM=0),
as requested by the project owner.
"""
import hashlib
import hmac
import os
import time
from collections import defaultdict

import pyotp
from fastapi import HTTPException, Request, status
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

SESSION_SECRET = os.environ.get("SESSION_SECRET", "")
ADMIN_TELEGRAM_ID = int(os.environ.get("ADMIN_TELEGRAM_ID", "0") or 0)
ADMIN_LOGIN = os.environ.get("ADMIN_LOGIN", "artikshop")
ADMIN_REQUIRE_TELEGRAM = os.environ.get("ADMIN_REQUIRE_TELEGRAM", "0") == "1"

_plain_admin_password = os.environ.get("ADMIN_PASSWORD", "")
ADMIN_PASSWORD_HASH = os.environ.get("ADMIN_PASSWORD_HASH", "") or (
    pwd_context.hash(_plain_admin_password) if _plain_admin_password else ""
)

SESSION_COOKIE = "artik_admin_session"
USER_SESSION_COOKIE = "artik_user"
SESSION_TTL_SECONDS = 8 * 60 * 60
USER_SESSION_TTL_SECONDS = 30 * 24 * 60 * 60

_login_attempts: dict[str, list[float]] = defaultdict(list)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    if not password_hash:
        return False
    try:
        return pwd_context.verify(password, password_hash)
    except Exception:
        return False


def verify_totp(secret: str, code: str) -> bool:
    if not secret:
        return False
    totp = pyotp.TOTP(secret)
    return bool(totp.verify((code or "").strip(), valid_window=1))


def check_rate_limit(ip: str, max_attempts: int = 8, window_sec: int = 300) -> bool:
    now = time.time()
    recent = [t for t in _login_attempts[ip] if now - t < window_sec]
    _login_attempts[ip] = recent
    if len(recent) >= max_attempts:
        return False
    _login_attempts[ip].append(now)
    return True


def _sign(payload: str) -> str:
    if not SESSION_SECRET:
        raise RuntimeError("SESSION_SECRET не задан в .env")
    return hmac.new(SESSION_SECRET.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()


def sign_session(login: str, role: str, telegram_id: int) -> str:
    exp = int(time.time()) + SESSION_TTL_SECONDS
    payload = f"{login}:{role}:{telegram_id}:{exp}"
    return f"{payload}:{_sign(payload)}"


def read_session(request: Request) -> dict | None:
    token = request.cookies.get(SESSION_COOKIE, "")
    if not token or not SESSION_SECRET:
        return None
    parts = token.split(":")
    if len(parts) != 5:
        return None
    login, role, tg_id_str, exp_str, sig = parts
    payload = f"{login}:{role}:{tg_id_str}:{exp_str}"
    if not hmac.compare_digest(_sign(payload), sig):
        return None
    if int(exp_str) < int(time.time()):
        return None
    if ADMIN_REQUIRE_TELEGRAM and ADMIN_TELEGRAM_ID and int(tg_id_str) != ADMIN_TELEGRAM_ID:
        return None
    return {"login": login, "role": role, "telegram_id": int(tg_id_str)}


def require_owner(request: Request) -> dict:
    session = read_session(request)
    if not session or session["role"] != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Доступ только для владельца ARTIKSHOP.")
    return session


# ---------------------------------------------------------------------------
# Web-user session (доска объявлений: избранное, чаты, продажа, жалобы)
# ---------------------------------------------------------------------------
def sign_user_session(user_id: int) -> str:
    exp = int(time.time()) + USER_SESSION_TTL_SECONDS
    payload = f"u:{user_id}:{exp}"
    return f"{payload}:{_sign(payload)}"


def read_user_session(request: Request) -> int | None:
    token = request.cookies.get(USER_SESSION_COOKIE, "")
    if not token or not SESSION_SECRET:
        return None
    parts = token.split(":")
    if len(parts) != 4:
        return None
    prefix, uid_str, exp_str, sig = parts
    payload = f"{prefix}:{uid_str}:{exp_str}"
    if prefix != "u" or not hmac.compare_digest(_sign(payload), sig):
        return None
    if int(exp_str) < int(time.time()):
        return None
    return int(uid_str)


def optional_user(request: Request) -> int | None:
    return read_user_session(request)


def require_user(request: Request) -> int:
    uid = read_user_session(request)
    if not uid:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Требуется вход через Telegram.")
    return uid
