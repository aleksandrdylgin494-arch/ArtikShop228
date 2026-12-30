"""Owner authentication: bcrypt passwords, pyotp 2FA, signed HttpOnly cookie, brute-force limiter."""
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
SESSION_COOKIE = "artik_admin_session"
SESSION_TTL_SECONDS = 8 * 60 * 60

_login_attempts: dict[str, list[float]] = defaultdict(list)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    if not password_hash:
        return False
    return pwd_context.verify(password, password_hash)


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


def sign_session(login: str, role: str, telegram_id: int) -> str:
    if not SESSION_SECRET:
        raise RuntimeError("SESSION_SECRET не задан в .env")
    exp = int(time.time()) + SESSION_TTL_SECONDS
    payload = f"{login}:{role}:{telegram_id}:{exp}"
    sig = hmac.new(SESSION_SECRET.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{payload}:{sig}"


def read_session(request: Request) -> dict | None:
    token = request.cookies.get(SESSION_COOKIE, "")
    if not token or not SESSION_SECRET:
        return None
    parts = token.split(":")
    if len(parts) != 5:
        return None
    login, role, tg_id_str, exp_str, sig = parts
    payload = f"{login}:{role}:{tg_id_str}:{exp_str}"
    expected = hmac.new(SESSION_SECRET.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, sig):
        return None
    if int(exp_str) < int(time.time()):
        return None
    if ADMIN_TELEGRAM_ID and int(tg_id_str) != ADMIN_TELEGRAM_ID:
        return None
    return {"login": login, "role": role, "telegram_id": int(tg_id_str)}


def require_owner(request: Request) -> dict:
    session = read_session(request)
    if not session or session["role"] != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Доступ только для владельца ARTIKSHOP.")
    return session
