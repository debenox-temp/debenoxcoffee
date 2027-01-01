"""Install / uninstall hooks for custom_ecommerce."""
from __future__ import annotations

import frappe

from custom_ecommerce.constants import INTEGRATION_ROLE
from custom_ecommerce.settings import get_ecommerce_settings


def after_install() -> None:
    _ensure_integration_role()
    _ensure_settings()


def before_uninstall() -> None:
    # Role is left in place intentionally (it may be shared); DocTypes are
    # removed automatically by bench uninstall.
    pass


def _ensure_integration_role() -> None:
    if not frappe.db.exists("Role", INTEGRATION_ROLE):
        role = frappe.get_doc({"doctype": "Role", "role_name": INTEGRATION_ROLE})
        role.insert(ignore_permissions=True)


def _ensure_settings() -> None:
    settings = get_ecommerce_settings()
    changed = False
    if not settings.currency:
        settings.currency = "UGX"
        changed = True
    if not settings.default_company:
        company = frappe.db.get_single_value("Global Defaults", "default_company")
        if company:
            settings.default_company = company
            changed = True
    if changed:
        settings.save(ignore_permissions=True)
