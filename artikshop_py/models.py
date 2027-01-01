"""Pydantic models for ARTIKSHOP FastAPI endpoints."""
from decimal import Decimal
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field


class CartItemIn(BaseModel):
    type: Literal["product", "service"]
    ref_id: int = Field(gt=0)
    quantity: int = Field(default=1, ge=1, le=99)


class PromoCheckIn(BaseModel):
    items: list[CartItemIn] = Field(min_length=1)
    promocode: str = Field(default="", max_length=64)


class OrderCreateIn(BaseModel):
    buyer_name: str = Field(min_length=2, max_length=120)
    buyer_email: EmailStr
    buyer_telegram_id: Optional[str] = Field(default="", max_length=32)
    comment: str = Field(default="", max_length=1500)
    promocode: str = Field(default="", max_length=64)
    payment_method: Literal["robokassa", "stars"]
    accepted_offer: bool
    items: list[CartItemIn] = Field(min_length=1)


class DisputeIn(BaseModel):
    reason: str = Field(min_length=5, max_length=1000)


class ReviewIn(BaseModel):
    product_id: int = Field(gt=0)
    rating: int = Field(ge=1, le=5)
    text: str = Field(min_length=5, max_length=1000)


class ProductIn(BaseModel):
    category_id: int = Field(gt=0)
    title: str = Field(min_length=2, max_length=140)
    short_description: str = Field(default="", max_length=260)
    full_description: str = Field(default="", max_length=5000)
    price_rub: Decimal = Field(ge=0)
    price_stars: int = Field(default=0, ge=0)
    image_file_id: Optional[str] = None
    digital_file_id: Optional[str] = None
    whats_included: str = Field(default="", max_length=1500)
    delivery_term: str = Field(default="Мгновенная автовыдача", max_length=180)
    terms: str = Field(default="", max_length=1500)
    stock: Optional[int] = Field(default=None, ge=0)
    status: Literal["draft", "published", "hidden"] = "draft"
    is_verified: bool = False


class ServiceIn(BaseModel):
    category_id: int = Field(gt=0)
    title: str = Field(min_length=2, max_length=140)
    short_description: str = Field(default="", max_length=260)
    full_description: str = Field(default="", max_length=5000)
    price_rub: Decimal = Field(ge=0)
    price_stars: int = Field(default=0, ge=0)
    delivery_term: str = Field(default="", max_length=180)
    examples_text: str = Field(default="", max_length=1500)
    accepting_orders: bool = True
    status: Literal["draft", "published", "hidden"] = "draft"


class CategoryIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    slug: Optional[str] = Field(default=None, max_length=80)
    description: str = Field(default="", max_length=250)
    sort_order: int = 0


class PromocodeIn(BaseModel):
    code: str = Field(min_length=2, max_length=40)
    discount_type: Literal["percent", "fixed"]
    value: Decimal = Field(gt=0)
    max_uses: Optional[int] = Field(default=None, gt=0)
    expires_at: Optional[str] = None
    is_active: bool = True


class BroadcastIn(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    audience: Literal["all", "active", "buyers"]
    message_text: str = Field(min_length=5, max_length=3000)
    button_text: str = Field(default="", max_length=64)
    button_url: str = Field(default="", max_length=300)


class StaffIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    login: str = Field(min_length=3, max_length=40)
    telegram_id: int
    role_code: Literal["admin", "order_manager", "service_specialist", "support_specialist"]
    password: str = Field(min_length=8, max_length=128)


# ---------------------------------------------------------------------------
# Доска объявлений + каталог игр
# ---------------------------------------------------------------------------
class AdIn(BaseModel):
    title: str = Field(min_length=3, max_length=140)
    category_id: Optional[int] = Field(default=None, gt=0)
    game_id: Optional[int] = Field(default=None, gt=0)
    price_rub: Decimal = Field(ge=0)
    old_price_rub: Optional[Decimal] = Field(default=None, ge=0)
    description: str = Field(default="", max_length=5000)
    delivery_method: str = Field(default="", max_length=200)
    city: str = Field(default="", max_length=80)
    quantity: int = Field(default=1, ge=0, le=9999)
    images: list[str] = Field(default_factory=list, max_length=5)
    is_autodelivery: bool = False
    contact_telegram: str = Field(default="", max_length=120)
    contact_phone: str = Field(default="", max_length=40)
    pay_listing: bool = True
    promote: bool = False
    status: Literal["draft", "moderation"] = "moderation"


class GameIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    slug: Optional[str] = Field(default=None, max_length=80)
    image_file_id: Optional[str] = None
    sort_order: int = 0
    is_active: bool = True


class ServiceTariffIn(BaseModel):
    type: Literal["listing", "promotion", "subscription", "package"]
    title: str = Field(min_length=2, max_length=120)
    price_rub: Decimal = Field(ge=0)
    price_stars: int = Field(default=0, ge=0)
    duration_days: int = Field(default=30, ge=1, le=3650)
    is_active: bool = True


class ReportIn(BaseModel):
    ad_id: int = Field(gt=0)
    reason: str = Field(min_length=5, max_length=1000)


class ChatMessageIn(BaseModel):
    chat_id: int = Field(gt=0)
    text: str = Field(min_length=1, max_length=3000)


class AdReviewIn(BaseModel):
    ad_id: int = Field(gt=0)
    rating: int = Field(ge=1, le=5)
    text: str = Field(min_length=5, max_length=1000)


class ModerationIn(BaseModel):
    action: Literal["approve", "reject"]
    reason: str = Field(default="", max_length=500)
