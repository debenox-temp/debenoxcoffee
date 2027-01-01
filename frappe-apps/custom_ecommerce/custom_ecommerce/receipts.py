"""PDF payment receipt generation.

Receipts are only issued for verified (Successful) payments. The receipt is
stored as a ``Payment Receipt`` DocType with the generated PDF attached.
"""
from __future__ import annotations

import frappe

from custom_ecommerce import audit
from custom_ecommerce.settings import get_ecommerce_settings
from custom_ecommerce.utils import now

RECEIPT_DOCTYPE = "Payment Receipt"
PAYMENT_TRANSACTION_DOCTYPE = "Payment Transaction"

RECEIPT_HTML = """
<div style="font-family: Helvetica, Arial, sans-serif; color: #111;">
  {% if logo %}<img src="{{ logo }}" style="max-height: 60px; margin-bottom: 10px;" />{% endif %}
  <h1>{{ company_name }}</h1>
  <h2>Payment Receipt</h2>
  <table style="width: 100%; font-size: 13px; margin-bottom: 20px;">
    <tr>
      <td><strong>Receipt No:</strong> {{ receipt_number }}</td>
      <td><strong>Order Reference:</strong> {{ sales_order }}</td>
    </tr>
    <tr>
      <td><strong>Payment Date:</strong> {{ payment_date }}</td>
      <td><strong>Pesapal Reference:</strong> {{ pesapal_reference }}</td>
    </tr>
    <tr>
      <td><strong>Payment Method:</strong> {{ payment_method }}</td>
      <td><strong>Currency:</strong> {{ currency }}</td>
    </tr>
  </table>
  <h3>Customer</h3>
  <table style="width: 100%; font-size: 13px; margin-bottom: 20px;">
    <tr><td><strong>Name:</strong> {{ customer_name }}</td></tr>
    <tr><td><strong>Email:</strong> {{ customer_email }}</td></tr>
  </table>
  <h3>Items</h3>
  <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
    <thead>
      <tr style="background: #f2f2f2;">
        <th style="border: 1px solid #ccc; padding: 6px; text-align: left;">Item</th>
        <th style="border: 1px solid #ccc; padding: 6px;">Qty</th>
        <th style="border: 1px solid #ccc; padding: 6px; text-align: right;">Unit Price</th>
        <th style="border: 1px solid #ccc; padding: 6px; text-align: right;">Amount</th>
      </tr>
    </thead>
    <tbody>
      {% for item in items %}
      <tr>
        <td style="border: 1px solid #ccc; padding: 6px;">{{ item.item_name }}</td>
        <td style="border: 1px solid #ccc; padding: 6px; text-align: center;">{{ item.qty }}</td>
        <td style="border: 1px solid #ccc; padding: 6px; text-align: right;">{{ item.rate }}</td>
        <td style="border: 1px solid #ccc; padding: 6px; text-align: right;">{{ item.amount }}</td>
      </tr>
      {% endfor %}
    </tbody>
  </table>
  <table style="width: 100%; font-size: 14px; margin-top: 20px;">
    <tr>
      <td style="text-align: right;"><strong>Total ({{ currency }}):</strong></td>
      <td style="text-align: right; width: 120px;"><strong>{{ grand_total }}</strong></td>
    </tr>
  </table>
  {% if footer %}
  <p style="margin-top: 40px; font-size: 11px; color: #666;">{{ footer }}</p>
  {% endif %}
</div>
"""


def generate_receipt(payment_transaction_name: str) -> "frappe.Document":
    """Create (or return) a Payment Receipt for a Successful transaction."""
    pt = frappe.get_doc(PAYMENT_TRANSACTION_DOCTYPE, payment_transaction_name)
    if pt.status != "Successful":
        frappe.throw("Receipts can only be issued for successful payments.", frappe.ValidationError)

    existing = frappe.db.get_value(RECEIPT_DOCTYPE, {"payment_transaction": pt.name}, "name")
    if existing:
        return frappe.get_doc(RECEIPT_DOCTYPE, existing)

    settings = get_ecommerce_settings()
    context = _build_context(pt, settings)
    html = frappe.render_template(RECEIPT_HTML, context)
    pdf = _render_pdf(html)

    receipt = frappe.get_doc(
        {
            "doctype": RECEIPT_DOCTYPE,
            "customer": pt.customer,
            "sales_order": pt.sales_order,
            "payment_transaction": pt.name,
            "payment_entry": pt.payment_entry,
            "amount": pt.amount,
            "currency": pt.currency,
            "payment_method": pt.payment_method,
            "pesapal_reference": pt.pesapal_confirmation_code,
            "payment_date": now(),
            "issued_by": frappe.session.user,
        }
    )
    receipt.insert(ignore_permissions=True)

    file_url = _attach_pdf(receipt, pdf)
    receipt.pdf_file = file_url
    receipt.save(ignore_permissions=True)

    audit.log("receipt_issued", RECEIPT_DOCTYPE, receipt.name,
              {"payment_transaction": pt.name, "sales_order": pt.sales_order})
    return receipt


def _build_context(pt: "frappe.Document", settings: "frappe.Document") -> dict:
    sales_order = frappe.get_doc("Sales Order", pt.sales_order)
    customer = frappe.get_doc("Customer", pt.customer)
    items = []
    for row in sales_order.items:
        items.append(
            {
                "item_name": row.item_name,
                "qty": row.qty,
                "rate": f"{row.rate:,.0f}",
                "amount": f"{row.amount:,.0f}",
            }
        )
    return {
        "logo": settings.receipt_logo or None,
        "company_name": settings.receipt_company_name or sales_order.company,
        "receipt_number": "",  # filled after insert; kept for template compatibility
        "sales_order": sales_order.name,
        "payment_date": frappe.utils.formatdate(now()),
        "pesapal_reference": pt.pesapal_confirmation_code or pt.order_tracking_id,
        "payment_method": pt.payment_method or "Pesapal",
        "currency": pt.currency,
        "customer_name": customer.customer_name,
        "customer_email": _customer_email(customer),
        "items": items,
        "grand_total": f"{sales_order.grand_total:,.0f}",
        "footer": settings.receipt_footer or "",
    }


def _customer_email(customer: "frappe.Document") -> str:
    if customer.customer_primary_contact:
        contact = frappe.db.get_value("Contact", customer.customer_primary_contact, "email_id")
        if contact:
            return contact
    contact = frappe.db.get_value(
        "Dynamic Link",
        {"link_doctype": "Customer", "link_name": customer.name, "parenttype": "Contact"},
        "parent",
    )
    if contact:
        return frappe.db.get_value("Contact", contact, "email_id") or ""
    return ""


def _render_pdf(html: str) -> bytes:
    from frappe.utils.pdf import get_pdf

    return get_pdf(html, print_format="Ecommerce Receipt")


def _attach_pdf(receipt: "frappe.Document", pdf: bytes) -> str:
    file_name = f"{receipt.name}.pdf"
    file_doc = frappe.get_doc(
        {
            "doctype": "File",
            "file_name": file_name,
            "attached_to_doctype": RECEIPT_DOCTYPE,
            "attached_to_name": receipt.name,
            "is_private": 1,
            "content": pdf,
        }
    )
    file_doc.insert(ignore_permissions=True)
    return file_doc.file_url


def get_receipts_for_customer(customer: str) -> list[dict]:
    return frappe.get_all(
        RECEIPT_DOCTYPE,
        filters={"customer": customer},
        fields=["name", "receipt_number", "sales_order", "amount", "currency",
                "payment_method", "pesapal_reference", "payment_date", "pdf_file"],
        order_by="creation desc",
    )
