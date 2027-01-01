"""ERPNext accounting bridge: Sales Invoice + Payment Entry creation.

Uses native ERPNext workflows (``make_sales_invoice`` and a submitted Payment
Entry) so validation, GL entries and reconciliation stay authoritative.
"""
from __future__ import annotations

import frappe

from custom_ecommerce.settings import get_ecommerce_settings
from custom_ecommerce.utils import today


def create_invoice_and_payment_entry(sales_order_name: str, confirmation_code: str | None,
                                     payment_method: str | None) -> tuple[str, str]:
    """Create and submit a Sales Invoice from the Sales Order, then a Payment
    Entry that settles it. Returns ``(sales_invoice_name, payment_entry_name)``.
    """
    sales_order = frappe.get_doc("Sales Order", sales_order_name)
    settings = get_ecommerce_settings()

    sales_invoice = _make_sales_invoice(sales_order)
    sales_invoice_name = sales_invoice.name

    payment_entry_name = _create_payment_entry(
        sales_order=sales_order,
        sales_invoice=sales_invoice,
        confirmation_code=confirmation_code,
        payment_method=payment_method,
        settings=settings,
    )
    return sales_invoice_name, payment_entry_name


def _make_sales_invoice(sales_order: "frappe.Document") -> "frappe.Document":
    try:
        from erpnext.selling.doctype.sales_order.sales_order import make_sales_invoice
    except ImportError:
        frappe.throw("ERPNext is not installed.", frappe.ValidationError)

    sales_invoice = make_sales_invoice(sales_order.name, ignore_permissions=True)
    sales_invoice.update_stock = 0  # stock moves on Delivery Note, not here
    sales_invoice.insert(ignore_permissions=True)
    sales_invoice.submit()
    return sales_invoice


def _create_payment_entry(sales_order: "frappe.Document", sales_invoice: "frappe.Document",
                          confirmation_code: str | None, payment_method: str | None,
                          settings: "frappe.Document") -> str:
    company = sales_order.company or settings.default_company or frappe.defaults.get_user_default("Company")
    if not company:
        frappe.throw("No company configured.", frappe.ValidationError)

    mode_of_payment = settings.mode_of_payment or _default_mode_of_payment()
    if not mode_of_payment:
        frappe.throw("No Mode of Payment configured in Ecommerce Settings.", frappe.ValidationError)

    paid_to = _paid_to_account(company, mode_of_payment)
    debtors_account = sales_invoice.debit_to or _debtors_account(company)

    pe = frappe.get_doc(
        {
            "doctype": "Payment Entry",
            "payment_type": "Receive",
            "posting_date": today(),
            "company": company,
            "mode_of_payment": mode_of_payment,
            "party_type": "Customer",
            "party": sales_order.customer,
            "paid_from": debtors_account,
            "paid_to": paid_to,
            "paid_amount": sales_invoice.grand_total,
            "received_amount": sales_invoice.grand_total,
            "reference_no": confirmation_code or "",
            "reference_date": today(),
            "references": [
                {
                    "reference_doctype": "Sales Invoice",
                    "reference_name": sales_invoice.name,
                    "total_amount": sales_invoice.grand_total,
                    "outstanding_amount": sales_invoice.grand_total,
                    "allocated_amount": sales_invoice.grand_total,
                }
            ],
        }
    )
    pe.insert(ignore_permissions=True)
    pe.submit()
    return pe.name


def _default_mode_of_payment() -> str | None:
    return frappe.db.get_value("Mode of Payment", {"enabled": 1}, "name", order_by="creation asc")


def _paid_to_account(company: str, mode_of_payment: str) -> str:
    account = frappe.db.get_value("Mode of Payment Account", {"parent": mode_of_payment, "company": company},
                                  "default_account")
    if account:
        return account
    account = frappe.db.get_value("Account",
                                  {"company": company, "account_type": "Bank", "is_group": 0}, "name")
    if not account:
        frappe.throw("No bank account found for the company.", frappe.ValidationError)
    return account


def _debtors_account(company: str) -> str:
    account = frappe.db.get_value("Company", company, "default_receivable_account")
    if not account:
        frappe.throw("No default receivable account for the company.", frappe.ValidationError)
    return account
