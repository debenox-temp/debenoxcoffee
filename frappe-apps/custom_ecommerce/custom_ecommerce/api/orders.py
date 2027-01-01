"""Order endpoints: checkout and order history.

Checkout re-prices from ERPNext Price Lists and validates availability before
creating the Sales Order — browser prices/totals are never trusted.
"""
from __future__ import annotations

import frappe

from custom_ecommerce import audit, identity, payments
from custom_ecommerce.api.products import _default_price_list
from custom_ecommerce.constants import FULFILMENT_COLLECTION, FULFILMENT_DELIVERY
from custom_ecommerce.settings import get_ecommerce_settings
from custom_ecommerce.stock import get_default_warehouse, validate_availability
from custom_ecommerce.utils import (
    bad_request,
    forbidden,
    get_page_args,
    now,
    rate_limit,
    request_identifier,
    require_integration,
    today,
)


@frappe.whitelist(allow_guest=False)
def checkout(keycloak_sub: str | None = None, cart: str | list | None = None,
             fulfilment_method: str | None = None, **kwargs) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=30)

    settings = get_ecommerce_settings()
    customer = identity.resolve_customer(keycloak_sub or frappe.form_dict.get("keycloak_sub"))

    items = _parse_cart(cart or frappe.form_dict.get("cart"))
    if not items:
        bad_request("Cart is empty.")

    fulfilment_method = (fulfilment_method or frappe.form_dict.get("fulfilment_method")
                         or FULFILMENT_DELIVERY)
    if fulfilment_method not in (FULFILMENT_DELIVERY, FULFILMENT_COLLECTION):
        bad_request("Invalid fulfilment method.")

    warehouse = get_default_warehouse()
    validate_availability(items, warehouse)

    sales_order = _create_sales_order(customer, items, fulfilment_method, settings, warehouse, kwargs)
    pt = payments.create_payment_transaction(sales_order, settings)
    result = payments.submit_to_pesapal(pt.name)

    audit.log("checkout_completed", "Sales Order", sales_order.name,
              {"payment_transaction": pt.name, "fulfilment_method": fulfilment_method})

    return {
        "sales_order": sales_order.name,
        "grand_total": sales_order.grand_total,
        "currency": sales_order.currency,
        "order_tracking_id": result.get("order_tracking_id"),
        "redirect_url": result.get("redirect_url"),
        "payment_transaction": pt.name,
    }


def _parse_cart(cart) -> list[dict]:
    if isinstance(cart, str):
        import json

        try:
            cart = json.loads(cart)
        except ValueError:
            bad_request("Invalid cart data.")
    if not isinstance(cart, list):
        bad_request("Invalid cart data.")

    parsed = []
    seen: set[str] = set()
    for row in cart:
        item_code = str(row.get("item_code") or "").strip()
        if not item_code or item_code in seen:
            continue
        seen.add(item_code)
        try:
            qty = float(row.get("qty") or 0)
        except (TypeError, ValueError):
            qty = 0
        if qty <= 0:
            bad_request(f"Invalid quantity for {item_code}.")
        parsed.append({"item_code": item_code, "qty": qty})
    return parsed


def _create_sales_order(customer, items, fulfilment_method, settings, warehouse, form) -> "frappe.Document":
    price_list = _default_price_list()
    company = settings.default_company or frappe.defaults.get_user_default("Company")
    if not company:
        frappe.throw("No default company configured.", frappe.ValidationError)

    so = frappe.get_doc(
        {
            "doctype": "Sales Order",
            "customer": customer.name,
            "company": company,
            "currency": settings.currency or "UGX",
            "selling_price_list": price_list,
            "transaction_date": today(),
            "delivery_date": today(),
            "order_type": "Sales",
            "ecommerce_order": 1,
            "payment_status": "Pending",
            "fulfilment_method": fulfilment_method,
            "contact_phone": _clean(form.get("contact_phone")),
            "delivery_address_line": _clean(form.get("delivery_address_line")),
            "district": _clean(form.get("district")),
            "city_town": _clean(form.get("city_town")),
            "delivery_instructions": _clean(form.get("delivery_instructions"), 500),
            "collection_location": _clean(form.get("collection_location")),
            "collection_instructions": _clean(form.get("collection_instructions"), 500),
        }
    )
    if fulfilment_method == FULFILMENT_DELIVERY:
        so.fulfilment_status = "Awaiting Payment"
    else:
        so.fulfilment_status = "Awaiting Payment"

    for row in items:
        item = frappe.get_doc("Item", row["item_code"])
        rate = _item_rate(row["item_code"], price_list)
        if rate is None:
            frappe.throw(f"No price configured for {row['item_code']}.",
                         frappe.ValidationError)
        so.append(
            "items",
            {
                "item_code": row["item_code"],
                "item_name": item.item_name,
                "description": item.description,
                "qty": row["qty"],
                "uom": item.stock_uom,
                "rate": rate,
                "warehouse": warehouse,
                "delivery_date": today(),
            },
        )

    so.insert(ignore_permissions=True)
    so.submit()
    return so


