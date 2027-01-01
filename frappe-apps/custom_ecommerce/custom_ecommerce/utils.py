"""Helpers shared across the custom_ecommerce API.

All public methods below are imported/used by the whitelisted API modules.
"""
from __future__ import annotations

import re
import time
from typing import Any

import frappe
from frappe import _

from custom_ecommerce.constants import APP_NAME, INTEGRATION_ROLE

DEFAULT_PAGE_LENGTH = 20
MAX_PAGE_LENGTH = 100


class EcommerceError(frappe.ValidationError):
    """Base validation error for the e-commerce API."""


def get_page_args() -> tuple[int, int]:
    """Return (start, page_length) from the request with sane bounds."""
    try:
        start = max(0, int(frappe.form_dict.get("start") or 0))
    except (TypeError, ValueError):
        start = 0
    try:
        page_length = int(frappe.form_dict.get("page_length") or DEFAULT_PAGE_LENGTH)
    except (TypeError, ValueError):
        page_length = DEFAULT_PAGE_LENGTH
    page_length = max(1, min(page_length, MAX_PAGE_LENGTH))
    return start, page_length


def paginate(records: list[Any], start: int, page_length: int) -> list[Any]:
    """Slice a materialized list. Use DB limits where possible instead."""
    return records[start : start + page_length]


def bad_request(message: str) -> None:
    frappe.throw(_(message), EcommerceError)


def forbidden(message: str = "You do not have permission to perform this action.") -> None:
    frappe.throw(_(message), frappe.PermissionError)


def not_found(message: str = "Not found.") -> None:
    frappe.throw(_(message), frappe.DoesNotExistError)


def require_integration() -> None:
    """Ensure the caller is the least-privilege integration account (or admin)."""
    user = frappe.session.user
    if user == "Guest":
        forbidden("Authentication required.")
    roles = frappe.get_roles(user)
    if INTEGRATION_ROLE not in roles and "System Manager" not in roles:
        forbidden("This endpoint requires the Ecommerce API integration account.")


def require_admin() -> None:
    """Ensure the caller has System Manager privileges."""
    user = frappe.session.user
    if user == "Guest":
        forbidden("Authentication required.")
    if "System Manager" not in frappe.get_roles(user):
        forbidden("Administrator role required.")


def is_admin() -> bool:
    return "System Manager" in frappe.get_roles(frappe.session.user)


def clean_text(value: Any, max_len: int = 255) -> str:
    if value is None:
        return ""
    return str(value).strip()[:max_len]


def validate_currency(currency: str | None) -> str:
    from custom_ecommerce.settings import get_ecommerce_settings

    settings = get_ecommerce_settings()
    expected = settings.currency or "UGX"
    if currency and currency != expected:
        bad_request(f"Unsupported currency {currency}. Expected {expected}.")
    return expected


def validate_amount(amount: Any) -> float:
    """Return a positive, rounded amount or raise."""
    try:
        value = round(float(amount), 2)
    except (TypeError, ValueError):
        bad_request("Invalid amount.")
    if value <= 0:
        bad_request("Amount must be greater than zero.")
    return value


def sanitize_search_term(term: Any) -> str:
    term = clean_text(term, 100)
    # Escape LIKE wildcards to prevent wildcard injection from user input.
    return re.sub(r"[%_]", lambda m: "\\" + m.group(0), term)


def now() -> str:
    return frappe.utils.now()


def today() -> str:
    return frappe.utils.today()


# ---------------------------------------------------------------------------
# Rate limiting (cache-backed sliding window)
# ---------------------------------------------------------------------------
def rate_limit(key: str, limit: int = 60, window_seconds: int = 60) -> None:
    """Enforce a simple fixed-window rate limit using frappe.cache.

    Keyed by a caller-provided identifier (e.g. user or IP). Raises
    frappe.ValidationError when the limit is exceeded.
    """
    cache_key = f"{APP_NAME}:rl:{key}:{int(time.time() // window_seconds)}"
    cache = frappe.cache()
    count = cache.get(cache_key) or 0
    if count >= limit:
        frappe.throw(_("Too many requests. Please slow down."), frappe.ValidationError)
    cache.set(cache_key, count + 1, ex=window_seconds * 2)


def client_ip() -> str:
    """Best-effort client IP from the request context."""
    headers = getattr(frappe.local, "request", None)
    if headers is not None and hasattr(headers, "headers"):
        xff = headers.headers.get("X-Forwarded-For")
        if xff:
            return xff.split(",")[0].strip()
        return headers.headers.get("X-Real-IP") or "unknown"
    return "unknown"


def request_identifier() -> str:
    return f"{frappe.session.user}:{client_ip()}"
