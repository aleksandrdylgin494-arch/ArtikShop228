"""Closed owner admin router (/admin) with all 20 sections, file uploads, CSV export, and audit logging."""
import csv
import io
import os
import secrets
import uuid
from decimal import Decimal
from pathlib import Path
from typing import Any

import pyotp
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse, StreamingResponse
from fastapi.templating import Jinja2Templates

from auth import (
    ADMIN_LOGIN,
    ADMIN_PASSWORD_HASH,
    ADMIN_REQUIRE_TELEGRAM,
    ADMIN_TELEGRAM_ID,
    SESSION_COOKIE,
    SESSION_TTL_SECONDS,
    check_rate_limit,
    hash_password,
    read_session,
    require_owner,
    sign_session,
    verify_password,
    verify_totp,
)
from db import add_notification, fetch_kv, get_pool, write_audit
from models import (
    AdIn,
    BroadcastIn,
    CategoryIn,
    GameIn,
    ModerationIn,
    ProductIn,
    PromocodeIn,
    ServiceIn,
    ServiceTariffIn,
    StaffIn,
)

router = APIRouter(prefix="/admin", tags=["admin"])
templates = Jinja2Templates(directory="templates")
UPLOAD_DIR = Path(os.environ.get("UPLOAD_DIR", "/opt/artikshop/uploads")).resolve()
ALLOWED_IMG_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
ALLOWED_FILE_EXT = ALLOWED_IMG_EXT | {".pdf", ".zip", ".rar", ".7z", ".txt", ".json", ".psd", ".fig", ".mp4", ".mov", ".svg", ".doc", ".docx"}


def _client_ip(request: Request) -> str | None:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else None


def _row_dict(row: Any) -> dict[str, Any]:
    out = {}
    for k, v in dict(row).items():
        if isinstance(v, Decimal):
            out[k] = float(v)
        elif hasattr(v, "isoformat"):
            out[k] = v.isoformat()
        elif isinstance(v, uuid.UUID):
            out[k] = str(v)
        else:
            out[k] = v
    return out


@router.get("/login", response_class=HTMLResponse)
async def login_page(request: Request):
    if read_session(request):
        return RedirectResponse(url="/admin", status_code=302)
    return templates.TemplateResponse(request, "admin/login.html", {"request": request, "error": None})


@router.post("/login")
async def login_submit(
    request: Request,
    login: str = Form(...),
    password: str = Form(...),
    telegram_id: str = Form(default=""),
    totp_code: str = Form(default=""),
):
    ip = _client_ip(request) or "unknown"
    if not check_rate_limit(ip):
        return templates.TemplateResponse(
            request,
            "admin/login.html",
            {"request": request, "error": "Слишком много попыток входа. Подождите 5 минут."},
            status_code=429,
        )

    # Telegram-ID проверяется только если включён ADMIN_REQUIRE_TELEGRAM=1
    tg_ok = (not ADMIN_REQUIRE_TELEGRAM) or (
        telegram_id.isdigit() and int(telegram_id) == ADMIN_TELEGRAM_ID
    )
    env_totp = os.environ.get("ADMIN_TOTP_SECRET", "")

    pool = await get_pool()
    async with pool.acquire() as conn:
        staff_row = await conn.fetchrow("SELECT * FROM staff WHERE login = $1 AND is_active = TRUE", login.strip())
        is_owner_login = login.strip() == ADMIN_LOGIN
        pwd_hash = staff_row["password_hash"] if staff_row else ADMIN_PASSWORD_HASH
        totp_secret = "" if not ADMIN_REQUIRE_TELEGRAM else (
            staff_row["totp_secret"] if (staff_row and staff_row["totp_enabled"]) else env_totp
        )

        if not (is_owner_login or staff_row) or not tg_ok or not verify_password(password, pwd_hash):
            await write_audit(conn, login, "guest", "login_failed", "admin_auth", "Неверные учётные данные", ip)
            return templates.TemplateResponse(
                request,
            "admin/login.html",
                {"request": request, "error": "Доступ запрещён: проверьте логин и пароль."},
                status_code=403,
            )

        if totp_secret and not verify_totp(totp_secret, totp_code):
            await write_audit(conn, login, "guest", "login_2fa_failed", "admin_auth", "Неверный код 2FA", ip)
            return templates.TemplateResponse(
                request,
            "admin/login.html",
                {"request": request, "error": "Неверный код двухфакторной аутентификации (2FA)."},
                status_code=403,
            )

        if staff_row:
            await conn.execute("UPDATE staff SET last_login_at = NOW() WHERE id = $1", staff_row["id"])
        await write_audit(conn, login, "owner", "login_success", "admin_auth", "Вход владельца в панель управления", ip)

    token = sign_session(login.strip(), "owner", int(telegram_id) if telegram_id.isdigit() else ADMIN_TELEGRAM_ID)
    resp = RedirectResponse(url="/admin", status_code=302)
    resp.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        httponly=True,
        secure=True,
        samesite="lax",
        max_age=SESSION_TTL_SECONDS,
    )
    return resp


