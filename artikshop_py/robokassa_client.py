"""Robokassa MD5 signature builder and Result URL verifier."""
import hashlib
import hmac
import os
from decimal import Decimal
from urllib.parse import urlencode

MERCHANT_LOGIN = os.environ.get("ROBOKASSA_LOGIN", "")
PASS1 = os.environ.get("ROBOKASSA_PASS1", "")
PASS2 = os.environ.get("ROBOKASSA_PASS2", "")
IS_TEST = os.environ.get("ROBOKASSA_TEST", "1") == "1"


def is_configured() -> bool:
    return bool(MERCHANT_LOGIN and PASS1 and PASS2)


def build_payment_url(order_id: int, amount_rub: Decimal, description: str) -> str:
    out_sum = f"{amount_rub:.2f}"
    sig_raw = f"{MERCHANT_LOGIN}:{out_sum}:{order_id}:{PASS1}"
    signature = hashlib.md5(sig_raw.encode("utf-8")).hexdigest()
    params = {
        "MerchantLogin": MERCHANT_LOGIN,
        "OutSum": out_sum,
        "InvId": str(order_id),
        "Description": description[:100],
        "SignatureValue": signature,
        "IsTest": "1" if IS_TEST else "0",
    }
    return f"https://auth.robokassa.ru/Merchant/Index.aspx?{urlencode(params)}"


def verify_result_signature(out_sum: str, inv_id: str, incoming_signature: str) -> bool:
    if not PASS2:
        return False
    expected = hashlib.md5(f"{out_sum}:{inv_id}:{PASS2}".encode("utf-8")).hexdigest()
    return hmac.compare_digest(expected.lower(), (incoming_signature or "").strip().lower())