def _item_rate(item_code: str, price_list: str | None) -> float | None:
    if price_list:
        rate = frappe.db.get_value(
            "Item Price",
            {"item_code": item_code, "price_list": price_list, "selling": 1},
            "price_list_rate",
            order_by="creation desc",
        )
        if rate is not None:
            return float(rate)
    return frappe.db.get_value("Item", item_code, "standard_rate")


def _clean(value, max_len: int = 255) -> str | None:
    if value is None:
        return None
    return str(value).strip()[:max_len] or None


@frappe.whitelist(allow_guest=False)
def get_my_orders(keycloak_sub: str | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=60)
    customer = identity.resolve_customer(keycloak_sub or frappe.form_dict.get("keycloak_sub"))
    start, page_length = get_page_args()

    orders = frappe.get_all(
        "Sales Order",
        filters={"customer": customer.name, "ecommerce_order": 1},
        fields=["name", "transaction_date", "grand_total", "currency", "status",
                "payment_status", "fulfilment_method", "fulfilment_status",
                "delivery_date", "creation"],
        order_by="creation desc",
        start=start,
        limit_page_length=page_length,
    )
    total = frappe.db.count("Sales Order",
                            {"customer": customer.name, "ecommerce_order": 1})
    return {"data": orders, "start": start, "page_length": page_length, "total": total}


@frappe.whitelist(allow_guest=False)
def get_my_order(keycloak_sub: str | None = None, order_name: str | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=60)
    customer = identity.resolve_customer(keycloak_sub or frappe.form_dict.get("keycloak_sub"))
    order_name = order_name or frappe.form_dict.get("order_name")

    if not frappe.db.exists("Sales Order", order_name):
        frappe.throw("Order not found.", frappe.DoesNotExistError)
    so = frappe.get_doc("Sales Order", order_name)
    if so.customer != customer.name:
        forbidden("You do not have access to this order.")

    pt = payments.get_payment_transaction_for_order(so.name)
    return {
        "name": so.name,
        "transaction_date": so.transaction_date,
        "delivery_date": so.delivery_date,
        "grand_total": so.grand_total,
        "currency": so.currency,
        "status": so.status,
        "payment_status": so.payment_status,
        "fulfilment_method": so.fulfilment_method,
        "fulfilment_status": so.fulfilment_status,
        "contact_phone": so.get("contact_phone"),
        "delivery_address_line": so.get("delivery_address_line"),
        "district": so.get("district"),
        "city_town": so.get("city_town"),
        "collection_location": so.get("collection_location"),
        "items": [
            {
                "item_code": r.item_code,
                "item_name": r.item_name,
                "qty": r.qty,
                "rate": r.rate,
                "amount": r.amount,
            }
            for r in so.items
        ],
        "payment": {
            "status": pt.status if pt else None,
            "order_tracking_id": pt.order_tracking_id if pt else None,
            "payment_method": pt.payment_method if pt else None,
            "pesapal_reference": pt.pesapal_confirmation_code if pt else None,
        },
    }


@frappe.whitelist(allow_guest=False)
def get_payment_status(keycloak_sub: str | None = None, order_name: str | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=60)
    customer = identity.resolve_customer(keycloak_sub or frappe.form_dict.get("keycloak_sub"))
    order_name = order_name or frappe.form_dict.get("order_name")

    if not frappe.db.exists("Sales Order", order_name):
        frappe.throw("Order not found.", frappe.DoesNotExistError)
    so = frappe.get_doc("Sales Order", order_name)
    if so.customer != customer.name:
        forbidden("You do not have access to this order.")

    pt = payments.get_payment_transaction_for_order(so.name)
    return {
        "sales_order": so.name,
        "payment_status": so.payment_status,
        "transaction_status": pt.status if pt else None,
        "payment_method": pt.payment_method if pt else None,
        "pesapal_reference": pt.pesapal_confirmation_code if pt else None,
    }
