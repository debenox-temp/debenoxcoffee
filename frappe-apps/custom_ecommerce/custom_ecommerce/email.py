"""Customer email notifications.

Uses ERPNext Email Account / frappe.sendmail so retries and delivery logging
are handled by the Email Queue.
"""
from __future__ import annotations

import frappe

from custom_ecommerce import audit
from custom_ecommerce.settings import get_ecommerce_settings

PAYMENT_TRANSACTION_DOCTYPE = "Payment Transaction"
RECEIPT_DOCTYPE = "Payment Receipt"


def _recipient_for_sales_order(sales_order: str) -> str | None:
    customer = frappe.db.get_value("Sales Order", sales_order, "customer")
    if not customer:
        return None
    primary = frappe.db.get_value("Customer", customer, "customer_primary_contact")
    if primary:
        email = frappe.db.get_value("Contact", primary, "email_id")
        if email:
            return email
    contact = frappe.db.get_value(
        "Dynamic Link",
        {"link_doctype": "Customer", "link_name": customer, "parenttype": "Contact"},
        "parent",
    )
    return frappe.db.get_value("Contact", contact, "email_id") if contact else None


def _send(to: str, subject: str, message: str, attachments: list[dict] | None = None) -> None:
    settings = get_ecommerce_settings()
    try:
        frappe.sendmail(
            recipients=[to],
            sender=settings.email_sender or None,
            subject=subject,
            message=message,
            attachments=attachments or [],
            now=False,  # queue for retry
        )
    except Exception:
        frappe.log_error(title="Ecommerce email send failed", message=frappe.get_traceback())


def send_order_confirmation(sales_order: str) -> None:
    to = _recipient_for_sales_order(sales_order)
    if not to:
        return
    so = frappe.get_doc("Sales Order", sales_order)
    message = frappe.render_template(
        _ORDER_CONFIRMATION_TEMPLATE,
        {"sales_order": so.name, "grand_total": f"{so.grand_total:,.0f}",
         "currency": so.currency, "items": _items_context(so)},
    )
    _send(to, f"Order {sales_order} received", message)
    audit.log("email_order_confirmation", "Sales Order", sales_order)


def send_payment_confirmation(payment_transaction: str) -> None:
    pt = frappe.get_doc(PAYMENT_TRANSACTION_DOCTYPE, payment_transaction)
    to = _recipient_for_sales_order(pt.sales_order)
    if not to:
        return
    receipt = frappe.db.get_value(RECEIPT_DOCTYPE, {"payment_transaction": pt.name}, "pdf_file")
    attachments = []
    if receipt:
        file_name = frappe.db.get_value("File", {"file_url": receipt}, "file_name")
        attachments = [{"file_url": receipt, "fname": file_name or "receipt.pdf"}]

    message = frappe.render_template(
        _PAYMENT_CONFIRMATION_TEMPLATE,
        {"sales_order": pt.sales_order, "amount": f"{pt.amount:,.0f}",
         "currency": pt.currency, "reference": pt.pesapal_confirmation_code or pt.order_tracking_id},
    )
    _send(to, f"Payment received for order {pt.sales_order}", message, attachments)
    audit.log("email_payment_confirmation", "Sales Order", pt.sales_order)


def send_payment_failed(payment_transaction: str, pesapal_status: str) -> None:
    pt = frappe.get_doc(PAYMENT_TRANSACTION_DOCTYPE, payment_transaction)
    to = _recipient_for_sales_order(pt.sales_order)
    if not to:
        return
    message = frappe.render_template(
        _PAYMENT_FAILED_TEMPLATE,
        {"sales_order": pt.sales_order, "status": pesapal_status or pt.status},
    )
    _send(to, f"Payment issue for order {pt.sales_order}", message)
    audit.log("email_payment_failed", "Sales Order", pt.sales_order)


def send_fulfilment_notification(sales_order: str, subject: str, body: str) -> None:
    to = _recipient_for_sales_order(sales_order)
    if not to:
        return
    _send(to, subject, body)
    audit.log("email_fulfilment", "Sales Order", sales_order, {"subject": subject})


def send_low_stock_notification(items: list[dict]) -> None:
    settings = get_ecommerce_settings()
    recipients = [r.strip() for r in (settings.low_stock_recipients or "").split(",") if r.strip()]
    if not recipients:
        return
    rows = "".join(
        f"<tr><td>{i['item_code']}</td><td>{i['item_name']}</td>"
        f"<td>{i['actual_qty']}</td><td>{i['reorder_level']}</td></tr>" for i in items
    )
    message = f"<h3>Low stock alert</h3><table border='1' cellpadding='4'>"
    message += "<tr><th>Item Code</th><th>Item Name</th><th>Actual Qty</th><th>Reorder Level</th></tr>"
    message += rows + "</table>"
    _send(recipients[0], "Low stock alert", message)


def _items_context(so: "frappe.Document") -> list[dict]:
    return [
        {"item_name": row.item_name, "qty": row.qty, "rate": f"{row.rate:,.0f}",
         "amount": f"{row.amount:,.0f}"}
        for row in so.items
    ]


_ORDER_CONFIRMATION_TEMPLATE = """
<h3>Thank you for your order</h3>
<p>Your order <strong>{{ sales_order }}</strong> has been received and is awaiting payment.</p>
<p><strong>Total:</strong> {{ grand_total }} {{ currency }}</p>
<table border="1" cellpadding="4" style="border-collapse: collapse;">
  <tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>
  {% for item in items %}
  <tr><td>{{ item.item_name }}</td><td>{{ item.qty }}</td><td>{{ item.rate }}</td><td>{{ item.amount }}</td></tr>
  {% endfor %}
</table>
"""

_PAYMENT_CONFIRMATION_TEMPLATE = """
<h3>Payment received</h3>
<p>We have received your payment for order <strong>{{ sales_order }}</strong>.</p>
<p><strong>Amount:</strong> {{ amount }} {{ currency }}</p>
<p><strong>Reference:</strong> {{ reference }}</p>
<p>Your receipt is attached.</p>
"""

_PAYMENT_FAILED_TEMPLATE = """
<h3>Payment issue</h3>
<p>There was an issue with the payment for order <strong>{{ sales_order }}</strong>.</p>
<p><strong>Status:</strong> {{ status }}</p>
<p>Please retry payment or contact support.</p>
"""
