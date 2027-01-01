"""Customer-facing account endpoints.

Identity is always resolved from the Keycloak ``sub`` supplied by the
Next.js server (which has already verified the Keycloak token). The browser
never supplies an arbitrary customer ID.
"""
from __future__ import annotations

import frappe

from custom_ecommerce import audit, identity
from custom_ecommerce.utils import clean_text, rate_limit, request_identifier, require_integration


@frappe.whitelist(allow_guest=False)
def get_or_create_customer(keycloak_sub: str | None = None, email: str | None = None,
                           first_name: str | None = None,
                           last_name: str | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=60)
    keycloak_sub = keycloak_sub or frappe.form_dict.get("keycloak_sub")
    email = email or frappe.form_dict.get("email")
    first_name = first_name or frappe.form_dict.get("first_name")
    last_name = last_name or frappe.form_dict.get("last_name")

    customer = identity.get_or_create_customer(keycloak_sub, email, first_name, last_name)
    return _profile_payload(customer)


@frappe.whitelist(allow_guest=False)
def get_my_profile(keycloak_sub: str | None = None) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=60)
    customer = identity.resolve_customer(keycloak_sub or frappe.form_dict.get("keycloak_sub"))
    return _profile_payload(customer)


@frappe.whitelist(allow_guest=False)
def update_my_profile(keycloak_sub: str | None = None, **kwargs) -> dict:
    require_integration()
    rate_limit(request_identifier(), limit=60)
    customer = identity.resolve_customer(keycloak_sub or frappe.form_dict.get("keycloak_sub"))

    data = kwargs or frappe.form_dict
    # Whitelist of updatable fields.
    if data.get("mobile_no"):
        customer.mobile_no = clean_text(data.get("mobile_no"), 30)
    if data.get("customer_name"):
        customer.customer_name = clean_text(data.get("customer_name"), 140)

    address_data = data.get("address")
    if address_data:
        _upsert_address(customer, address_data)

    customer.save(ignore_permissions=True)
    audit.log("customer_profile_updated", "Customer", customer.name)
    return _profile_payload(customer)


def _upsert_address(customer: "frappe.Document", address_data) -> None:
    """Create/update the customer's primary shipping Address."""
    if isinstance(address_data, str):
        import json

        try:
            address_data = json.loads(address_data)
        except ValueError:
            address_data = {}

    address_name = None
    link = frappe.db.get_value(
        "Dynamic Link",
        {"link_doctype": "Customer", "link_name": customer.name, "parenttype": "Address"},
        "parent",
    )
    if link:
        address_name = link

    fields = {
        "address_line1": clean_text(address_data.get("address_line1"), 140),
        "city": clean_text(address_data.get("city"), 140),
        "state": clean_text(address_data.get("district"), 140),
        "country": clean_text(address_data.get("country"), 140) or "Uganda",
        "phone": clean_text(address_data.get("phone"), 30),
    }
    if address_name:
        doc = frappe.get_doc("Address", address_name)
        doc.update(fields)
        doc.save(ignore_permissions=True)
    elif any(fields.values()):
        doc = frappe.get_doc(
            {
                "doctype": "Address",
                "address_title": customer.customer_name,
                "address_type": "Shipping",
                "is_primary_address": 1,
                "links": [{"link_doctype": "Customer", "link_name": customer.name}],
                **fields,
            }
        )
        doc.insert(ignore_permissions=True)


def _profile_payload(customer: "frappe.Document") -> dict:
    return {
        "customer": customer.name,
        "customer_name": customer.customer_name,
        "customer_group": customer.customer_group,
        "territory": customer.territory,
        "mobile_no": customer.mobile_no,
        "email": _primary_email(customer),
        "keycloak_subject": customer.get("keycloak_subject"),
        "address": _primary_address(customer),
    }


def _primary_email(customer: "frappe.Document") -> str:
    if customer.customer_primary_contact:
        return frappe.db.get_value("Contact", customer.customer_primary_contact, "email_id") or ""
    contact = frappe.db.get_value(
        "Dynamic Link",
        {"link_doctype": "Customer", "link_name": customer.name, "parenttype": "Contact"},
        "parent",
    )
    return frappe.db.get_value("Contact", contact, "email_id") if contact else ""


def _primary_address(customer: "frappe.Document") -> dict | None:
    link = frappe.db.get_value(
        "Dynamic Link",
        {"link_doctype": "Customer", "link_name": customer.name, "parenttype": "Address"},
        "parent",
    )
    if not link:
        return None
    addr = frappe.get_doc("Address", link)
    return {
        "address_line1": addr.address_line1,
        "city": addr.city,
        "district": addr.state,
        "country": addr.country,
        "phone": addr.phone,
    }
