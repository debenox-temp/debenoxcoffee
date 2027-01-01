# custom_ecommerce

A Frappe application that extends ERPNext with a customer-facing e-commerce API,
Pesapal API 3.0 payment integration, customer identity mapping, payment receipts,
fulfilment extensions and audit logging.

ERPNext remains the single source of truth for all business data. This app adds
only what ERPNext does not provide natively.

## What it provides

| Module | Purpose |
|--------|---------|
| `custom_ecommerce/api` | Whitelisted REST endpoints (`/api/method/custom_ecommerce.api.*`) |
| `custom_ecommerce/pesapal.py` | Pesapal API 3.0 client (token, submit, IPN, status) |
| `custom_ecommerce/payments.py` | Payment orchestration + idempotency + reconciliation |
| `custom_ecommerce/accounting.py` | Sales Invoice + Payment Entry creation (native ERPNext) |
| `custom_ecommerce/receipts.py` | UGX PDF receipt generation |
| `custom_ecommerce/email.py` | Order/payment/fulfilment notifications |
| `custom_ecommerce/stock.py` | Availability, reservation, low-stock alerts |
| `custom_ecommerce/fulfilment.py` | Delivery/collection status + doc events |
| `custom_ecommerce/identity.py` | Identity `subject` → ERPNext `Customer` mapping |

## DocTypes

- `Ecommerce Settings` (singleton)
- `Customer Identity`
- `Payment Transaction`
- `Payment Receipt`
- `Ecommerce Audit Log`

## Custom fields (fixtures)

- `Customer.identity_subject`
- `Sales Order`: `ecommerce_order`, `payment_status`, `fulfilment_method`,
  `fulfilment_status`, delivery/collection contact fields.

## Install

```bash
bench get-app https://github.com/yourorg/custom_ecommerce.git
bench --site yoursite install-app custom_ecommerce
bench --site yoursite migrate
```

See the repository `docs/` folder for full API and deployment documentation.
