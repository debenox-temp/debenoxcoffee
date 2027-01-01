"""Hooks for the custom_ecommerce Frappe app.

This app is intentionally API-only: it exposes whitelisted REST methods and
runs background jobs. It does not ship any Desk UI.
"""

app_name = "custom_ecommerce"
app_title = "Custom Ecommerce"
app_publisher = "Business Name"
app_description = "E-commerce API, Pesapal payments, receipts, fulfilment and identity mapping for ERPNext"
app_email = "sales@domainname.com"
app_license = "MIT"

# ---------------------------------------------------------------------------
# Document events
# ---------------------------------------------------------------------------
doc_events = {
    "Sales Order": {
        "on_cancel": "custom_ecommerce.fulfilment.on_sales_order_cancel",
        "before_save": "custom_ecommerce.fulfilment.before_sales_order_save",
    }
}

# ---------------------------------------------------------------------------
# Scheduler events
# ---------------------------------------------------------------------------
scheduler_events = {
    "cron": {
        # Reconcile payments that are stuck in Pending/Processing.
        "*/15 * * * *": [
            "custom_ecommerce.payments.reconcile_pending_payments",
        ],
        # Low-stock notification sweep, hourly.
        "0 * * * *": [
            "custom_ecommerce.stock.notify_low_stock",
        ],
        # Expire abandoned reservations / orders, daily.
        "0 2 * * *": [
            "custom_ecommerce.fulfilment.expire_stale_orders",
        ],
    }
}

# ---------------------------------------------------------------------------
# Static assets (none required for an API-only app)
# ---------------------------------------------------------------------------
app_include_js = []
app_include_css = []
web_include_js = []
web_include_css = []

# ---------------------------------------------------------------------------
# Installation hooks
# ---------------------------------------------------------------------------
after_install = "custom_ecommerce.install.after_install"
before_uninstall = "custom_ecommerce.install.before_uninstall"

# ---------------------------------------------------------------------------
# Permissions / roles
# ---------------------------------------------------------------------------
# The app relies on the native "Customer" and "System Manager" roles plus the
# least-privilege integration user. No extra roles are required.

fixtures = []

# ---------------------------------------------------------------------------
# Whitelisted methods are decorated with @frappe.whitelist() in their modules.
# ---------------------------------------------------------------------------
