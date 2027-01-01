"""ARTIKSHOP — Main FastAPI Server (Jinja2 + PostgreSQL 16 + Robokassa + Auto-delivery)."""
import json
import os
import secrets
import uuid
from contextlib import asynccontextmanager
from decimal import Decimal
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Form, HTTPException, Request, UploadFile, File
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, PlainTextResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from admin import router as admin_router
from auth import (
    USER_SESSION_COOKIE,
    USER_SESSION_TTL_SECONDS,
    optional_user,
    require_user,
    sign_user_session,
)
from billing import fulfill_service_order
from db import (
    add_notification,
    close_db,
    consume_login_token,
    fetch_kv,
    get_pool,
    init_db,
    write_audit,
)
from models import AdIn, AdReviewIn, ChatMessageIn, ModerationIn, ReportIn  # noqa: F401  (used by admin/router bodies)
from receipts import register_receipt_for_order
from robokassa_client import build_payment_url, is_configured as rk_configured, verify_result_signature
from tasks import start_scheduler, stop_scheduler

load_dotenv()

UPLOAD_DIR = Path(os.environ.get("UPLOAD_DIR", "/opt/artikshop/uploads")).resolve()
SITE_URL = os.environ.get("SITE_URL", "https://artikshop.ru")
BOT_USERNAME = os.environ.get("BOT_USERNAME", "").lstrip("@")

LEGAL_PAGES = {
    "offer": ("Публичная оферта", "Настоящая оферта определяет условия покупки цифровых товаров и услуг у самозанятого продавца (НПД) ARTIKSHOP."),
    "privacy": ("Политика обработки персональных данных", "Данные покупателей используются исключительно для исполнения заказов, формирования чеков НПД и работы поддержки."),
    "consent": ("Согласие на обработку персональных данных", "Оформляя заказ, покупатель подтверждает согласие на обработку указанных данных в целях исполнения договора."),
    "terms": ("Пользовательское соглашение", "Запрещён обход защиты автовыдачи, подбор паролей и передача приобретённых файлов третьим лицам без разрешения."),
    "services-terms": ("Условия оказания услуг", "После подтверждения оплаты создаётся задача service_tasks с прозрачными статусами и выдачей результата."),
    "refunds": ("Условия возврата и отмены", "Возврат оформляется по обоснованному заявлению тем же способом оплаты (Robokassa или Telegram Stars)."),
    "payment-rules": ("Правила оплаты", "На сайте оплата выполняется через Robokassa; внутри Telegram — исключительно через Telegram Stars (XTR)."),
    "contacts": ("Контакты и реквизиты продавца", "Самозанятый (плательщик НПД). Актуальные реквизиты загружаются из настроек владельца."),
    "claims": ("Порядок рассмотрения претензий", "Претензии направляются через раздел «Поддержка» с указанием номера заказа. Ответ — до 3 рабочих дней."),
}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    await init_db()
    start_scheduler()
    yield
    stop_scheduler()
    await close_db()


app = FastAPI(title="ARTIKSHOP", docs_url=None, redoc_url=None, lifespan=lifespan)
templates = Jinja2Templates(directory="templates")


def _imgs(value) -> list[str]:
    """ads.images хранится в JSONB; asyncpg отдаёт его строкой — парсим в список id файлов."""
    if not value:
        return []
    if isinstance(value, (list, tuple)):
        return [str(v) for v in value]
    try:
        data = json.loads(value)
        return [str(v) for v in data] if isinstance(data, list) else []
    except Exception:
        return []


def _stars(value) -> int:
    try:
        return int(Decimal(str(value)) / Decimal(os.environ.get("STARS_RATE_RUB", "1.7")))
    except Exception:
        return 0


templates.env.filters["imgs"] = _imgs
templates.env.filters["stars"] = _stars
templates.env.globals["deal_warning_default"] = (
    "ARTIKSHOP — доска объявлений. Платформа не принимает оплату за товары, не является агентом, "
    "эскроу или гарантом сделки. Деньги за товар покупатель переводит продавцу напрямую."
)

app.mount("/static", StaticFiles(directory="static"), name="static")
app.include_router(admin_router)


def _active_nav(path: str) -> str:
    if path.startswith("/catalog") or path.startswith("/ad/"):
        return "catalog"
    if path.startswith("/chats") or path.startswith("/chat/"):
        return "chats"
    if path.startswith("/sell"):
        return "sell"
    if path.startswith("/favorites"):
        return "favorites"
    if path.startswith("/profile"):
        return "profile"
    if path.startswith("/login"):
        return "login"
    return ""


async def _base_ctx(request: Request, conn) -> dict:
    design = await fetch_kv(conn, "design_settings")
    settings = await fetch_kv(conn, "settings")
    categories = await conn.fetch("SELECT * FROM categories WHERE is_active = TRUE ORDER BY sort_order, id")
    games = await conn.fetch("SELECT * FROM games WHERE is_active = TRUE ORDER BY sort_order, id")
    tariffs = {r["type"]: r for r in await conn.fetch("SELECT * FROM service_tariffs")}
    uid = optional_user(request)
    current_user = None
    fav_count = 0
    unread_chats = 0
    if uid:
        current_user = await conn.fetchrow("SELECT * FROM users WHERE id = $1", uid)
        if current_user:
            fav_count = await conn.fetchval("SELECT COUNT(*) FROM favorites WHERE user_id = $1", uid)
            unread_chats = await conn.fetchval(
                """
                SELECT COUNT(*) FROM messages m
                JOIN chats c ON c.id = m.chat_id
                WHERE (c.buyer_id = $1 OR c.seller_id = $1)
                  AND m.sender_id <> $1 AND m.is_read = FALSE
                """,
                uid,
            )
    return {
        "request": request,
        "design": design,
        "settings": settings,
        "categories": categories,
        "games": games,
        "tariffs": tariffs,
        "current_user": current_user,
        "is_logged_in": bool(current_user),
        "fav_count": fav_count or 0,
        "unread_chats": unread_chats or 0,
        "legal_pages": LEGAL_PAGES,
        "site_url": SITE_URL,
        "bot_username": BOT_USERNAME,
        "deal_warning": settings.get("deal_warning_text", ""),
        "banner_text": settings.get("banner_text", ""),
        "active_nav": _active_nav(request.url.path),
    }


