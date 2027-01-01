"""Public storefront endpoints (read-only catalogue data).

All data is sourced from ERPNext native DocTypes — no duplicate database.
"""
from __future__ import annotations

import frappe

from custom_ecommerce.constants import APP_NAME
from custom_ecommerce.settings import get_ecommerce_settings
from custom_ecommerce.stock import get_default_warehouse, get_stock_details
from custom_ecommerce.utils import (
    get_page_args,
    rate_limit,
    request_identifier,
    require_integration,
    sanitize_search_term,
)

PRODUCT_FIELDS = [
    "name", "item_code", "item_name", "item_group", "description",
    "website_image", "thumbnail", "published", "route",
]


def _default_price_list() -> str | None:
    settings = get_ecommerce_settings()
    return settings.default_price_list or frappe.db.get_single_value("Selling Settings", "selling_price_list")


def _price_map(item_codes: list[str]) -> dict[str, dict]:
    price_list = _default_price_list()
    if not price_list or not item_codes:
        return {}
    prices = frappe.get_all(
        "Item Price",
        filters={
            "item_code": ("in", item_codes),
            "price_list": price_list,
            "selling": 1,
        },
        fields=["item_code", "price_list_rate", "currency"],
        order_by="creation desc",
    )
    result: dict[str, dict] = {}
    for p in prices:
        if p.item_code not in result:
            result[p.item_code] = {
                "rate": float(p.price_list_rate or 0),
                "currency": p.currency,
                "price_list": price_list,
            }
    return result


def _serialize_product(website_item: dict, price: dict | None, stock: dict | None) -> dict:
    return {
        "item_code": website_item["item_code"],
        "name": website_item["item_name"],
        "item_group": website_item["item_group"],
        "description": website_item.get("description"),
        "image": website_item.get("website_image") or website_item.get("thumbnail"),
        "thumbnail": website_item.get("thumbnail"),
        "route": website_item.get("route"),
        "price": price or {"rate": None, "currency": get_ecommerce_settings().currency or "UGX"},
        "stock": stock,
    }


@frappe.whitelist(allow_guest=False)
def get_products() -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=120)
    start, page_length = get_page_args()

    category = frappe.form_dict.get("item_group")
    search = sanitize_search_term(frappe.form_dict.get("search"))
    min_price = frappe.form_dict.get("min_price")
    max_price = frappe.form_dict.get("max_price")

    filters = {"published": 1}
    or_filters = None
    if search:
        or_filters = [
            {"item_name": ("like", f"%{search}%")},
            {"item_code": ("like", f"%{search}%")},
            {"description": ("like", f"%{search}%")},
        ]

    website_items = frappe.get_all(
        "Website Item",
        filters=filters,
        or_filters=or_filters,
        fields=PRODUCT_FIELDS,
        start=start,
        limit_page_length=page_length,
        order_by="item_name asc",
    )
    if category:
        website_items = [w for w in website_items if w["item_group"] == category]

    item_codes = [w["item_code"] for w in website_items]
    prices = _price_map(item_codes)
    stock = get_stock_details(item_codes, get_default_warehouse())

    items = [_serialize_product(w, prices.get(w["item_code"]), stock.get(w["item_code"])) for w in website_items]

    if min_price is not None or max_price is not None:
        items = _filter_by_price(items, min_price, max_price)

    total = _count_products(category, search)
    return {"data": items, "start": start, "page_length": page_length, "total": total}


def _filter_by_price(items: list[dict], min_price, max_price) -> list[dict]:
    def _keep(item):
        rate = item["price"]["rate"]
        if rate is None:
            return False
        if min_price is not None and rate < float(min_price):
            return False
        if max_price is not None and rate > float(max_price):
            return False
        return True

    return [i for i in items if _keep(i)]


def _count_products(category: str | None, search: str | None) -> int:
    filters = {"published": 1}
    or_filters = None
    if search:
        or_filters = [
            {"item_name": ("like", f"%{search}%")},
            {"item_code": ("like", f"%{search}%")},
        ]
    return frappe.db.count("Website Item", filters=filters, or_filters=or_filters)


