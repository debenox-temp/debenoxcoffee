"""Idempotent seed data for the Debenox Coffee storefront.

Creates the item group, the two launch products and their UGX price-list
prices. Safe to run repeatedly — every step checks for existing records.
"""
from __future__ import annotations

import frappe

DEBENOX_PRODUCTS = [
    {
        "item_code": "GREEN-COFFEE-BEANS",
        "item_name": "Green Coffee Beans",
        "item_group": "Debenox Products",
        "uom": "Kg",
        "rate": 15000.0,
        "description": "Premium Ugandan green coffee beans. Sold per kilogram.",
    },
    {
        "item_code": "PLANTAIN",
        "item_name": "Plantain",
        "item_group": "Debenox Products",
        "uom": "Nos",
        "rate": 5000.0,
        "description": "Fresh plantain, sold per bunch.",
    },
]


def seed_debenox_data(price_list: str | None = None) -> list[str]:
    """Create the Debenox item group, items and prices. Returns item codes."""
    company = frappe.defaults.get_user_default("Company")
    price_list = price_list or frappe.db.get_single_value("Selling Settings", "selling_price_list") \
        or "Standard Selling"
    currency = "UGX"

    _ensure_currency(currency)
    _ensure_item_group("Debenox Products")

    created = []
    for product in DEBENOX_PRODUCTS:
        _ensure_item(product, company)
        _ensure_price(product["item_code"], price_list, product["rate"], currency)
        _ensure_website_item(product)
        created.append(product["item_code"])
    return created


def _ensure_currency(currency: str) -> None:
    if not frappe.db.exists("Currency", currency):
        frappe.get_doc({"doctype": "Currency", "currency_name": currency, "enabled": 1,
                        "symbol": "UGX"}).insert(ignore_permissions=True)
    else:
        frappe.db.set_value("Currency", currency, "enabled", 1)


def _ensure_item_group(name: str) -> None:
    if not frappe.db.exists("Item Group", name):
        frappe.get_doc({
            "doctype": "Item Group",
            "item_group_name": name,
            "parent_item_group": "All Item Groups",
            "is_group": 0,
            "show_in_website": 1,
        }).insert(ignore_permissions=True)


def _ensure_item(product: dict, company: str | None) -> None:
    if frappe.db.exists("Item", product["item_code"]):
        return
    frappe.get_doc({
        "doctype": "Item",
        "item_code": product["item_code"],
        "item_name": product["item_name"],
        "item_group": product["item_group"],
        "stock_uom": product["uom"],
        "is_stock_item": 1,
        "is_sales_item": 1,
        "standard_rate": product["rate"],
        "description": product["description"],
        "show_in_website": 1,
        "default_warehouse": frappe.db.get_value("Warehouse", {"is_group": 0, "disabled": 0}, "name"),
    }).insert(ignore_permissions=True)


def _ensure_price(item_code: str, price_list: str, rate: float, currency: str) -> None:
    if frappe.db.exists("Item Price", {"item_code": item_code, "price_list": price_list,
                                       "selling": 1}):
        return
    frappe.get_doc({
        "doctype": "Item Price",
        "item_code": item_code,
        "price_list": price_list,
        "selling": 1,
        "price_list_rate": rate,
        "currency": currency,
    }).insert(ignore_permissions=True)


def _ensure_website_item(product: dict) -> None:
    if frappe.db.exists("Website Item", {"item_code": product["item_code"]}):
        return
    frappe.get_doc({
        "doctype": "Website Item",
        "item_code": product["item_code"],
        "item_name": product["item_name"],
        "item_group": product["item_group"],
        "published": 1,
        "description": product["description"],
    }).insert(ignore_permissions=True)
