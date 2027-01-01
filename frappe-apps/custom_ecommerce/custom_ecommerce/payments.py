"""Payment orchestration: Pesapal checkout, IPN handling, verification,
ERPNext accounting (Sales Invoice + Payment Entry), idempotency and
reconciliation.
"""
from __future__ import annotations

import frappe

from custom_ecommerce import audit, email as emailer, pesapal
from custom_ecommerce.constants import (
    PAYMENT_STATUS_CANCELLED,
    PAYMENT_STATUS_EXPIRED,
    PAYMENT_STATUS_FAILED,
    PAYMENT_STATUS_PENDING,
    PAYMENT_STATUS_PROCESSING,
    PAYMENT_STATUS_SUCCESSFUL,
    PESAPAL_STATUS_MAP,
)
from custom_ecommerce.receipts import generate_receipt
from custom_ecommerce.settings import get_ecommerce_settings
from custom_ecommerce.utils import now, validate_amount, validate_currency

PAYMENT_TRANSACTION_DOCTYPE = "Payment Transaction"
RECONCILE_AFTER_MINUTES = 15
LOCK_TTL = 120


def create_payment_transaction(sales_order: "frappe.Document", settings: "frappe.Document",
                               description: str | None = None) -> "frappe.Document":
    """Create a Pending Payment Transaction for a Sales Order."""
    merchant_reference = f"SO-{sales_order.name}"
    if frappe.db.exists(PAYMENT_TRANSACTION_DOCTYPE, {"merchant_reference": merchant_reference}):
        frappe.throw("A payment transaction already exists for this order.", frappe.ValidationError)

    pt = frappe.get_doc(
        {
            "doctype": PAYMENT_TRANSACTION_DOCTYPE,
            "merchant_reference": merchant_reference,
            "sales_order": sales_order.name,
            "customer": sales_order.customer,
            "amount": sales_order.grand_total,
            "currency": sales_order.currency,
            "status": PAYMENT_STATUS_PENDING,
            "description": description or f"Order {sales_order.name}",
        }
    )
    pt.insert(ignore_permissions=True)
    return pt


def submit_to_pesapal(payment_transaction_name: str) -> dict:
    """Submit the transaction to Pesapal and return the redirect payload."""
    pt = frappe.get_doc(PAYMENT_TRANSACTION_DOCTYPE, payment_transaction_name)
    settings = get_ecommerce_settings()

    if pt.order_tracking_id:
        # Already submitted — return cached redirect URL from a re-query if needed.
        return {"order_tracking_id": pt.order_tracking_id, "redirect_url": None, "already_submitted": True}

    client = pesapal.get_client(settings)
    ipn_id = _ensure_ipn_registered(settings, client)

    callback_urls = pesapal.build_callback_urls(settings, pt.merchant_reference)
    order = {
        "id": pt.merchant_reference,
        "currency": pt.currency,
        "amount": float(pt.amount),
        "description": pt.description or f"Order {pt.sales_order}",
        "callback_url": callback_urls["callback_url"],
        "cancellation_url": callback_urls["cancellation_url"],
        "notification_id": ipn_id,
    }
    response = client.submit_order(order)

    pt.order_tracking_id = response.get("order_tracking_id")
    pt.status = PAYMENT_STATUS_PROCESSING
    pt.save(ignore_permissions=True)

    audit.log(
        "payment_submitted", PAYMENT_TRANSACTION_DOCTYPE, pt.name,
        {"order_tracking_id": pt.order_tracking_id, "merchant_reference": pt.merchant_reference},
    )
    return {
        "order_tracking_id": pt.order_tracking_id,
        "redirect_url": response.get("redirect_url"),
        "already_submitted": False,
    }