def _client_ip(request: Request) -> str | None:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else None


@app.get("/robots.txt", response_class=PlainTextResponse)
async def robots_txt():
    return "User-agent: *\nDisallow: /admin\nDisallow: /download/\n"


ADS_SELECT = """
    SELECT a.*, g.name AS game_name, g.image_file_id AS game_image,
           c.name AS category_name, c.slug AS category_slug,
           u.name AS seller_name, u.rating AS seller_rating,
           u.reviews_count AS seller_reviews, u.is_verified AS seller_verified,
           (a.old_price_rub IS NOT NULL AND a.old_price_rub > a.price_rub) AS has_discount
    FROM ads a
    LEFT JOIN games g ON g.id = a.game_id
    LEFT JOIN categories c ON c.id = a.category_id
    LEFT JOIN users u ON u.id = a.seller_id
"""


@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        promoted = await conn.fetch(
            f"{ADS_SELECT} WHERE a.status = 'active' AND a.promoted_until > NOW() ORDER BY a.updated_at DESC LIMIT 8"
        )
        fresh = await conn.fetch(
            f"{ADS_SELECT} WHERE a.status = 'active' ORDER BY a.id DESC LIMIT 12"
        )
        from_store = await conn.fetch(
            f"{ADS_SELECT} WHERE a.status = 'active' AND a.is_from_store = TRUE ORDER BY a.id DESC LIMIT 8"
        )
        services = await conn.fetch("SELECT * FROM services WHERE status = 'published' ORDER BY id DESC LIMIT 6")
        fav_ids = set()
        uid = optional_user(request)
        if uid:
            fav_ids = {r["ad_id"] for r in await conn.fetch("SELECT ad_id FROM favorites WHERE user_id = $1", uid)}
        ctx.update({
            "promoted": promoted,
            "fresh": fresh,
            "from_store": from_store,
            "services": services,
            "fav_ids": fav_ids,
            "show_banner": True,
        })
    return templates.TemplateResponse(request, "index.html", ctx)


@app.get("/auth/tg", response_class=HTMLResponse)
async def auth_tg(request: Request, token: str = ""):
    """Deep-link login: the bot sends a one-time token, we set the web-user cookie."""
    pool = await get_pool()
    uid = None
    async with pool.acquire() as conn:
        uid = await consume_login_token(conn, token) if token else None
    if not uid:
        return templates.TemplateResponse(
            request,
            "auth_error.html",
            {"request": request, "message": "Ссылка входа недействительна или истекла. Откройте бота и запросите новую."},
            status_code=401,
        )
    resp = RedirectResponse(url="/profile", status_code=302)
    resp.set_cookie(
        key=USER_SESSION_COOKIE,
        value=sign_user_session(uid),
        httponly=True,
        secure=True,
        samesite="lax",
        max_age=USER_SESSION_TTL_SECONDS,
    )
    return resp


@app.get("/auth/logout")
async def auth_logout():
    resp = RedirectResponse(url="/", status_code=302)
    resp.delete_cookie(USER_SESSION_COOKIE)
    return resp


@app.get("/login", response_class=HTMLResponse)
async def login_page(request: Request):
    """Вход покупателя/продавца через Telegram: открыть бота и запросить ссылку."""
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
    return templates.TemplateResponse(request, "login.html", ctx, status_code=401)


@app.get("/catalog", response_class=HTMLResponse)
async def catalog(
    request: Request,
    category: str | None = None,
    game: str | None = None,
    q: str | None = None,
    price_min: str | None = None,
    price_max: str | None = None,
    autodelivery: str | None = None,
    verified: str | None = None,
    discount: str | None = None,
    sort: str | None = None,
):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        clauses = ["a.status = 'active'"]
        params: list = []

        def add(value):
            params.append(value)
            return f"${len(params)}"

        if category:
            clauses.append(f"c.slug = {add(category)}")
        if game:
            clauses.append(f"g.slug = {add(game)}")
        if q and q.strip():
            like = add(f"%{q.strip()}%")
            clauses.append(f"(a.title ILIKE {like} OR a.description ILIKE {like})")
        if price_min and price_min.strip().isdigit():
            clauses.append(f"a.price_rub >= {add(Decimal(price_min))}")
        if price_max and price_max.strip().isdigit():
            clauses.append(f"a.price_rub <= {add(Decimal(price_max))}")
        if autodelivery == "1":
            clauses.append("a.is_autodelivery = TRUE")
        if verified == "1":
            clauses.append("u.is_verified = TRUE")
        if discount == "1":
            clauses.append("a.old_price_rub IS NOT NULL AND a.old_price_rub > a.price_rub")

        order_sql = {
            "price_asc": "a.price_rub ASC",
            "price_desc": "a.price_rub DESC",
            "popular": "a.views DESC, a.id DESC",
        }.get(sort or "", "a.promoted_until DESC NULLS LAST, a.id DESC")

        ads = await conn.fetch(
            f"{ADS_SELECT} WHERE {' AND '.join(clauses)} ORDER BY {order_sql} LIMIT 200",
            *params,
        )
        fav_ids = set()
        uid = optional_user(request)
        if uid:
            rows = await conn.fetch("SELECT ad_id FROM favorites WHERE user_id = $1", uid)
            fav_ids = {r["ad_id"] for r in rows}
        ctx.update({
            "ads": ads,
            "fav_ids": fav_ids,
            "active_category": category or "",
            "active_game": game or "",
            "query": q or "",
            "price_min": price_min or "",
            "price_max": price_max or "",
            "f_autodelivery": autodelivery == "1",
            "f_verified": verified == "1",
            "f_discount": discount == "1",
            "sort": sort or "",
        })
    return templates.TemplateResponse(request, "catalog.html", ctx)


