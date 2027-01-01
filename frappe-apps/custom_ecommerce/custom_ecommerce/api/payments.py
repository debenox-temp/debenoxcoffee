"""Payment-facing endpoints: transactions, receipts, IPN and callbacks."""
from __future__ import annotations

import frappe

from custom_ecommerce import identity, payments, receipts
from custom_ecommerce.settings import get_ecommerce_settings
from custom_ecommerce.utils import (
    forbidden,
    get_page_args,
    rate_limit,
    request_identifier,
    require_integration,
)

PAYMENT_TRANSACTION_DOCTYPE = "Payment Transaction"


@frappe.whitelist(allow_guest=False)
def get_my_transactions(keycloak_sub: str | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=60)
    customer = identity.resolve_customer(keycloak_sub or frappe.form_dict.get("keycloak_sub"))
    start, page_length = get_page_args()

    txs = frappe.get_all(
        PAYMENT_TRANSACTION_DOCTYPE,
        filters={"customer": customer.name},
        fields=["name", "merchant_reference", "sales_order", "amount", "currency",
                "status", "payment_method", "pesapal_confirmation_code",
                "order_tracking_id", "creation"],
        order_by="creation desc",
        start=start,
        limit_page_length=page_length,
    )
    total = frappe.db.count(PAYMENT_TRANSACTION_DOCTYPE, {"customer": customer.name})
    return {"data": txs, "start": start, "page_length": page_length, "total": total}


@frappe.whitelist(allow_guest=False)
def get_my_receipts(keycloak_sub: str | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=60)
    customer = identity.resolve_customer(keycloak_sub or frappe.form_dict.get("keycloak_sub"))
    data = receipts.get_receipts_for_customer(customer.name)
    return {"data": data}


@frappe.whitelist(allow_guest=False)
def get_my_receipt(keycloak_sub: str | None = None, receipt_name: str | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=60)
    customer = identity.resolve_customer(keycloak_sub or frappe.form_dict.get("keycloak_sub"))
    receipt_name = receipt_name or frappe.form_dict.get("receipt_name")

    if not frappe.db.exists("Payment Receipt", receipt_name):
        frappe.throw("Receipt not found.", frappe.DoesNotExistError)
    doc = frappe.get_doc("Payment Receipt", receipt_name)
    if doc.customer != customer.name:
        forbidden("You do not have access to this receipt.")

    return {
        "name": doc.name,
        "sales_order": doc.sales_order,
        "amount": doc.amount,
        "currency": doc.currency,
        "payment_method": doc.payment_method,
        "pesapal_reference": doc.pesapal_reference,
        "payment_date": doc.payment_date,
        "pdf_file": doc.pdf_file,
    }


@frappe.whitelist(allow_guest=False)
def verify_payment(order_tracking_id: str | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=60)
    order_tracking_id = order_tracking_id or frappe.form_dict.get("order_tracking_id")
    if not order_tracking_id:
        frappe.throw("order_tracking_id is required.", frappe.ValidationError)
    result = payments.verify_and_record_payment(order_tracking_id)
    return result


@frappe.whitelist(allow_guest=True)
def ipn() -> dict:
    """Pesapal IPN endpoint. Guest-accessible but never trusted — the handler
    always re-verifies the transaction with Pesapal's status API."""
    rate_limit(request_identifier(), limit=600, window_seconds=60)
    order_tracking_id = frappe.form_dict.get("OrderTrackingId") or frappe.form_dict.get("order_tracking_id")
    merchant_reference = (frappe.form_dict.get("OrderMerchantReference")
                          or frappe.form_dict.get("order_merchant_reference"))
    payload = dict(frappe.form_dict)
    payments.process_ipn(order_tracking_id, merchant_reference, payload)
    return {"status": "received"}


@frappe.whitelist(allow_guest=True)
def payment_callback() -> None:
    """Browser redirect after payment. Verifies and sends the customer back to
    the storefront order page."""
    order_tracking_id = (frappe.form_dict.get("OrderTrackingId")
                         or frappe.form_dict.get("order_tracking_id"))
    merchant_reference = frappe.form_dict.get("reference") or frappe.form_dict.get("OrderMerchantReference")

    if order_tracking_id:
        try:
            frappe.enqueue(
                "custom_ecommerce.payments.verify_and_record_payment",
                order_tracking_id=order_tracking_id,
                queue="short",
                timeout=120,
            )
        except Exception:
            frappe.log_error(title="Payment callback verification enqueue failed",
                             message=frappe.get_traceback())

    settings = get_ecommerce_settings()
    frontend = (settings.storefront_url or "").rstrip("/")
    sales_order = ""
    if merchant_reference and merchant_reference.startswith("SO-"):
        sales_order = merchant_reference[3:]
        pt = frappe.db.get_value(PAYMENT_TRANSACTION_DOCTYPE,
                                 {"merchant_reference": merchant_reference}, "sales_order")
        sales_order = pt or sales_order

    if frontend:
        frappe.local.response["type"] = "redirect"
        frappe.local.response["location"] = (
            f"{frontend}/account/orders/{sales_order}?tracking_id={order_tracking_id}"
        )
    else:
        frappe.local.response["type"] = "redirect"
        frappe.local.response["location"] = "/"