def process_ipn(order_tracking_id: str, order_merchant_reference: str | None,
                payload: dict | None = None) -> None:
    """Handle an IPN from Pesapal. Idempotent — always re-verifies with Pesapal."""
    order_tracking_id = (order_tracking_id or "").strip()
    if not order_tracking_id:
        return

    pt_name = frappe.db.get_value(
        PAYMENT_TRANSACTION_DOCTYPE, {"order_tracking_id": order_tracking_id}, "name"
    )
    if not pt_name:
        frappe.log_error(
            title="Pesapal IPN for unknown tracking id",
            message=f"order_tracking_id={order_tracking_id} reference={order_merchant_reference}",
        )
        return

    pt = frappe.get_doc(PAYMENT_TRANSACTION_DOCTYPE, pt_name)
    if order_merchant_reference and order_merchant_reference != pt.merchant_reference:
        audit.log("payment_ipn_reference_mismatch", PAYMENT_TRANSACTION_DOCTYPE, pt.name,
                  {"received": order_merchant_reference, "expected": pt.merchant_reference})

    if payload:
        pt.ipn_payload = frappe.as_json(payload)
        pt.save(ignore_permissions=True)

    # Verify asynchronously so the IPN endpoint returns quickly; the scheduled
    # reconciliation job is the safety net for missed or delayed IPNs.
    frappe.enqueue(
        "custom_ecommerce.payments.verify_and_record_payment",
        order_tracking_id=order_tracking_id,
        queue="short",
        timeout=120,
    )


def verify_and_record_payment(order_tracking_id: str) -> dict:
    """Independently verify a payment with Pesapal and record it in ERPNext.

    Returns a status dict. Idempotent: a transaction already marked Successful
    is returned unchanged and never double-booked.
    """
    order_tracking_id = (order_tracking_id or "").strip()
    pt_name = frappe.db.get_value(
        PAYMENT_TRANSACTION_DOCTYPE, {"order_tracking_id": order_tracking_id}, "name"
    )
    if not pt_name:
        return {"status": "unknown", "order_tracking_id": order_tracking_id}

    pt = frappe.get_doc(PAYMENT_TRANSACTION_DOCTYPE, pt_name)
    if pt.status == PAYMENT_STATUS_SUCCESSFUL:
        return {"status": PAYMENT_STATUS_SUCCESSFUL, "payment_transaction": pt.name}

    with _lock(f"verify:{order_tracking_id}"):
        pt = frappe.get_doc(PAYMENT_TRANSACTION_DOCTYPE, pt_name)
        if pt.status == PAYMENT_STATUS_SUCCESSFUL:
            return {"status": PAYMENT_STATUS_SUCCESSFUL, "payment_transaction": pt.name}

        settings = get_ecommerce_settings()
        client = pesapal.get_client(settings)
        status_data = client.get_transaction_status(order_tracking_id)

        pt.verification_count = (pt.verification_count or 0) + 1
        pt.last_verified_on = now()
        pt.payment_method = status_data.get("payment_method") or pt.payment_method

        pesapal_status = (status_data.get("payment_status_description") or "").upper()
        internal = PESAPAL_STATUS_MAP.get(pesapal_status, PAYMENT_STATUS_PROCESSING)

        if internal == PAYMENT_STATUS_SUCCESSFUL:
            _validate_status_amount(pt, status_data)
            _record_payment(pt, status_data)
            internal = PAYMENT_STATUS_SUCCESSFUL
            pt.pesapal_confirmation_code = status_data.get("confirmation_code")
        else:
            _transition_status(pt, internal, pesapal_status)

        pt.save(ignore_permissions=True)
        return {"status": pt.status, "payment_transaction": pt.name}


def _validate_status_amount(pt: "frappe.Document", status_data: dict) -> None:
    amount = status_data.get("amount")
    try:
        reported = round(float(amount), 2)
    except (TypeError, ValueError):
        frappe.throw("Pesapal returned an invalid amount.", frappe.ValidationError)

    if abs(reported - round(float(pt.amount), 2)) > 0.01:
        audit.log("payment_amount_mismatch", PAYMENT_TRANSACTION_DOCTYPE, pt.name,
                  {"expected": float(pt.amount), "reported": reported})
        frappe.throw("Payment amount does not match the order.", frappe.ValidationError)

    reported_currency = (status_data.get("currency") or "").upper()
    if reported_currency and reported_currency != (pt.currency or "").upper():
        audit.log("payment_currency_mismatch", PAYMENT_TRANSACTION_DOCTYPE, pt.name,
                  {"expected": pt.currency, "reported": reported_currency})
        frappe.throw("Payment currency does not match the order.", frappe.ValidationError)