@router.post("/logout")
async def logout(request: Request):
    session = read_session(request)
    if session:
        pool = await get_pool()
        async with pool.acquire() as conn:
            await write_audit(conn, session["login"], session["role"], "logout", "admin_auth", "Выход из админки", _client_ip(request))
    resp = RedirectResponse(url="/admin/login", status_code=302)
    resp.delete_cookie(SESSION_COOKIE)
    return resp


@router.get("", response_class=HTMLResponse)
async def admin_dashboard(request: Request):
    session = read_session(request)
    if not session or session["role"] != "owner":
        return RedirectResponse(url="/admin/login", status_code=302)
    return templates.TemplateResponse(request, "admin/dashboard.html", {"request": request, "session": session})


@router.get("/api/overview")
async def api_overview(owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        categories = [_row_dict(r) for r in await conn.fetch("SELECT * FROM categories ORDER BY sort_order, id")]
        products = [_row_dict(r) for r in await conn.fetch("SELECT * FROM products ORDER BY id DESC")]
        services = [_row_dict(r) for r in await conn.fetch("SELECT * FROM services ORDER BY id DESC")]
        orders = [_row_dict(r) for r in await conn.fetch("SELECT * FROM orders ORDER BY id DESC LIMIT 200")]
        users = [_row_dict(r) for r in await conn.fetch("SELECT id, telegram_id, telegram_username, email, name, accepted_terms_at, is_banned, ban_reason, created_at FROM users ORDER BY id DESC LIMIT 200")]
        payments = [_row_dict(r) for r in await conn.fetch("SELECT * FROM payments ORDER BY id DESC LIMIT 200")]
        payment_logs = [_row_dict(r) for r in await conn.fetch("SELECT * FROM payment_logs ORDER BY id DESC LIMIT 200")]
        refunds = [_row_dict(r) for r in await conn.fetch("SELECT * FROM refunds ORDER BY id DESC LIMIT 200")]
        receipts = [_row_dict(r) for r in await conn.fetch("SELECT * FROM receipts ORDER BY id DESC LIMIT 200")]
        service_tasks = [_row_dict(r) for r in await conn.fetch("SELECT * FROM service_tasks ORDER BY id DESC LIMIT 200")]
        promocodes = [_row_dict(r) for r in await conn.fetch("SELECT * FROM promocodes ORDER BY id DESC")]
        reviews = [_row_dict(r) for r in await conn.fetch("SELECT * FROM reviews ORDER BY id DESC LIMIT 200")]
        tickets = [_row_dict(r) for r in await conn.fetch("SELECT * FROM support_messages ORDER BY id DESC LIMIT 200")]
        notifications = [_row_dict(r) for r in await conn.fetch("SELECT * FROM notifications WHERE audience = 'admin' ORDER BY id DESC LIMIT 100")]
        files = [_row_dict(r) for r in await conn.fetch("SELECT * FROM files ORDER BY created_at DESC LIMIT 200")]
        staff = [_row_dict(r) for r in await conn.fetch("SELECT id, login, name, telegram_id, role_code, totp_enabled, is_active, last_login_at, created_at FROM staff ORDER BY id")]
        audit_logs = [_row_dict(r) for r in await conn.fetch("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 200")]
        broadcasts = [_row_dict(r) for r in await conn.fetch("SELECT * FROM broadcasts ORDER BY id DESC LIMIT 100")]
        games = [_row_dict(r) for r in await conn.fetch("SELECT * FROM games ORDER BY sort_order, id")]
        ads = [_row_dict(r) for r in await conn.fetch(
            """
            SELECT a.*, u.name AS seller_name, u.telegram_username AS seller_tg,
                   g.name AS game_name, c.name AS category_name
            FROM ads a
            LEFT JOIN users u ON u.id = a.seller_id
            LEFT JOIN games g ON g.id = a.game_id
            LEFT JOIN categories c ON c.id = a.category_id
            ORDER BY a.id DESC LIMIT 500
            """
        )]
        reports = [_row_dict(r) for r in await conn.fetch(
            """
            SELECT rp.*, a.title AS ad_title, u.name AS reporter_name
            FROM reports rp
            LEFT JOIN ads a ON a.id = rp.ad_id
            LEFT JOIN users u ON u.id = rp.reporter_id
            ORDER BY rp.id DESC LIMIT 200
            """
        )]
        service_orders = [_row_dict(r) for r in await conn.fetch(
            "SELECT * FROM service_orders ORDER BY id DESC LIMIT 300"
        )]
        tariffs = [_row_dict(r) for r in await conn.fetch("SELECT * FROM service_tariffs ORDER BY type")]
        design = await fetch_kv(conn, "design_settings")
        settings = await fetch_kv(conn, "settings")

        paid_revenue = await conn.fetchval(
            "SELECT COALESCE(SUM(total_rub), 0) FROM orders WHERE status IN ('paid','processing','waiting','in_progress','ready','delivered','confirmed')"
        )
        npd_year = await conn.fetchval(
            "SELECT COALESCE(SUM(amount_rub), 0) FROM receipts WHERE status = 'issued' AND EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM NOW())"
        )

    return {
        "metrics": {
            "total_revenue_rub": float(paid_revenue or 0),
            "npd_used_year_rub": float(npd_year or 0),
            "npd_annual_limit_rub": float(settings.get("npd_annual_limit", "2400000")),
            "total_orders": len(orders),
            "pending_orders": sum(1 for o in orders if o["status"] == "pending"),
            "active_products": sum(1 for p in products if p["status"] == "published"),
            "open_service_tasks": sum(1 for t in service_tasks if t["status"] not in ("done", "cancelled", "refunded")),
            "total_buyers": len(users),
            "active_ads": sum(1 for a in ads if a["status"] == "active"),
            "moderation_queue": sum(1 for a in ads if a["status"] == "moderation"),
            "rejected_ads": sum(1 for a in ads if a["status"] == "rejected"),
            "open_reports": sum(1 for r in reports if r["status"] in ("new", "in_review")),
            "service_revenue_rub": float(sum(o["amount_rub"] for o in service_orders if o["status"] == "done")),
        },
        "categories": categories,
        "products": products,
        "services": services,
        "orders": orders,
        "users": users,
        "payments": payments,
        "payment_logs": payment_logs,
        "refunds": refunds,
        "receipts": receipts,
        "service_tasks": service_tasks,
        "promocodes": promocodes,
        "reviews": reviews,
        "tickets": tickets,
        "notifications": notifications,
        "files": files,
        "staff": staff,
        "audit_logs": audit_logs,
        "broadcasts": broadcasts,
        "games": games,
        "ads": ads,
        "reports": reports,
        "service_orders": service_orders,
        "tariffs": tariffs,
        "design": design,
        "settings": settings,
    }


@router.post("/api/upload")
async def upload_file(
    request: Request,
    file: UploadFile = File(...),
    visibility: str = Form("private_digital"),
    owner: dict = Depends(require_owner),
):
    ext = Path(file.filename or "").suffix.lower()
    if visibility == "public_image" and ext not in ALLOWED_IMG_EXT:
        raise HTTPException(status_code=400, detail="Допустимы только изображения JPG/PNG/WebP/GIF.")
    if ext not in ALLOWED_FILE_EXT:
        raise HTTPException(status_code=400, detail="Недопустимый тип файла.")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    file_id = uuid.uuid4()
    stored_name = f"{file_id}{ext}"
    target = (UPLOAD_DIR / stored_name).resolve()
    if not str(target).startswith(str(UPLOAD_DIR) + os.sep):
        raise HTTPException(status_code=400, detail="Некорректный путь.")

    content = await file.read()
    if len(content) > 30 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Максимальный размер файла — 30 МБ.")
    target.write_bytes(content)

    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            INSERT INTO files (id, original_name, stored_path, mime_type, size_bytes, visibility, uploaded_by_login)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            """,
            file_id,
            Path(file.filename or "file").name,
            stored_name,
            file.content_type or "application/octet-stream",
            len(content),
            visibility,
            owner["login"],
        )
        await write_audit(conn, owner["login"], owner["role"], "file_uploaded", f"file:{file_id}", f"Загружен файл {file.filename}", _client_ip(request))
    return {"id": str(file_id), "original_name": Path(file.filename or "file").name, "url": f"/media/{file_id}" if visibility == "public_image" else None}


@router.post("/api/products")
async def create_product(request: Request, body: ProductIn, owner: dict = Depends(require_owner)):
    if body.status == "published" and (body.price_rub <= 0 or not body.full_description.strip()):
        raise HTTPException(status_code=400, detail="Нельзя опубликовать товар без цены и описания.")
    pool = await get_pool()
    async with pool.acquire() as conn:
        pid = await conn.fetchval(
            """
            INSERT INTO products (
                category_id, title, short_description, full_description, price_rub, price_stars,
                image_file_id, digital_file_id, whats_included, delivery_term, terms, stock, status, is_verified
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
            RETURNING id
            """,
            body.category_id,
            body.title,
            body.short_description,
            body.full_description,
            body.price_rub,
            body.price_stars,
            uuid.UUID(body.image_file_id) if body.image_file_id else None,
            uuid.UUID(body.digital_file_id) if body.digital_file_id else None,
            body.whats_included,
            body.delivery_term,
            body.terms,
            body.stock,
            body.status,
            body.is_verified,
        )
        await write_audit(conn, owner["login"], owner["role"], "product_created", f"product:{pid}", f"Создан товар «{body.title}» ({body.price_rub} ₽)", _client_ip(request))
    return {"id": pid}


@router.delete("/api/products/{product_id}")
async def delete_product(request: Request, product_id: int, owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute("DELETE FROM products WHERE id = $1", product_id)
        await write_audit(conn, owner["login"], owner["role"], "product_deleted", f"product:{product_id}", f"Удалён товар #{product_id}", _client_ip(request))
    return {"ok": True}


@router.post("/api/categories")
async def create_category(request: Request, body: CategoryIn, owner: dict = Depends(require_owner)):
    slug = (body.slug or body.name.lower().replace(" ", "-")).strip("-")
    pool = await get_pool()
    async with pool.acquire() as conn:
        cid = await conn.fetchval(
            "INSERT INTO categories (slug, name, description, sort_order) VALUES ($1,$2,$3,$4) RETURNING id",
            slug,
            body.name,
            body.description,
            body.sort_order,
        )
        await write_audit(conn, owner["login"], owner["role"], "category_created", f"category:{cid}", f"Создана категория «{body.name}»", _client_ip(request))
    return {"id": cid}


@router.post("/api/services")
async def create_service(request: Request, body: ServiceIn, owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        sid = await conn.fetchval(
            """
            INSERT INTO services (category_id, title, short_description, full_description, price_rub, price_stars, delivery_term, examples_text, accepting_orders, status)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id
            """,
            body.category_id,
            body.title,
            body.short_description,
            body.full_description,
            body.price_rub,
            body.price_stars,
            body.delivery_term,
            body.examples_text,
            body.accepting_orders,
            body.status,
        )
        await write_audit(conn, owner["login"], owner["role"], "service_created", f"service:{sid}", f"Создана услуга «{body.title}»", _client_ip(request))
    return {"id": sid}


@router.put("/api/orders/{order_id}/status")
async def update_order_status(request: Request, order_id: int, status_val: str = Form(..., alias="status"), owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        if status_val == "paid":
            confirmed = await conn.fetchval(
                "SELECT id FROM payments WHERE order_id = $1 AND status = 'success' AND verified_signature = TRUE",
                order_id,
            )
            if not confirmed:
                raise HTTPException(status_code=403, detail="Запрещено ставить статус «Оплачен» вручную без подтверждённого платежа.")
        await conn.execute("UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2", status_val, order_id)
        await write_audit(conn, owner["login"], owner["role"], "order_status_changed", f"order:{order_id}", f"Статус заказа #{order_id} → {status_val}", _client_ip(request))
    return {"ok": True}


@router.put("/api/users/{user_id}/ban")
async def toggle_ban(request: Request, user_id: int, is_banned: bool = Form(...), reason: str = Form(default=""), owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute("UPDATE users SET is_banned = $1, ban_reason = $2 WHERE id = $3", is_banned, reason if is_banned else None, user_id)
        await write_audit(conn, owner["login"], owner["role"], "user_banned" if is_banned else "user_unbanned", f"user:{user_id}", f"Бан={is_banned}: {reason}", _client_ip(request))
    return {"ok": True}


@router.post("/api/promocodes")
async def create_promocode(request: Request, body: PromocodeIn, owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        pid = await conn.fetchval(
            """
            INSERT INTO promocodes (code, discount_type, value, max_uses, is_active)
            VALUES ($1,$2,$3,$4,$5) RETURNING id
            """,
            body.code.strip().upper(),
            body.discount_type,
            body.value,
            body.max_uses,
            body.is_active,
        )
        await write_audit(conn, owner["login"], owner["role"], "promo_created", f"promo:{pid}", f"Промокод {body.code.upper()}", _client_ip(request))
    return {"id": pid}


@router.post("/api/broadcasts")
async def create_broadcast(request: Request, body: BroadcastIn, owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        bid = await conn.fetchval(
            """
            INSERT INTO broadcasts (title, audience, message_text, button_text, button_url, status)
            VALUES ($1,$2,$3,$4,$5,'draft') RETURNING id
            """,
            body.title,
            body.audience,
            body.message_text,
            body.button_text,
            body.button_url,
        )
        await write_audit(conn, owner["login"], owner["role"], "broadcast_created", f"broadcast:{bid}", f"Рассылка «{body.title}»", _client_ip(request))
    return {"id": bid}


@router.post("/api/staff")
async def add_staff(request: Request, body: StaffIn, owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        sid = await conn.fetchval(
            """
            INSERT INTO staff (login, name, telegram_id, password_hash, role_code)
            VALUES ($1,$2,$3,$4,$5) RETURNING id
            """,
            body.login,
            body.name,
            body.telegram_id,
            hash_password(body.password),
            body.role_code,
        )
        await write_audit(conn, owner["login"], owner["role"], "staff_added", f"staff:{sid}", f"Сотрудник {body.name} ({body.role_code})", _client_ip(request))
    return {"id": sid}


@router.post("/api/design")
async def save_design(request: Request, owner: dict = Depends(require_owner)):
    payload = await request.json()
    pool = await get_pool()
    async with pool.acquire() as conn:
        for k, v in payload.items():
            if k in {"brand_name", "slogan", "hero_title", "hero_description", "primary_cta", "secondary_cta", "crown_glow", "shimmer"}:
                await conn.execute(
                    "INSERT INTO design_settings (key, value, updated_at) VALUES ($1,$2,NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()",
                    k,
                    str(v),
                )
        await write_audit(conn, owner["login"], owner["role"], "design_updated", "design_settings", "Обновлён дизайн главной", _client_ip(request))
    return {"ok": True}


@router.post("/api/settings")
async def save_settings(request: Request, owner: dict = Depends(require_owner)):
    payload = await request.json()
    allowed = {"seller_full_name", "seller_inn", "seller_email", "seller_telegram", "support_contact", "channel_url", "require_channel_sub", "auto_confirm_days", "npd_annual_limit", "notify_sound", "notify_telegram"}
    pool = await get_pool()
    async with pool.acquire() as conn:
        for k, v in payload.items():
            if k in allowed:
                await conn.execute(
                    "INSERT INTO settings (key, value, updated_at) VALUES ($1,$2,NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()",
                    k,
                    str(v),
                )
        await write_audit(conn, owner["login"], owner["role"], "settings_updated", "settings", "Обновлены настройки и реквизиты продавца", _client_ip(request))
    return {"ok": True}


@router.get("/api/export/orders.csv")
async def export_orders_csv(owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch("SELECT id, created_at, buyer_name, buyer_email, payment_method, status, subtotal_rub, discount_rub, total_rub, total_stars FROM orders ORDER BY id DESC")

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["ID", "Date", "Buyer", "Email", "Method", "Status", "SubtotalRUB", "DiscountRUB", "TotalRUB", "Stars"])
    for r in rows:
        writer.writerow([r["id"], r["created_at"], r["buyer_name"], r["buyer_email"], r["payment_method"], r["status"], r["subtotal_rub"], r["discount_rub"], r["total_rub"], r["total_stars"]])

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue().encode("utf-8-sig")]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="artikshop-orders.csv"'},
    )


@router.post("/api/security/totp/setup")
async def totp_setup(owner: dict = Depends(require_owner)):
    secret = pyotp.random_base32()
    uri = pyotp.TOTP(secret).provisioning_uri(name=owner["login"], issuer_name="ARTIKSHOP")
    return JSONResponse({"secret": secret, "otpauth_uri": uri})


# ===========================================================================
# Админка: игры, модерация объявлений, свои товары, услуги, жалобы
# ===========================================================================

async def _store_user_id(conn) -> int:
    """Служебный аккаунт «От магазина» для товаров владельца."""
    uid = await conn.fetchval("SELECT id FROM users WHERE email = 'store@artikshop.ru'")
    if not uid:
        uid = await conn.fetchval(
            """
            INSERT INTO users (email, name, is_verified, is_seller, accepted_terms_at)
            VALUES ('store@artikshop.ru', 'ARTIKSHOP', TRUE, TRUE, NOW())
            ON CONFLICT (email) DO UPDATE SET is_verified = TRUE
            RETURNING id
            """
        )
    return uid


@router.post("/api/games")
async def create_game(request: Request, body: GameIn, owner: dict = Depends(require_owner)):
    slug = (body.slug or body.name.lower().replace(" ", "-")).strip("-")
    pool = await get_pool()
    async with pool.acquire() as conn:
        gid = await conn.fetchval(
            """
            INSERT INTO games (name, slug, image_file_id, sort_order, is_active)
            VALUES ($1,$2,$3,$4,$5) RETURNING id
            """,
            body.name.strip(),
            slug,
            uuid.UUID(body.image_file_id) if body.image_file_id else None,
            body.sort_order,
            body.is_active,
        )
        await write_audit(conn, owner["login"], owner["role"], "game_created", f"game:{gid}", f"Игра «{body.name}»", _client_ip(request))
    return {"id": gid}


@router.put("/api/games/{game_id}")
async def update_game(request: Request, game_id: int, body: GameIn, owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            UPDATE games SET name = $1, image_file_id = $2, sort_order = $3, is_active = $4 WHERE id = $5
            """,
            body.name.strip(),
            uuid.UUID(body.image_file_id) if body.image_file_id else None,
            body.sort_order,
            body.is_active,
            game_id,
        )
        await write_audit(conn, owner["login"], owner["role"], "game_updated", f"game:{game_id}", f"Игра «{body.name}»", _client_ip(request))
    return {"ok": True}


@router.delete("/api/games/{game_id}")
async def delete_game(request: Request, game_id: int, owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute("DELETE FROM games WHERE id = $1", game_id)
        await write_audit(conn, owner["login"], owner["role"], "game_deleted", f"game:{game_id}", f"Удалена игра #{game_id}", _client_ip(request))
    return {"ok": True}


@router.post("/api/ads")
async def create_store_ad(request: Request, body: AdIn, owner: dict = Depends(require_owner)):
    """Публикация товара владельца в раздел «От магазина»."""
    pool = await get_pool()
    async with pool.acquire() as conn:
        seller_id = await _store_user_id(conn)
        image_ids = [str(i) for i in body.images if i]
        ad_id = await conn.fetchval(
            """
            INSERT INTO ads (
                seller_id, category_id, game_id, title, description, price_rub, old_price_rub,
                city, delivery_method, quantity, images, is_autodelivery, is_from_store, status
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,TRUE,'active')
            RETURNING id
            """,
            seller_id,
            body.category_id,
            body.game_id,
            body.title.strip(),
            body.description.strip(),
            body.price_rub,
            body.old_price_rub,
            body.city.strip(),
            body.delivery_method.strip(),
            body.quantity,
            json.dumps(image_ids, ensure_ascii=False),
            body.is_autodelivery,
        )
        await write_audit(conn, owner["login"], owner["role"], "store_ad_created", f"ad:{ad_id}", f"Товар магазина «{body.title}»", _client_ip(request))
    return {"id": ad_id}


@router.post("/api/ads/{ad_id}/moderate")
async def moderate_ad(request: Request, ad_id: int, body: ModerationIn, owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ad = await conn.fetchrow("SELECT seller_id, title FROM ads WHERE id = $1", ad_id)
        if not ad:
            raise HTTPException(status_code=404, detail="Объявление не найдено.")
        if body.action == "approve":
            await conn.execute("UPDATE ads SET status = 'active', reject_reason = NULL, updated_at = NOW() WHERE id = $1", ad_id)
            title, text = "Объявление одобрено", f"«{ad['title']}» опубликовано и доступно в каталоге."
        else:
            await conn.execute("UPDATE ads SET status = 'rejected', reject_reason = $2, updated_at = NOW() WHERE id = $1", ad_id, body.reason or "Нарушение правил платформы.")
            title, text = "Объявление отклонено", f"«{ad['title']}» отклонено: {body.reason or 'нарушение правил'}"
        await add_notification(conn, "buyer", "ad_moderated", title, text, ad["seller_id"])
        await write_audit(conn, owner["login"], owner["role"], f"ad_{body.action}", f"ad:{ad_id}", text, _client_ip(request))
    return {"ok": True}


@router.post("/api/ads/{ad_id}/promote")
async def promote_ad(request: Request, ad_id: int, days: int = Form(default=30), owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            "UPDATE ads SET promoted_until = GREATEST(COALESCE(promoted_until, NOW()), NOW()) + ($2 || ' days')::interval, updated_at = NOW() WHERE id = $1",
            ad_id,
            str(max(1, min(365, days))),
        )
        await write_audit(conn, owner["login"], owner["role"], "ad_promoted", f"ad:{ad_id}", f"Продвижение на {days} дн.", _client_ip(request))
    return {"ok": True}


@router.delete("/api/ads/{ad_id}")
async def delete_ad(request: Request, ad_id: int, owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute("DELETE FROM ads WHERE id = $1", ad_id)
        await write_audit(conn, owner["login"], owner["role"], "ad_deleted", f"ad:{ad_id}", f"Удалено объявление #{ad_id}", _client_ip(request))
    return {"ok": True}


@router.post("/api/service-orders/{so_id}/status")
async def set_service_order_status(request: Request, so_id: int, status_val: str = Form(..., alias="status"), owner: dict = Depends(require_owner)):
    if status_val not in ("pending", "paid", "done", "cancelled"):
        raise HTTPException(status_code=400, detail="Недопустимый статус.")
    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute("UPDATE service_orders SET status = $1, updated_at = NOW() WHERE id = $2", status_val, so_id)
        await write_audit(conn, owner["login"], owner["role"], "service_order_status", f"service_order:{so_id}", f"Статус услуги → {status_val}", _client_ip(request))
    return {"ok": True}


@router.post("/api/tariffs")
async def upsert_tariff(request: Request, body: ServiceTariffIn, owner: dict = Depends(require_owner)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            INSERT INTO service_tariffs (type, title, price_rub, price_stars, duration_days, is_active, updated_at)
            VALUES ($1,$2,$3,$4,$5,$6,NOW())
            ON CONFLICT (type) DO UPDATE
                SET title = EXCLUDED.title, price_rub = EXCLUDED.price_rub, price_stars = EXCLUDED.price_stars,
                    duration_days = EXCLUDED.duration_days, is_active = EXCLUDED.is_active, updated_at = NOW()
            """,
            body.type, body.title, body.price_rub, body.price_stars, body.duration_days, body.is_active,
        )
        if body.type == "listing":
            await conn.execute(
                "INSERT INTO settings (key, value, updated_at) VALUES ('service_listing_price', $1, NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()",
                str(body.price_rub),
            )
        elif body.type == "promotion":
            await conn.execute(
                "INSERT INTO settings (key, value, updated_at) VALUES ('service_promotion_price', $1, NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()",
                str(body.price_rub),
            )
        await write_audit(conn, owner["login"], owner["role"], "tariff_updated", f"tariff:{body.type}", f"Тариф {body.type} → {body.price_rub} ₽", _client_ip(request))
    return {"ok": True}


@router.post("/api/reports/{report_id}")
async def resolve_report(request: Request, report_id: int, status_val: str = Form(..., alias="status"), resolution: str = Form(default=""), owner: dict = Depends(require_owner)):
    if status_val not in ("new", "in_review", "resolved", "rejected"):
        raise HTTPException(status_code=400, detail="Недопустимый статус.")
    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            "UPDATE reports SET status = $1, resolution = $2, updated_at = NOW() WHERE id = $3",
            status_val, resolution.strip()[:500], report_id,
        )
        await write_audit(conn, owner["login"], owner["role"], "report_resolved", f"report:{report_id}", f"Жалоба → {status_val}", _client_ip(request))
    return {"ok": True}