@app.get("/services", response_class=HTMLResponse)
async def services_page(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        ctx["services"] = await conn.fetch(
            "SELECT s.*, c.name AS category_name FROM services s LEFT JOIN categories c ON c.id = s.category_id WHERE s.status = 'published' ORDER BY s.id DESC"
        )
    return templates.TemplateResponse(request, "services.html", ctx)


@app.get("/product/{product_id}", response_class=HTMLResponse)
async def product_detail(request: Request, product_id: int):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        product = await conn.fetchrow(
            "SELECT p.*, c.name AS category_name FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = $1 AND p.status = 'published'",
            product_id,
        )
        if not product:
            raise HTTPException(status_code=404, detail="Товар не найден.")
        reviews = await conn.fetch("SELECT * FROM reviews WHERE product_id = $1 AND is_hidden = FALSE ORDER BY id DESC", product_id)
        ctx.update({"product": product, "reviews": reviews})
    return templates.TemplateResponse(request, "product.html", ctx)


@app.get("/cart", response_class=HTMLResponse)
async def cart_page(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
    return templates.TemplateResponse(request, "cart.html", ctx)


@app.get("/checkout", response_class=HTMLResponse)
async def checkout_page(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
    return templates.TemplateResponse(request, "checkout.html", ctx)


@app.post("/pay/robokassa")
async def create_order_and_pay(
    request: Request,
    buyer_name: str = Form(...),
    buyer_email: str = Form(...),
    buyer_telegram_id: str = Form(default=""),
    comment: str = Form(default=""),
    promocode: str = Form(default=""),
    payment_method: str = Form(default="robokassa"),
    accepted_offer: str | None = Form(default=None),
    product_id: int = Form(...),
    quantity: int = Form(default=1),
):
    if accepted_offer != "1":
        raise HTTPException(status_code=400, detail="Необходимо согласиться с публичной офертой.")
    ip = _client_ip(request)
    pool = await get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            product = await conn.fetchrow("SELECT * FROM products WHERE id = $1 AND status = 'published' FOR UPDATE", product_id)
            if not product:
                raise HTTPException(status_code=404, detail="Товар недоступен.")
            qty = max(1, min(99, quantity))
            subtotal = Decimal(str(product["price_rub"])) * qty
            discount = Decimal("0")
            promo_used = None
            if promocode.strip():
                promo = await conn.fetchrow("SELECT * FROM promocodes WHERE UPPER(code) = UPPER($1) AND is_active = TRUE FOR UPDATE", promocode.strip())
                if promo and (promo["max_uses"] is None or promo["used_count"] < promo["max_uses"]):
                    if promo["discount_type"] == "percent":
                        discount = (subtotal * Decimal(str(promo["value"]))) / Decimal("100")
                    else:
                        discount = min(subtotal, Decimal(str(promo["value"])))
                    promo_used = promo["code"]
                    await conn.execute("UPDATE promocodes SET used_count = used_count + 1 WHERE id = $1", promo["id"])
            total = max(Decimal("0"), subtotal - discount).quantize(Decimal("0.01"))

            user_id = await conn.fetchval(
                """
                INSERT INTO users (email, name, telegram_id, accepted_terms_at, accepted_ip)
                VALUES ($1, $2, $3, NOW(), $4)
                ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
                RETURNING id
                """,
                buyer_email.lower().strip(),
                buyer_name.strip(),
                int(buyer_telegram_id) if buyer_telegram_id.isdigit() else None,
                ip,
            )

            order_id = await conn.fetchval(
                """
                INSERT INTO orders (
                    user_id, buyer_name, buyer_email, buyer_telegram_id,
                    subtotal_rub, discount_rub, total_rub, promocode_code,
                    payment_method, status, accepted_offer_at, accepted_ip, comment
                )
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending',NOW(),$10,$11)
                RETURNING id
                """,
                user_id,
                buyer_name.strip(),
                buyer_email.lower().strip(),
                int(buyer_telegram_id) if buyer_telegram_id.isdigit() else None,
                subtotal,
                discount,
                total,
                promo_used,
                payment_method if payment_method in ("robokassa", "stars") else "robokassa",
                ip,
                comment.strip(),
            )
            await conn.execute(
                """
                INSERT INTO order_items (order_id, item_type, ref_id, title, unit_price_rub, unit_price_stars, quantity)
                VALUES ($1,'product',$2,$3,$4,$5,$6)
                """,
                order_id,
                product["id"],
                product["title"],
                product["price_rub"],
                product["price_stars"],
                qty,
            )
            await add_notification(conn, "admin", "new_order", f"Новый заказ #{order_id}", f"{buyer_name} оформил заказ на {total} ₽.")
            await write_audit(conn, buyer_email.lower(), "buyer", "order_created", f"order:{order_id}", f"Сумма {total} ₽", ip)

    if payment_method == "robokassa" and rk_configured():
        url = build_payment_url(order_id, total, f"Заказ #{order_id} ARTIKSHOP")
        return RedirectResponse(url=url, status_code=303)
    return RedirectResponse(url=f"/robokassa/success?InvId={order_id}", status_code=303)


@app.post("/robokassa/result", response_class=PlainTextResponse)
async def robokassa_result(
    request: Request,
    OutSum: str = Form(...),
    InvId: str = Form(...),
    SignatureValue: str = Form(...),
):
    ip = _client_ip(request)
    valid = verify_result_signature(OutSum, InvId, SignatureValue)
    order_id = int(InvId) if InvId.isdigit() else None
    pool = await get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            await conn.execute(
                """
                INSERT INTO payment_logs (provider, order_id, payload, signature_valid, result_text, ip)
                VALUES ('robokassa', $1, $2::jsonb, $3, $4, $5)
                """,
                order_id,
                f'{{"OutSum":"{OutSum}","InvId":"{InvId}"}}',
                valid,
                "sig_ok" if valid else "bad_sig",
                ip,
            )
            if not valid or order_id is None:
                return PlainTextResponse("bad sign", status_code=400)

            order = await conn.fetchrow("SELECT * FROM orders WHERE id = $1 FOR UPDATE", order_id)
            if not order:
                return PlainTextResponse("order not found", status_code=404)
            if Decimal(str(order["total_rub"])) != Decimal(OutSum):
                return PlainTextResponse("amount mismatch", status_code=400)
            if order["status"] in ("paid", "delivered", "confirmed"):
                return PlainTextResponse(f"OK{InvId}")

            await conn.execute("UPDATE orders SET status = 'paid', updated_at = NOW() WHERE id = $1", order_id)
            await conn.execute(
                """
                INSERT INTO payments (order_id, provider, external_charge_id, amount_rub, status, verified_signature)
                VALUES ($1, 'robokassa', $2, $3, 'success', TRUE)
                ON CONFLICT (external_charge_id) DO NOTHING
                """,
                order_id,
                f"rk-{order_id}",
                Decimal(OutSum),
            )
            await register_receipt_for_order(conn, order_id, Decimal(OutSum), f"Цифровой заказ #{order_id}")

            items = await conn.fetch("SELECT * FROM order_items WHERE order_id = $1", order_id)
            for item in items:
                if item["item_type"] == "product":
                    prod = await conn.fetchrow("SELECT digital_file_id FROM products WHERE id = $1", item["ref_id"])
                    if prod and prod["digital_file_id"]:
                        token = secrets.token_urlsafe(32)
                        await conn.execute(
                            """
                            INSERT INTO download_tokens (token, order_id, user_id, file_id, expires_at)
                            VALUES ($1,$2,$3,$4,NOW() + INTERVAL '72 hours')
                            """,
                            token,
                            order_id,
                            order["user_id"],
                            prod["digital_file_id"],
                        )
                else:
                    svc_order = await conn.fetchrow("SELECT * FROM service_orders WHERE order_id = $1", order_id)
                    if svc_order:
                        await fulfill_service_order(conn, svc_order)
                    else:
                        await conn.execute(
                            "INSERT INTO service_tasks (order_id, service_id, buyer_user_id, status, brief) VALUES ($1,$2,$3,'new',$4)",
                            order_id,
                            item["ref_id"],
                            order["user_id"],
                            order["comment"],
                        )
            await write_audit(conn, "robokassa", "system", "payment_confirmed", f"order:{order_id}", f"Подтверждён платёж {OutSum} ₽", ip)
    return PlainTextResponse(f"OK{InvId}")


@app.get("/robokassa/success", response_class=HTMLResponse)
async def robokassa_success(request: Request, InvId: int | None = None):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        order = await conn.fetchrow("SELECT * FROM orders WHERE id = $1", InvId) if InvId else None
        tokens = await conn.fetch("SELECT dt.*, f.original_name FROM download_tokens dt JOIN files f ON f.id = dt.file_id WHERE dt.order_id = $1", InvId) if InvId else []
        ctx.update({"order": order, "tokens": tokens})
    return templates.TemplateResponse(request, "success.html", ctx)


@app.get("/robokassa/fail", response_class=HTMLResponse)
async def robokassa_fail(request: Request, InvId: int | None = None):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        ctx["order_id"] = InvId
    return templates.TemplateResponse(request, "fail.html", ctx)


@app.get("/media/{file_id}")
async def serve_public_image(file_id: uuid.UUID):
    pool = await get_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow("SELECT stored_path, mime_type FROM files WHERE id = $1 AND visibility = 'public_image'", file_id)
        if not row:
            raise HTTPException(status_code=404, detail="Файл не найден.")
    target = (UPLOAD_DIR / Path(row["stored_path"]).name).resolve()
    if not str(target).startswith(str(UPLOAD_DIR) + os.sep) or not target.exists():
        raise HTTPException(status_code=404, detail="Файл отсутствует.")
    return FileResponse(target, media_type=row["mime_type"])


@app.get("/download/{token}")
async def download_digital_file(token: str):
    pool = await get_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT dt.*, f.stored_path, f.original_name, f.mime_type
            FROM download_tokens dt
            JOIN files f ON f.id = dt.file_id
            WHERE dt.token = $1 AND dt.expires_at > NOW()
            """,
            token,
        )
        if not row:
            raise HTTPException(status_code=404, detail="Ссылка выдачи недействительна или истекла.")
        target = (UPLOAD_DIR / Path(row["stored_path"]).name).resolve()
        if not str(target).startswith(str(UPLOAD_DIR) + os.sep) or not target.exists():
            raise HTTPException(status_code=404, detail="Файл недоступен.")
        await conn.execute(
            "UPDATE download_tokens SET downloaded_at = COALESCE(downloaded_at, NOW()), download_count = download_count + 1 WHERE token = $1",
            token,
        )
    return FileResponse(target, media_type=row["mime_type"], filename=row["original_name"])


@app.get("/profile", response_class=HTMLResponse)
async def profile_page(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        uid = optional_user(request)
        user = None
        my_ads = []
        service_orders = []
        orders = []
        if uid:
            user = await conn.fetchrow("SELECT * FROM users WHERE id = $1", uid)
            if user:
                my_ads = await conn.fetch(
                    f"{ADS_SELECT} WHERE a.seller_id = $1 ORDER BY a.id DESC LIMIT 100",
                    uid,
                )
                service_orders = await conn.fetch(
                    "SELECT * FROM service_orders WHERE user_id = $1 ORDER BY id DESC LIMIT 100",
                    uid,
                )
                orders = await conn.fetch(
                    "SELECT * FROM orders WHERE user_id = $1 ORDER BY id DESC LIMIT 50",
                    uid,
                )
        ctx.update({
            "user": user,
            "my_ads": my_ads,
            "service_orders": service_orders,
            "orders": orders,
        })
    return templates.TemplateResponse(request, "profile.html", ctx)


@app.get("/support", response_class=HTMLResponse)
async def support_page(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
    return templates.TemplateResponse(request, "support.html", ctx)


@app.post("/support")
async def support_submit(
    buyer_name: str = Form(...),
    buyer_contact: str = Form(...),
    order_id: str = Form(default=""),
    subject: str = Form(...),
    message: str = Form(...),
    attachment: UploadFile | None = File(default=None),
):
    pool = await get_pool()
    attachment_id = None
    if attachment and attachment.filename:
        UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        ext = Path(attachment.filename).suffix.lower()
        attachment_id = uuid.uuid4()
        stored = f"{attachment_id}{ext}"
        target = (UPLOAD_DIR / stored).resolve()
        if str(target).startswith(str(UPLOAD_DIR) + os.sep):
            target.write_bytes(await attachment.read())

    async with pool.acquire() as conn:
        tid = await conn.fetchval(
            """
            INSERT INTO support_messages (buyer_name, buyer_contact, order_id, subject, status, messages, attachment_file_id)
            VALUES ($1,$2,$3,$4,'new',$5::jsonb,$6)
            RETURNING id
            """,
            buyer_name.strip(),
            buyer_contact.strip(),
            int(order_id) if order_id.isdigit() else None,
            subject.strip(),
            json.dumps([{"sender": "buyer", "text": message}], ensure_ascii=False),
            attachment_id,
        )
        await add_notification(conn, "admin", "support_ticket", f"Новое обращение #{tid}", f"{buyer_name}: {subject}")
    return RedirectResponse(url="/support?sent=1", status_code=303)


@app.get("/legal/{slug}", response_class=HTMLResponse)
async def legal_page(request: Request, slug: str):
    if slug not in LEGAL_PAGES:
        raise HTTPException(status_code=404, detail="Документ не найден.")
    title, summary = LEGAL_PAGES[slug]
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        ctx.update({"doc_slug": slug, "doc_title": title, "doc_summary": summary})
    return templates.TemplateResponse(request, "legal.html", ctx)


# ===========================================================================
# ДОСКА ОБЪЯВЛЕНИЙ: карточка, продажа, избранное, чаты, отзывы, жалобы, оплата услуг
# ===========================================================================

async def _recalc_seller_rating(conn, seller_id: int) -> None:
    row = await conn.fetchrow(
        "SELECT COALESCE(AVG(rating), 0) AS avg_r, COUNT(*) AS cnt FROM reviews WHERE seller_id = $1 AND is_hidden = FALSE",
        seller_id,
    )
    await conn.execute(
        "UPDATE users SET rating = $1, reviews_count = $2 WHERE id = $3",
        round(float(row["avg_r"] or 0), 2),
        int(row["cnt"] or 0),
        seller_id,
    )


@app.get("/ad/{ad_id}", response_class=HTMLResponse)
async def ad_detail(request: Request, ad_id: int):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        ad = await conn.fetchrow(
            f"{ADS_SELECT} WHERE a.id = $1 AND a.status IN ('active', 'sold')",
            ad_id,
        )
        if not ad:
            raise HTTPException(status_code=404, detail="Объявление не найдено или снято с публикации.")
        await conn.execute("UPDATE ads SET views = views + 1 WHERE id = $1", ad_id)
        reviews = await conn.fetch(
            "SELECT * FROM reviews WHERE ad_id = $1 AND is_hidden = FALSE ORDER BY id DESC LIMIT 50",
            ad_id,
        )
        similar = await conn.fetch(
            f"{ADS_SELECT} WHERE a.status = 'active' AND a.id <> $1 "
            "AND (a.game_id = $2 OR a.category_id = $3) ORDER BY a.id DESC LIMIT 4",
            ad_id,
            ad["game_id"],
            ad["category_id"],
        )
        is_fav = False
        uid = optional_user(request)
        if uid:
            is_fav = bool(await conn.fetchval(
                "SELECT 1 FROM favorites WHERE user_id = $1 AND ad_id = $2", uid, ad_id
            ))
        ctx.update({
            "ad": ad,
            "reviews": reviews,
            "similar": similar,
            "is_fav": is_fav,
            "is_owner": bool(uid and uid == ad["seller_id"]),
        })
    return templates.TemplateResponse(request, "ad.html", ctx)


@app.get("/sell", response_class=HTMLResponse)
async def sell_form(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
    return templates.TemplateResponse(request, "sell.html", ctx)


@app.post("/sell")
async def sell_submit(
    request: Request,
    title: str = Form(...),
    category_id: str = Form(default=""),
    game_id: str = Form(default=""),
    price_rub: str = Form(...),
    old_price_rub: str = Form(default=""),
    description: str = Form(default=""),
    delivery_method: str = Form(default=""),
    city: str = Form(default=""),
    quantity: int = Form(default=1),
    contact_telegram: str = Form(default=""),
    contact_phone: str = Form(default=""),
    is_autodelivery: str | None = Form(default=None),
    promote: str | None = Form(default=None),
    images: list[UploadFile] | None = File(default=None),
    uid: int = Depends(require_user),
):
    try:
        price = Decimal(price_rub.replace(",", "."))
    except Exception:
        raise HTTPException(status_code=400, detail="Некорректная цена.")
    if price < 0:
        raise HTTPException(status_code=400, detail="Цена не может быть отрицательной.")
    old_price = None
    if old_price_rub.strip():
        try:
            old_price = Decimal(old_price_rub.replace(",", "."))
        except Exception:
            old_price = None

    pool = await get_pool()
    async with pool.acquire() as conn:
        seller = await conn.fetchrow("SELECT * FROM users WHERE id = $1", uid)
        if not seller or seller["is_banned"]:
            raise HTTPException(status_code=403, detail="Аккаунт недоступен.")
        async with conn.transaction():
            image_ids: list[str] = []
            if images:
                for img in images[:5]:
                    if not img or not img.filename:
                        continue
                    ext = Path(img.filename).suffix.lower()
                    if ext not in {".jpg", ".jpeg", ".png", ".webp", ".gif"}:
                        continue
                    content = await img.read()
                    if len(content) > 8 * 1024 * 1024:
                        continue
                    fid = uuid.uuid4()
                    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
                    (UPLOAD_DIR / f"{fid}{ext}").write_bytes(content)
                    await conn.execute(
                        """
                        INSERT INTO files (id, original_name, stored_path, mime_type, size_bytes, visibility, uploaded_by_login)
                        VALUES ($1,$2,$3,$4,$5,'public_image',$6)
                        """,
                        fid, Path(img.filename).name, f"{fid}{ext}",
                        img.content_type or "image/jpeg", len(content), f"user:{uid}",
                    )
                    image_ids.append(str(fid))

            ad_id = await conn.fetchval(
                """
                INSERT INTO ads (
                    seller_id, category_id, game_id, title, description, price_rub, old_price_rub,
                    city, delivery_method, quantity, images, is_autodelivery, status
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,'draft')
                RETURNING id
                """,
                uid,
                int(category_id) if category_id.isdigit() else None,
                int(game_id) if game_id.isdigit() else None,
                title.strip()[:140],
                description.strip()[:5000],
                price,
                old_price,
                city.strip()[:80],
                (delivery_method.strip() or (f"Telegram: {contact_telegram.strip()}" if contact_telegram.strip() else "") or (f"Тел: {contact_phone.strip()}" if contact_phone.strip() else ""))[:200],
                max(0, min(9999, quantity)),
                json.dumps(image_ids, ensure_ascii=False),
                is_autodelivery == "1",
            )
            await conn.execute("UPDATE users SET is_seller = TRUE WHERE id = $1", uid)

            tariffs = {r["type"]: r for r in await conn.fetch("SELECT * FROM service_tariffs WHERE is_active = TRUE")}
            listing_price = Decimal(str(tariffs["listing"]["price_rub"])) if "listing" in tariffs else Decimal("100")
            free_quota = int((await fetch_kv(conn, "settings")).get("free_listing_quota", "0") or 0)
            seller_ads = await conn.fetchval("SELECT COUNT(*) FROM ads WHERE seller_id = $1", uid)
            charge_listing = seller_ads > free_quota
            promote_wanted = promote == "1" and "promotion" in tariffs
            promo_price = Decimal(str(tariffs["promotion"]["price_rub"])) if promote_wanted else Decimal("0")
            total = (listing_price if charge_listing else Decimal("0")) + promo_price

            if total <= 0:
                await conn.execute("UPDATE ads SET status = 'moderation' WHERE id = $1", ad_id)
                await add_notification(conn, "admin", "ad_moderation", f"Новое объявление #{ad_id}", f"«{title.strip()}» ждёт модерации.")
                await write_audit(conn, f"user:{uid}", "user", "ad_created", f"ad:{ad_id}", f"Объявление «{title.strip()}» (бесплатный лимит)", _client_ip(request))
                return RedirectResponse(url=f"/ad/{ad_id}?moderation=1", status_code=303)

            order_id = await conn.fetchval(
                """
                INSERT INTO orders (user_id, buyer_name, buyer_email, buyer_telegram_id, subtotal_rub, total_rub, payment_method, status, accepted_offer_at, accepted_ip)
                VALUES ($1,$2,$3,$4,$5,$5,'robokassa','pending',NOW(),$6) RETURNING id
                """,
                uid, seller["name"], seller["email"] or "", seller["telegram_id"], total, _client_ip(request),
            )
            await conn.execute(
                """
                INSERT INTO order_items (order_id, item_type, ref_id, title, unit_price_rub, quantity)
                VALUES ($1,'service',0,$2,$3,1)
                """,
                order_id, f"Услуги платформы для объявления #{ad_id}", total,
            )
            service_order_ids = []
            if charge_listing:
                so = await conn.fetchval(
                    """
                    INSERT INTO service_orders (user_id, ad_id, service_type, amount_rub, duration_days, status, provider, order_id)
                    VALUES ($1,$2,'listing',$3,$4,'pending','robokassa',$5) RETURNING id
                    """,
                    uid, ad_id, listing_price, tariffs.get("listing", {}).get("duration_days", 30) if "listing" in tariffs else 30, order_id,
                )
                service_order_ids.append(so)
            if promote_wanted:
                so = await conn.fetchval(
                    """
                    INSERT INTO service_orders (user_id, ad_id, service_type, amount_rub, duration_days, status, provider, order_id)
                    VALUES ($1,$2,'promotion',$3,$4,'pending','robokassa',$5) RETURNING id
                    """,
                    uid, ad_id, promo_price, tariffs["promotion"]["duration_days"], order_id,
                )
                service_order_ids.append(so)
            await write_audit(conn, f"user:{uid}", "user", "ad_created", f"ad:{ad_id}", f"Объявление «{title.strip()}» к оплате {total} ₽", _client_ip(request))

    if rk_configured():
        return RedirectResponse(url=build_payment_url(order_id, total, f"Размещение/продвижение #{ad_id}"), status_code=303)
    # Robokassa не настроена (dev) — подтверждаем сразу
    async with pool.acquire() as conn:
        async with conn.transaction():
            await conn.execute("UPDATE orders SET status = 'paid', updated_at = NOW() WHERE id = $1", order_id)
            for so_id in service_order_ids:
                so = await conn.fetchrow("SELECT * FROM service_orders WHERE id = $1", so_id)
                await fulfill_service_order(conn, so)
    return RedirectResponse(url=f"/robokassa/success?InvId={order_id}", status_code=303)


@app.post("/api/ads/{ad_id}/status")
async def set_ad_status(request: Request, ad_id: int, status_val: str = Form(..., alias="status"), uid: int = Depends(require_user)):
    if status_val not in ("sold", "archived", "active"):
        raise HTTPException(status_code=400, detail="Недопустимый статус.")
    pool = await get_pool()
    async with pool.acquire() as conn:
        owner = await conn.fetchval("SELECT seller_id FROM ads WHERE id = $1", ad_id)
        if owner != uid:
            raise HTTPException(status_code=403, detail="Нет доступа к объявлению.")
        await conn.execute("UPDATE ads SET status = $1, updated_at = NOW() WHERE id = $2", status_val, ad_id)
        await write_audit(conn, f"user:{uid}", "seller", "ad_status", f"ad:{ad_id}", f"Статус → {status_val}", _client_ip(request))
    return RedirectResponse(url="/profile#ads", status_code=303)


@app.post("/api/favorites/toggle")
async def toggle_favorite(request: Request, ad_id: int = Form(...), uid: int = Depends(require_user)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        exists = await conn.fetchval("SELECT 1 FROM favorites WHERE user_id = $1 AND ad_id = $2", uid, ad_id)
        if exists:
            await conn.execute("DELETE FROM favorites WHERE user_id = $1 AND ad_id = $2", uid, ad_id)
            active = False
        else:
            await conn.execute("INSERT INTO favorites (user_id, ad_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", uid, ad_id)
            active = True
    return JSONResponse({"active": active})


@app.get("/favorites", response_class=HTMLResponse)
async def favorites_page(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        uid = optional_user(request)
        ads = []
        if uid:
            ads = await conn.fetch(
                f"{ADS_SELECT} JOIN favorites f ON f.ad_id = a.id WHERE f.user_id = $1 ORDER BY f.id DESC",
                uid,
            )
        ctx["ads"] = ads
        ctx["fav_ids"] = {a["id"] for a in ads}
    return templates.TemplateResponse(request, "favorites.html", ctx)


@app.post("/api/reports")
async def create_report(request: Request, ad_id: int = Form(...), reason: str = Form(...), uid: int = Depends(require_user)):
    if len(reason.strip()) < 5:
        raise HTTPException(status_code=400, detail="Опишите причину жалобы.")
    pool = await get_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            "INSERT INTO reports (ad_id, reporter_id, reason) VALUES ($1,$2,$3)",
            ad_id, uid, reason.strip()[:1000],
        )
        await add_notification(conn, "admin", "report", "Новая жалоба", f"Жалоба на объявление #{ad_id}: {reason.strip()[:120]}")
        await write_audit(conn, f"user:{uid}", "user", "report_created", f"ad:{ad_id}", reason.strip()[:200], _client_ip(request))
    return RedirectResponse(url=f"/ad/{ad_id}?reported=1", status_code=303)


@app.post("/api/chats/open")
async def open_chat(request: Request, ad_id: int = Form(...), uid: int = Depends(require_user)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ad = await conn.fetchrow("SELECT id, seller_id, title FROM ads WHERE id = $1", ad_id)
        if not ad:
            raise HTTPException(status_code=404, detail="Объявление не найдено.")
        if ad["seller_id"] == uid:
            return RedirectResponse(url=f"/chat/0", status_code=303)
        chat_id = await conn.fetchval("SELECT id FROM chats WHERE ad_id = $1 AND buyer_id = $2 AND seller_id = $3", ad_id, uid, ad["seller_id"])
        if not chat_id:
            chat_id = await conn.fetchval(
                "INSERT INTO chats (ad_id, buyer_id, seller_id) VALUES ($1,$2,$3) RETURNING id",
                ad_id, uid, ad["seller_id"],
            )
    return RedirectResponse(url=f"/chat/{chat_id}", status_code=303)


@app.get("/chats", response_class=HTMLResponse)
async def chats_page(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        uid = optional_user(request)
        chat_rows = []
        if uid:
            chat_rows = await conn.fetch(
                """
                SELECT c.*, a.title AS ad_title, a.images AS ad_images,
                       buyer.name AS buyer_name, seller.name AS seller_name,
                       (SELECT text FROM messages WHERE chat_id = c.id ORDER BY id DESC LIMIT 1) AS last_text,
                       (SELECT COUNT(*) FROM messages WHERE chat_id = c.id AND sender_id <> $1 AND is_read = FALSE) AS unread
                FROM chats c
                LEFT JOIN ads a ON a.id = c.ad_id
                LEFT JOIN users buyer ON buyer.id = c.buyer_id
                LEFT JOIN users seller ON seller.id = c.seller_id
                WHERE c.buyer_id = $1 OR c.seller_id = $1
                ORDER BY c.last_message_at DESC
                """,
                uid,
            )
        ctx["chat_rows"] = chat_rows
    return templates.TemplateResponse(request, "chats.html", ctx)


@app.get("/chat/{chat_id}", response_class=HTMLResponse)
async def chat_room(request: Request, chat_id: int):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        uid = optional_user(request)
        chat = await conn.fetchrow(
            """
            SELECT c.*, a.title AS ad_title, a.price_rub AS ad_price, a.id AS ad_id,
                   buyer.name AS buyer_name, seller.name AS seller_name
            FROM chats c
            LEFT JOIN ads a ON a.id = c.ad_id
            LEFT JOIN users buyer ON buyer.id = c.buyer_id
            LEFT JOIN users seller ON seller.id = c.seller_id
            WHERE c.id = $1
            """,
            chat_id,
        )
        if not chat or not uid or uid not in (chat["buyer_id"], chat["seller_id"]):
            raise HTTPException(status_code=403, detail="Чат недоступен.")
        await conn.execute(
            "UPDATE messages SET is_read = TRUE WHERE chat_id = $1 AND sender_id <> $2",
            chat_id, uid,
        )
        msgs = await conn.fetch(
            "SELECT m.*, u.name AS sender_name FROM messages m LEFT JOIN users u ON u.id = m.sender_id WHERE m.chat_id = $1 ORDER BY m.id",
            chat_id,
        )
        ctx.update({"chat": chat, "msgs": msgs, "my_id": uid})
    return templates.TemplateResponse(request, "chat.html", ctx)


@app.post("/chat/{chat_id}/send")
async def chat_send(request: Request, chat_id: int, text: str = Form(...), uid: int = Depends(require_user)):
    text = text.strip()[:3000]
    if not text:
        raise HTTPException(status_code=400, detail="Пустое сообщение.")
    pool = await get_pool()
    async with pool.acquire() as conn:
        chat = await conn.fetchrow("SELECT * FROM chats WHERE id = $1", chat_id)
        if not chat or uid not in (chat["buyer_id"], chat["seller_id"]):
            raise HTTPException(status_code=403, detail="Чат недоступен.")
        await conn.execute("INSERT INTO messages (chat_id, sender_id, text) VALUES ($1,$2,$3)", chat_id, uid, text)
        await conn.execute("UPDATE chats SET last_message_at = NOW() WHERE id = $1", chat_id)
        peer_id = chat["seller_id"] if uid == chat["buyer_id"] else chat["buyer_id"]
        await add_notification(conn, "buyer", "new_message", "Новое сообщение", text[:120], peer_id)
    return RedirectResponse(url=f"/chat/{chat_id}", status_code=303)


@app.post("/api/reviews")
async def create_ad_review(request: Request, ad_id: int = Form(...), rating: int = Form(...), text: str = Form(...), uid: int = Depends(require_user)):
    rating = max(1, min(5, rating))
    text = text.strip()
    if len(text) < 5:
        raise HTTPException(status_code=400, detail="Отзыв слишком короткий.")
    pool = await get_pool()
    async with pool.acquire() as conn:
        ad = await conn.fetchrow("SELECT id, seller_id FROM ads WHERE id = $1", ad_id)
        if not ad:
            raise HTTPException(status_code=404, detail="Объявление не найдено.")
        if ad["seller_id"] == uid:
            raise HTTPException(status_code=400, detail="Нельзя оставить отзыв на своё объявление.")
        interacted = await conn.fetchval("SELECT 1 FROM chats WHERE ad_id = $1 AND buyer_id = $2", ad_id, uid)
        if not interacted:
            raise HTTPException(status_code=403, detail="Отзыв доступен только после взаимодействия с продавцом (сделки).")
        exists = await conn.fetchval("SELECT 1 FROM reviews WHERE ad_id = $1 AND user_id = $2", ad_id, uid)
        if exists:
            raise HTTPException(status_code=400, detail="Вы уже оставили отзыв по этому объявлению.")
        buyer = await conn.fetchrow("SELECT name FROM users WHERE id = $1", uid)
        await conn.execute(
            """
            INSERT INTO reviews (ad_id, seller_id, user_id, buyer_name, rating, text)
            VALUES ($1,$2,$3,$4,$5,$6)
            """,
            ad_id, ad["seller_id"], uid, buyer["name"], rating, text[:1000],
        )
        await _recalc_seller_rating(conn, ad["seller_id"])
        await add_notification(conn, "buyer", "new_review", "Новый отзыв", f"{rating}/5: {text[:100]}", ad["seller_id"])
    return RedirectResponse(url=f"/ad/{ad_id}#reviews", status_code=303)


@app.get("/pay/service/{service_order_id}")
async def pay_service(request: Request, service_order_id: int, method: str = "robokassa", uid: int = Depends(require_user)):
    pool = await get_pool()
    async with pool.acquire() as conn:
        so = await conn.fetchrow("SELECT * FROM service_orders WHERE id = $1", service_order_id)
        if not so or so["user_id"] != uid:
            raise HTTPException(status_code=404, detail="Услуга не найдена.")
        if so["status"] == "done":
            return RedirectResponse(url="/profile#ads", status_code=303)
        order_id = so["order_id"]
        amount = Decimal(str(so["amount_rub"]))
        if method == "stars":
            link = await _create_stars_invoice_link(order_id, amount, f"Услуга ARTIKSHOP #{service_order_id}")
            if link:
                return RedirectResponse(url=link, status_code=303)
        if rk_configured():
            return RedirectResponse(url=build_payment_url(order_id, amount, f"Услуга ARTIKSHOP #{service_order_id}"), status_code=303)
        async with conn.transaction():
            await conn.execute("UPDATE orders SET status = 'paid', updated_at = NOW() WHERE id = $1", order_id)
            await fulfill_service_order(conn, so)
    return RedirectResponse(url=f"/robokassa/success?InvId={order_id}", status_code=303)


async def _create_stars_invoice_link(order_id: int, amount_rub: Decimal, title: str) -> str | None:
    """Create a Telegram Stars invoice link via Bot API (used by the Mini App)."""
    token = os.environ.get("BOT_TOKEN", "")
    if not token:
        return None
    import httpx

    stars_rate = os.environ.get("STARS_RATE_RUB", "1.7")
    try:
        stars = max(1, int(Decimal(str(amount_rub)) / Decimal(stars_rate)))
    except Exception:
        stars = max(1, int(amount_rub))
    payload = {
        "title": title[:32],
        "description": title[:255],
        "payload": f"svc:{order_id}",
        "currency": "XTR",
        "prices": [{"label": title[:32], "amount": stars}],
    }
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.post(f"https://api.telegram.org/bot{token}/createInvoiceLink", json=payload)
            data = r.json()
            if data.get("ok"):
                return data["result"]
    except Exception:
        return None
    return None
