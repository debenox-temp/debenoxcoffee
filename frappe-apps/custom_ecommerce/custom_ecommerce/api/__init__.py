"""Public whitelisted API surface.

Importing the names here makes them resolvable as
``custom_ecommerce.api.<method>`` for ``/api/method/...`` routes.
"""
from custom_ecommerce.api.admin import (
    admin_create_product,
    admin_get_analytics,
    admin_get_customer,
    admin_get_customers,
    admin_get_order,
    admin_get_orders,
    admin_get_payment_settings,
    admin_get_products,
    admin_get_transactions,
    admin_set_price,
    admin_set_stock,
    admin_update_fulfilment,
    admin_update_payment_settings,
    admin_update_product,
)
from custom_ecommerce.api.customer import (
    get_my_profile,
    get_or_create_customer,
    update_my_profile,
)
from custom_ecommerce.api.orders import (
    checkout,
    get_my_order,
    get_my_orders,
    get_payment_status,
)
from custom_ecommerce.api.payments import (
    get_my_receipt,
    get_my_receipts,
    get_my_transactions,
    ipn,
    payment_callback,
    verify_payment,
)
from custom_ecommerce.api.products import (
    get_availability,
    get_categories,
    get_payment_destination,
    get_prices,
    get_product,
    get_products,
    search_products,
)

__all__ = [
    # products
    "get_products", "get_product", "get_categories", "get_prices",
    "get_availability", "search_products", "get_payment_destination",
    # customer
    "get_or_create_customer", "get_my_profile", "update_my_profile",
    # orders
    "checkout", "get_my_orders", "get_my_order", "get_payment_status",
    # payments
    "get_my_transactions", "get_my_receipts", "get_my_receipt",
    "verify_payment", "ipn", "payment_callback",
    # admin
    "admin_get_analytics", "admin_get_customers", "admin_get_customer",
    "admin_get_products", "admin_create_product", "admin_update_product",
    "admin_set_price", "admin_set_stock", "admin_get_orders", "admin_get_order",
    "admin_update_fulfilment", "admin_get_transactions",
    "admin_get_payment_settings", "admin_update_payment_settings",
]
