from frappe import _


def get_data():
    """Minimal Desk configuration — this app is API-only."""
    return [
        {
            "module_name": "Custom Ecommerce",
            "color": "#2563eb",
            "icon": "octicon octicon-globe",
            "type": "module",
            "label": _("Custom Ecommerce"),
        }
    ]
