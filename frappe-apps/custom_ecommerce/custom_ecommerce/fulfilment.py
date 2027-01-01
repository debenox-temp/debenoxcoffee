"""Fulfilment (delivery / collection) status management and doc events."""
from __future__ import annotations

import frappe

from custom_ecommerce import audit, email as emailer
from custom_ecommerce.constants import (
    COLLECTION_STATUS,
    DELIVERY_STATUS,
    FULFILMENT_COLLECTION,
    FULFILMENT_DELIVERY,
    PAYMENT_STATUS_PENDING,
)
from custom_ecommerce.settings import get_ecommerce_settings
from custom_ecommerce.stock import release_reservation_for_order, reserve_stock_for_order


def before_sales_order_save(doc: "frappe.Document", method: str) -> None:
    if not doc.get("ecommerce_order"):
        return
    # Keep the fulfilment status label consistent with the method chosen.
    method_ = doc.get("fulfilment_method") or FULFILMENT_DELIVERY
    status = doc.get("fulfilment_status")
    allowed = DELIVERY_STATUS if method_ == FULFILMENT_DELIVERY else COLLECTION_STATUS
    if status and status not in allowed:
        doc.fulfilment_status = allowed[0]


def on_sales_order_submit(doc: "frappe.Document", method: str) -> None:
    if not doc.get("ecommerce_order"):
        return
    # Reserve stock for the submitted order where the workflow supports it.
    reserve_stock_for_order(doc.name)
    emailer.send_order_confirmation(doc.name)


def on_sales_order_cancel(doc: "frappe.Document", method: str) -> None:
    if not doc.get("ecommerce_order"):
        return
    release_reservation_for_order(doc.name)
    audit.log("sales_order_cancelled", "Sales Order", doc.name)


def set_fulfilment_status(sales_order: str, status: str, notify: bool = True) -> None:
    doc = frappe.get_doc("Sales Order", sales_order)
    doc.fulfilment_status = status
    doc.save(ignore_permissions=True)
    audit.log("fulfilment_status_updated", "Sales Order", sales_order, {"status": status})

    if notify:
        method = doc.fulfilment_method or FULFILMENT_DELIVERY
        if method == FULFILMENT_DELIVERY and status == "Dispatched":
            emailer.send_fulfilment_notification(
                sales_order, f"Order {sales_order} dispatched",
                f"Your order <strong>{sales_order}</strong> has been dispatched.")
        elif method == FULFILMENT_DELIVERY and status == "Delivered":
            emailer.send_fulfilment_notification(
                sales_order, f"Order {sales_order} delivered",
                f"Your order <strong>{sales_order}</strong> has been delivered.")
        elif method == FULFILMENT_COLLECTION and status == "Ready for Collection":
            emailer.send_fulfilment_notification(
                sales_order, f"Order {sales_order} ready for collection",
                f"Your order <strong>{sales_order}</strong> is ready for collection.")
        elif method == FULFILMENT_COLLECTION and status == "Collected":
            emailer.send_fulfilment_notification(
                sales_order, f"Order {sales_order} collected",
                f"Your order <strong>{sales_order}</strong> has been collected.")


def expire_stale_orders() -> None:
    """Scheduled: release reservations and mark stale unpaid orders expired."""
    settings = get_ecommerce_settings()
    stale_minutes = int(settings.stale_order_minutes or 60)
    cutoff = frappe.utils.add_to_date(frappe.utils.now(), minutes=-stale_minutes)

    orders = frappe.get_all(
        "Sales Order",
        filters={
            "ecommerce_order": 1,
            "payment_status": PAYMENT_STATUS_PENDING,
            "creation": ("<", cutoff),
            "docstatus": 1,
        },
        pluck="name",
    )
    for name in orders:
        try:
            release_reservation_for_order(name)
            frappe.db.set_value("Sales Order", name, "payment_status", "Expired")
            audit.log("order_expired", "Sales Order", name)
        except Exception:
            frappe.log_error(title="Order expiry failed", message=frappe.get_traceback())