@frappe.whitelist(allow_guest=False)
def get_product(item_code: str | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=120)
    item_code = (item_code or frappe.form_dict.get("item_code") or "").strip()
    if not item_code:
        frappe.throw("item_code is required.", frappe.ValidationError)

    website_item = frappe.db.get_value(
        "Website Item", {"item_code": item_code}, PRODUCT_FIELDS, as_dict=True
    )
    if not website_item:
        frappe.throw("Product not found.", frappe.DoesNotExistError)

    item = frappe.get_doc("Item", item_code)
    price = _price_map([item_code]).get(item_code)
    stock = get_stock_details([item_code], get_default_warehouse()).get(item_code)

    data = _serialize_product(website_item, price, stock)
    data["description"] = item.description or website_item.get("description")
    data["images"] = _item_images(item)
    data["stock_uom"] = item.stock_uom
    data["is_stock_item"] = item.is_stock_item
    data["website_specifications"] = website_item.get("website_specifications")
    return data


def _item_images(item: "frappe.Document") -> list[str]:
    images = []
    if item.image:
        images.append(item.image)
    slideshow = item.slideshow
    if slideshow:
        rows = frappe.get_all(
            "Website Slideshow Item",
            filters={"parent": slideshow},
            fields=["image"],
            order_by="idx asc",
        )
        images.extend(r["image"] for r in rows)
    # De-duplicate preserving order.
    return list(dict.fromkeys(images))


@frappe.whitelist(allow_guest=False)
def get_payment_destination() -> dict:
    """Customer-facing manual payment details (bank + mobile money)."""
    require_integration()
    rate_limit(request_identifier(), limit=120)
    settings = get_ecommerce_settings()
    return {
        "bank_name": settings.bank_name,
        "bank_account_holder": settings.bank_account_holder,
        "bank_account_number": settings.bank_account_number,
        "mobile_money_provider": settings.mobile_money_provider,
        "mobile_money_account_name": settings.mobile_money_account_name,
        "mobile_money_phone": settings.mobile_money_phone,
        "payment_destination_notes": settings.payment_destination_notes,
    }


@frappe.whitelist(allow_guest=False)
def get_categories() -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=120)
    groups = frappe.get_all(
        "Item Group",
        filters={"show_in_website": 1, "is_group": 0},
        fields=["name", "parent_item_group", "image"],
        order_by="name asc",
    )
    # Count published products per group.
    counts = frappe.db.sql(
        """
        SELECT wi.item_group, COUNT(*) AS cnt
        FROM `tabWebsite Item` wi
        WHERE wi.published = 1
        GROUP BY wi.item_group
        """,
        as_dict=True,
    )
    count_map = {c["item_group"]: c["cnt"] for c in counts}
    for g in groups:
        g["product_count"] = count_map.get(g["name"], 0)
    return {"data": groups}


@frappe.whitelist(allow_guest=False)
def get_prices(item_codes: str | list | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=120)
    codes = _parse_codes(item_codes)
    return {"data": _price_map(codes)}


@frappe.whitelist(allow_guest=False)
def get_availability(item_codes: str | list | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=120)
    codes = _parse_codes(item_codes)
    return {"data": get_stock_details(codes, get_default_warehouse())}


@frappe.whitelist(allow_guest=False)
def search_products(query: str | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=120)
    query = sanitize_search_term(query or frappe.form_dict.get("query"))
    if not query:
        return {"data": []}
    start, page_length = get_page_args()
    website_items = frappe.get_all(
        "Website Item",
        filters={"published": 1},
        or_filters=[
            {"item_name": ("like", f"%{query}%")},
            {"item_code": ("like", f"%{query}%")},
            {"description": ("like", f"%{query}%")},
        ],
        fields=PRODUCT_FIELDS,
        start=start,
        limit_page_length=page_length,
    )
    codes = [w["item_code"] for w in website_items]
    prices = _price_map(codes)
    stock = get_stock_details(codes, get_default_warehouse())
    return {"data": [_serialize_product(w, prices.get(w["item_code"]), stock.get(w["item_code"]))
                     for w in website_items]}


def _parse_codes(item_codes) -> list[str]:
    if isinstance(item_codes, list):
        return [str(c).strip() for c in item_codes if str(c).strip()]
    raw = (item_codes or frappe.form_dict.get("item_codes") or "")
    if isinstance(raw, str):
        return [c.strip() for c in raw.split(",") if c.strip()]
    return []
