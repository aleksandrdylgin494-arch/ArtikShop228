"""ARTIKSHOP — Main FastAPI Server (Jinja2 + PostgreSQL 16 + Robokassa + Auto-delivery)."""
import json
import os
import secrets
import uuid
from contextlib import asynccontextmanager
from decimal import Decimal
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Form, HTTPException, Request, UploadFile, File
from fastapi.responses import FileResponse, HTMLResponse, PlainTextResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from admin import router as admin_router
from db import add_notification, close_db, fetch_kv, get_pool, init_db, write_audit
from receipts import register_receipt_for_order
from robokassa_client import build_payment_url, is_configured as rk_configured, verify_result_signature
from tasks import start_scheduler, stop_scheduler

load_dotenv()

UPLOAD_DIR = Path(os.environ.get("UPLOAD_DIR", "/opt/artikshop/uploads")).resolve()
SITE_URL = os.environ.get("SITE_URL", "https://artikshop.ru")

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
app.mount("/static", StaticFiles(directory="static"), name="static")
app.include_router(admin_router)


async def _base_ctx(request: Request, conn) -> dict:
    design = await fetch_kv(conn, "design_settings")
    settings = await fetch_kv(conn, "settings")
    categories = await conn.fetch("SELECT * FROM categories WHERE is_active = TRUE ORDER BY sort_order, id")
    return {
        "request": request,
        "design": design,
        "settings": settings,
        "categories": categories,
        "legal_pages": LEGAL_PAGES,
        "site_url": SITE_URL,
    }


def _client_ip(request: Request) -> str | None:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else None


@app.get("/robots.txt", response_class=PlainTextResponse)
async def robots_txt():
    return "User-agent: *\nDisallow: /admin\nDisallow: /download/\n"


@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        products = await conn.fetch("SELECT * FROM products WHERE status = 'published' ORDER BY id DESC LIMIT 6")
        services = await conn.fetch("SELECT * FROM services WHERE status = 'published' ORDER BY id DESC LIMIT 6")
        ctx.update({"products": products, "services": services})
    return templates.TemplateResponse("index.html", ctx)


@app.get("/catalog", response_class=HTMLResponse)
async def catalog(request: Request, category: str | None = None, q: str | None = None):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        params = []
        clauses = ["p.status = 'published'"]
        if category:
            params.append(category)
            clauses.append(f"c.slug = ${len(params)}")
        if q:
            params.append(f"%{q.strip()}%")
            clauses.append(f"(p.title ILIKE ${len(params)} OR p.short_description ILIKE ${len(params)})")
        sql = f"""
            SELECT p.*, c.name AS category_name, c.slug AS category_slug
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id
            WHERE {' AND '.join(clauses)}
            ORDER BY p.id DESC
        """
        products = await conn.fetch(sql, *params)
        ctx.update({"products": products, "active_category": category or "", "query": q or ""})
    return templates.TemplateResponse("catalog.html", ctx)


@app.get("/services", response_class=HTMLResponse)
async def services_page(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        ctx["services"] = await conn.fetch(
            "SELECT s.*, c.name AS category_name FROM services s LEFT JOIN categories c ON c.id = s.category_id WHERE s.status = 'published' ORDER BY s.id DESC"
        )
    return templates.TemplateResponse("services.html", ctx)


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
    return templates.TemplateResponse("product.html", ctx)


@app.get("/cart", response_class=HTMLResponse)
async def cart_page(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
    return templates.TemplateResponse("cart.html", ctx)


@app.get("/checkout", response_class=HTMLResponse)
async def checkout_page(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
    return templates.TemplateResponse("checkout.html", ctx)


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
    return templates.TemplateResponse("success.html", ctx)


@app.get("/robokassa/fail", response_class=HTMLResponse)
async def robokassa_fail(request: Request, InvId: int | None = None):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        ctx["order_id"] = InvId
    return templates.TemplateResponse("fail.html", ctx)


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
async def profile_page(request: Request, email: str | None = None):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
        user = None
        orders = []
        if email:
            user = await conn.fetchrow("SELECT * FROM users WHERE LOWER(email) = LOWER($1)", email.strip())
            if user:
                orders = await conn.fetch("SELECT * FROM orders WHERE user_id = $1 ORDER BY id DESC", user["id"])
        ctx.update({"user": user, "orders": orders, "search_email": email or ""})
    return templates.TemplateResponse("profile.html", ctx)


@app.get("/support", response_class=HTMLResponse)
async def support_page(request: Request):
    pool = await get_pool()
    async with pool.acquire() as conn:
        ctx = await _base_ctx(request, conn)
    return templates.TemplateResponse("support.html", ctx)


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
    return templates.TemplateResponse("legal.html", ctx)
