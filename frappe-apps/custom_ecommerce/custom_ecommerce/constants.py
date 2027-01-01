"""Shared constants for the custom_ecommerce app."""

APP_NAME = "custom_ecommerce"

# Integration role granted to the least-privilege ERPNext API account.
INTEGRATION_ROLE = "Ecommerce API"

# Payment statuses (kept in sync with the Payment Transaction DocType select).
PAYMENT_STATUS = ("Pending", "Processing", "Successful", "Failed", "Cancelled", "Expired")

PAYMENT_STATUS_PENDING = "Pending"
PAYMENT_STATUS_PROCESSING = "Processing"
PAYMENT_STATUS_SUCCESSFUL = "Successful"
PAYMENT_STATUS_FAILED = "Failed"
PAYMENT_STATUS_CANCELLED = "Cancelled"
PAYMENT_STATUS_EXPIRED = "Expired"

# Fulfilment methods
FULFILMENT_DELIVERY = "Delivery"
FULFILMENT_COLLECTION = "Collection"

# Pesapal environments
PESAPAL_SANDBOX = "Sandbox"
PESAPAL_LIVE = "Live"

PESAPAL_BASE_URLS = {
    PESAPAL_SANDBOX: "https://cybqa.pesapal.com/pesapalv3",
    PESAPAL_LIVE: "https://pay.pesapal.com/v3",
}

# Pesapal payment status descriptions -> internal status
PESAPAL_STATUS_MAP = {
    "COMPLETED": PAYMENT_STATUS_SUCCESSFUL,
    "PENDING": PAYMENT_STATUS_PROCESSING,
    "FAILED": PAYMENT_STATUS_FAILED,
    "INVALID": PAYMENT_STATUS_FAILED,
    "REVERSED": PAYMENT_STATUS_FAILED,
}

# Delivery statuses
DELIVERY_STATUS = (
    "Awaiting Payment",
    "Payment Confirmed",
    "Processing",
    "Ready for Dispatch",
    "Dispatched",
    "Delivered",
)

COLLECTION_STATUS = (
    "Awaiting Payment",
    "Payment Confirmed",
    "Preparing Order",
    "Ready for Collection",
    "Collected",
)