def _record_payment(pt: "frappe.Document", status_data: dict) -> None:
    """Create Sales Invoice + Payment Entry, mark transaction successful."""
    if pt.payment_entry and frappe.db.exists("Payment Entry", pt.payment_entry):
        return

    from custom_ecommerce.accounting import create_invoice_and_payment_entry

    sales_invoice, payment_entry = create_invoice_and_payment_entry(
        pt.sales_order,
        confirmation_code=status_data.get("confirmation_code"),
        payment_method=status_data.get("payment_method"),
    )
    pt.sales_invoice = sales_invoice
    pt.payment_entry = payment_entry
    pt.status = PAYMENT_STATUS_SUCCESSFUL
    pt.save(ignore_permissions=True)

    generate_receipt(pt.name)
    emailer.send_payment_confirmation(pt.name)

    audit.log(
        "payment_recorded", PAYMENT_TRANSACTION_DOCTYPE, pt.name,
        {"sales_invoice": sales_invoice, "payment_entry": payment_entry,
         "confirmation_code": status_data.get("confirmation_code")},
    )


def _transition_status(pt: "frappe.Document", new_status: str, pesapal_status: str) -> None:
    if new_status in (PAYMENT_STATUS_FAILED, PAYMENT_STATUS_CANCELLED, PAYMENT_STATUS_EXPIRED):
        if pt.status != new_status:
            pt.status = new_status
            _release_reservation(pt)
            emailer.send_payment_failed(pt.name, pesapal_status)
    else:
        pt.status = new_status or PAYMENT_STATUS_PROCESSING


def _release_reservation(pt: "frappe.Document") -> None:
    from custom_ecommerce.stock import release_reservation_for_order

    try:
        release_reservation_for_order(pt.sales_order)
    except Exception:
        frappe.log_error(title="Failed to release reservation", message=frappe.get_traceback())


def _ensure_ipn_registered(settings: "frappe.Document", client: "pesapal.PesapalClient") -> str:
    if settings.pesapal_ipn_id and settings.pesapal_ipn_url:
        return settings.pesapal_ipn_id

    site_url = frappe.utils.get_url()
    ipn_url = settings.pesapal_ipn_url or f"{site_url}/api/method/custom_ecommerce.api.ipn"
    ipn_id = client.register_ipn(ipn_url)
    settings.pesapal_ipn_id = ipn_id
    settings.pesapal_ipn_url = ipn_url
    settings.save(ignore_permissions=True)
    audit.log("pesapal_ipn_registered", "Ecommerce Settings", settings.name,
              {"ipn_url": ipn_url, "ipn_id": ipn_id})
    return ipn_id


def reconcile_pending_payments() -> None:
    """Scheduled job: verify payments stuck in Pending/Processing."""
    names = frappe.get_all(
        PAYMENT_TRANSACTION_DOCTYPE,
        filters={"status": ("in", [PAYMENT_STATUS_PENDING, PAYMENT_STATUS_PROCESSING])},
        pluck="order_tracking_id",
    )
    for tracking_id in names:
        if not tracking_id:
            continue
        try:
            verify_and_record_payment(tracking_id)
        except Exception:
            frappe.log_error(
                title=f"Payment reconciliation failed for {tracking_id}",
                message=frappe.get_traceback(),
            )


def get_payment_transaction_for_order(sales_order: str) -> "frappe.Document | None":
    name = frappe.db.get_value(PAYMENT_TRANSACTION_DOCTYPE, {"sales_order": sales_order}, "name")
    return frappe.get_doc(PAYMENT_TRANSACTION_DOCTYPE, name) if name else None


def _lock(key: str):
    """Return a context manager that acquires a short cache-backed lock."""

    class _Lock:
        def __enter__(self):
            cache = frappe.cache()
            self.key = f"custom_ecommerce:lock:{key}"
            self.acquired = cache.set(self.key, "1", ex=LOCK_TTL, nx=True)

        def __exit__(self, *args):
            if getattr(self, "acquired", False):
                frappe.cache().delete(self.key)

    return _Lock()
