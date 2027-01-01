"""Audit logging for sensitive operations."""
from __future__ import annotations

import frappe

from custom_ecommerce.utils import client_ip, now


def log(action: str, reference_doctype: str | None = None, reference_name: str | None = None,
        details: str | dict | None = None, user: str | None = None) -> None:
    """Append an Ecommerce Audit Log record.

    Never raises — audit logging must not break the calling operation.
    """
    try:
        if details is not None and not isinstance(details, str):
            details = frappe.as_json(details)
        doc = frappe.get_doc(
            {
                "doctype": "Ecommerce Audit Log",
                "action": action,
                "reference_doctype": reference_doctype,
                "reference_name": reference_name,
                "details": details,
                "user": user or frappe.session.user,
                "ip_address": client_ip(),
                "timestamp": now(),
            }
        )
        doc.insert(ignore_permissions=True)
    except Exception:
        frappe.log_error(
            title="Ecommerce audit log failed",
            message=frappe.get_traceback(),
        )
