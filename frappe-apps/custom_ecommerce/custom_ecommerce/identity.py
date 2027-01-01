"""Mapping between Keycloak subjects and ERPNext Customer records.

The Keycloak ``sub`` is the only trusted identity token passed from the
Next.js server. It is resolved server-side to an ERPNext Customer; browser
supplied customer IDs are never accepted.
"""
from __future__ import annotations

import frappe

from custom_ecommerce.audit import log
from custom_ecommerce.utils import clean_text, not_found

CUSTOMER_IDENTITY_DOCTYPE = "Customer Identity"


def resolve_customer(keycloak_sub: str | None) -> "frappe.Document":
    """Return the Customer linked to a Keycloak subject, or raise."""
    keycloak_sub = clean_text(keycloak_sub, 200)
    if not keycloak_sub:
        not_found("Missing identity.")

    customer_name = frappe.db.get_value(
        CUSTOMER_IDENTITY_DOCTYPE, {"keycloak_subject": keycloak_sub}, "customer"
    )
    if not customer_name:
        not_found("No customer is linked to this identity.")

    return frappe.get_doc("Customer", customer_name)


def resolve_customer_name(keycloak_sub: str | None) -> str | None:
    keycloak_sub = clean_text(keycloak_sub, 200)
    if not keycloak_sub:
        return None
    return frappe.db.get_value(
        CUSTOMER_IDENTITY_DOCTYPE, {"keycloak_subject": keycloak_sub}, "customer"
    )


def get_or_create_customer(keycloak_sub: str, email: str | None = None,
                           first_name: str | None = None,
                           last_name: str | None = None) -> "frappe.Document":
    """Resolve an existing mapping or create a Customer + mapping row.

    Returns the Customer document.
    """
    keycloak_sub = clean_text(keycloak_sub, 200)
    if not keycloak_sub:
        frappe.throw("keycloak_sub is required.", frappe.ValidationError)

    email = clean_text(email, 140)
    first_name = clean_text(first_name, 140)
    last_name = clean_text(last_name, 140)

    existing = resolve_customer_name(keycloak_sub)
    if existing:
        customer = frappe.get_doc("Customer", existing)
        _sync_contact(customer, email, first_name, last_name)
        return customer

    # Look for an existing Customer with the same keycloak_subject custom field
    # (covers customers created before the mapping table was introduced).
    customer_name = frappe.db.get_value("Customer", {"keycloak_subject": keycloak_sub}, "name")
    if customer_name:
        customer = frappe.get_doc("Customer", customer_name)
        _ensure_mapping(keycloak_sub, customer, email)
        _sync_contact(customer, email, first_name, last_name)
        return customer

    # Look for a customer group that carries e-commerce customers.
    group = _customer_group()

    customer_name = _customer_name(email, first_name, last_name, keycloak_sub)
    customer = frappe.get_doc(
        {
            "doctype": "Customer",
            "customer_name": customer_name,
            "customer_type": "Individual",
            "customer_group": group,
            "territory": frappe.db.get_single_value("Selling Settings", "territory")
            or "All Territories",
            "keycloak_subject": keycloak_sub,
        }
    )
    customer.insert(ignore_permissions=True)

    _ensure_mapping(keycloak_sub, customer, email)
    _sync_contact(customer, email, first_name, last_name)
    log("customer_linked", "Customer", customer.name, {"keycloak_subject": keycloak_sub})
    return customer


def _ensure_mapping(keycloak_sub: str, customer: "frappe.Document", email: str | None) -> None:
    if not frappe.db.exists(CUSTOMER_IDENTITY_DOCTYPE, {"keycloak_subject": keycloak_sub}):
        frappe.get_doc(
            {
                "doctype": CUSTOMER_IDENTITY_DOCTYPE,
                "keycloak_subject": keycloak_sub,
                "customer": customer.name,
                "email": email,
            }
        ).insert(ignore_permissions=True)


def _sync_contact(customer: "frappe.Document", email: str | None, first_name: str | None,
                  last_name: str | None) -> None:
    """Create or update the primary Contact for a customer."""
    if not email:
        return
    contact_name = None
    if customer.customer_primary_contact:
        contact_name = customer.customer_primary_contact
    else:
        contact_name = frappe.db.get_value(
            "Dynamic Link",
            {"link_doctype": "Customer", "link_name": customer.name, "parenttype": "Contact"},
            "parent",
        )

    if contact_name and frappe.db.exists("Contact", contact_name):
        contact = frappe.get_doc("Contact", contact_name)
        if first_name:
            contact.first_name = first_name
        if last_name:
            contact.last_name = last_name
        _ensure_contact_email(contact, email)
        contact.save(ignore_permissions=True)
        if not customer.customer_primary_contact:
            customer.customer_primary_contact = contact.name
            customer.save(ignore_permissions=True)
    else:
        contact = frappe.get_doc(
            {
                "doctype": "Contact",
                "first_name": first_name or email.split("@")[0] or "Customer",
                "last_name": last_name or "",
                "email_ids": [{"email_id": email, "is_primary": 1}],
                "links": [{"link_doctype": "Customer", "link_name": customer.name}],
            }
        )
        contact.insert(ignore_permissions=True)
        customer.customer_primary_contact = contact.name
        customer.save(ignore_permissions=True)


def _ensure_contact_email(contact: "frappe.Document", email: str) -> None:
    if not any(row.email_id == email for row in contact.email_ids):
        contact.append("email_ids", {"email_id": email, "is_primary": 0})


def _customer_group() -> str:
    group = frappe.db.get_single_value("Selling Settings", "customer_group")
    if group and frappe.db.exists("Customer Group", group):
        return group
    return "All Customer Groups"


def _customer_name(email: str, first_name: str, last_name: str, keycloak_sub: str) -> str:
    if first_name or last_name:
        return " ".join(p for p in (first_name, last_name) if p).strip()
    if email:
        return email
    return keycloak_sub[-12:]
