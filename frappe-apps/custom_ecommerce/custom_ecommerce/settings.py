"""Accessor for the Ecommerce Settings singleton DocType."""
from __future__ import annotations

import frappe

SETTINGS_DOCTYPE = "Ecommerce Settings"


def get_ecommerce_settings() -> "frappe.Document":
    """Return the Ecommerce Settings document (created on demand)."""
    if not frappe.db.exists(SETTINGS_DOCTYPE, SETTINGS_DOCTYPE):
        doc = frappe.new_doc(SETTINGS_DOCTYPE)
        doc.name = SETTINGS_DOCTYPE
        doc.insert(ignore_permissions=True)
        return doc
    return frappe.get_doc(SETTINGS_DOCTYPE, SETTINGS_DOCTYPE)


def get_setting(fieldname: str, default=None):
    settings = get_ecommerce_settings()
    value = settings.get(fieldname)
    return value if value not in (None, "") else default
