"""Inventory availability, reservation and low-stock notifications.

ERPNext ``Bin`` / ``Stock Ledger Entry`` remain the single source of truth.
"""
from __future__ import annotations

import frappe

from custom_ecommerce import email as emailer
from custom_ecommerce.settings import get_ecommerce_settings


def get_default_warehouse() -> str | None:
    settings = get_ecommerce_settings()
    if settings.default_warehouse:
        return settings.default_warehouse
    warehouses = frappe.get_all("Warehouse", filters={"is_group": 0, "disabled": 0}, pluck="name", limit=1)
    return warehouses[0] if warehouses else None


def get_stock_details(item_codes: list[str], warehouse: str | None = None) -> dict[str, dict]:
    """Return per-item stock details keyed by item_code."""
    warehouse = warehouse or get_default_warehouse()
    details: dict[str, dict] = {}
    if not item_codes:
        return details

    bins = frappe.get_all(
        "Bin",
        filters={"item_code": ("in", item_codes), "warehouse": warehouse},
        fields=["item_code", "actual_qty", "projected_qty", "reserved_qty"],
    )
    for row in bins:
        actual = float(row.actual_qty or 0)
        reserved = float(row.reserved_qty or 0)
        details[row.item_code] = {
            "actual_qty": actual,
            "projected_qty": float(row.projected_qty or 0),
            "reserved_qty": reserved,
            "available_qty": max(0.0, actual - reserved),
            "warehouse": warehouse,
        }

    # Items with no Bin row have zero stock.
    for code in item_codes:
        details.setdefault(code, {
            "actual_qty": 0.0,
            "projected_qty": 0.0,
            "reserved_qty": 0.0,
            "available_qty": 0.0,
            "warehouse": warehouse,
        })
    return details


def is_available(item_code: str, qty: float, warehouse: str | None = None) -> bool:
    info = get_stock_details([item_code], warehouse)[item_code]
    return info["available_qty"] >= qty


def validate_availability(items: list[dict], warehouse: str | None = None) -> None:
    """Raise if any requested quantity exceeds available stock."""
    codes = [i["item_code"] for i in items]
    details = get_stock_details(codes, warehouse)
    for item in items:
        code = item["item_code"]
        qty = float(item.get("qty") or 0)
        info = details.get(code, {"available_qty": 0.0})
        if qty > info["available_qty"]:
            frappe.throw(
                f"Insufficient stock for {code}: requested {qty}, available {info['available_qty']}",
                frappe.ValidationError,
            )


def reserve_stock_for_order(sales_order_name: str) -> None:
    """Best-effort stock reservation for a Sales Order.

    Uses ERPNext Stock Reservation Entry when available (v15+); otherwise this
    is a no-op because the authoritative overselling guard is the real-time
    availability check performed at checkout and before payment.
    """
    try:
        from erpnext.stock.doctype.stock_reservation_entry.stock_reservation_entry import (
            create_stock_reservation_entries_for_so_items,
        )
        create_stock_reservation_entries_for_so_items(sales_order_name)
    except Exception:
        # Reservation is optional; do not fail the checkout if it is unavailable.
        frappe.log_error(title="Stock reservation skipped", message=frappe.get_traceback())


def release_reservation_for_order(sales_order_name: str) -> None:
    try:
        from erpnext.stock.doctype.stock_reservation_entry.stock_reservation_entry import (
            cancel_stock_reservation_entries,
        )
        cancel_stock_reservation_entries(sales_order_name)
    except Exception:
        frappe.log_error(title="Stock reservation release failed", message=frappe.get_traceback())


def notify_low_stock() -> None:
    """Scheduled: email admins about items at or below reorder level."""
    warehouse = get_default_warehouse()
    items = frappe.db.sql(
        """
        SELECT i.name AS item_code, i.item_name, i.reorder_level,
               COALESCE(b.actual_qty, 0) AS actual_qty
        FROM `tabItem` i
        LEFT JOIN `tabBin` b ON b.item_code = i.name AND b.warehouse = %s
        WHERE i.disabled = 0 AND i.is_stock_item = 1
          AND i.reorder_level > 0
          AND COALESCE(b.actual_qty, 0) <= i.reorder_level
        """,
        (warehouse,),
        as_dict=True,
    )
    if items:
        emailer.send_low_stock_notification(items)
