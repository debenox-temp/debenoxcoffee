# API Documentation — custom_ecommerce

All business data lives in ERPNext. The Next.js storefront talks to ERPNext
**only** through the whitelisted methods below, via the standard Frappe REST
API:

```
POST /api/method/<method>
Content-Type: application/json
Authorization: token <api_key>:<api_secret>
```

The Next.js server keeps the ERPNext integration credentials server-side and
maps the authenticated Keycloak user to their ERPNext `Customer` record before
calling any customer-scoped method. Customers never receive unrestricted ERPNext
resource access.

## Authentication & authorization model

| Scope            | Auth                            | How it works |
|------------------|---------------------------------|--------------|
| Public storefront| Guest (no token)                | `allow_guest=True` methods return published products only |
| Customer         | ERPNext token for the *integration account* + `customer` resolved from the verified identity | Methods verify the resolved `Customer` owns the records they touch |
| Administrator    | ERPNext token for an account with the `Ecommerce API` role | `admin_*` methods assert the role before returning data |

> **Identity mapping.** The Next.js server never trusts a browser-supplied
> customer id. It verifies the session (Keycloak or demo), reads the Keycloak
> `sub`, resolves the ERPNext `Customer Identity` record, and passes the
> resulting `customer` name to the API. Customer scoping is therefore enforced
> by the server, not by a user-controllable parameter.

## Products (public)

### `get_products`
List published, active website items.

**Request:** `{ "search": string?, "item_group": string?, "page": int=1, "page_size": int=20 }`

**Response:** `{ "data": [Product], "total": int }`

`Product`: `item_code`, `name`, `item_group`, `description`, `route`,
`image`, `thumbnail`, `stock_uom`, `in_stock`, `rate`, `currency`,
`stock: { available_qty, reserved_qty, warehouse }`.

### `get_product`
Single product by item code.

**Request:** `{ "item_code": string }`
**Response:** `Product` (with `gallery: [images]`).

### `get_categories`
Item groups with published products.

**Response:** `[{ "name": string, "product_count": int }]`

### `get_prices`
Price-list rates for one or more items.

**Request:** `{ "item_codes": string[], "price_list": string? }`
**Response:** `{ "<item_code>": { "rate": number, "currency": "UGX" } }`

### `get_availability`
Warehouse stock availability.

**Request:** `{ "item_codes": string[], "warehouse": string? }`
**Response:** `{ "<item_code>": { "available_qty": number, "reserved_qty": number, "in_stock": bool } }`

### `search_products`
Free-text search across name/description.

**Request:** `{ "query": string, "page": int?, "page_size": int? }`
**Response:** same shape as `get_products`.

### `get_payment_destination`
Customer-facing bank / mobile-money details (for reference payments).

**Request:** `{}` (guest or customer)
**Response:** `{ "bank_name", "bank_account_holder", "bank_account_number", "mobile_money_provider", "mobile_money_account_name", "mobile_money_phone", "payment_destination_notes" }`

## Customer (server-resolved identity)

### `get_or_create_customer`
Create/return the ERPNext `Customer` and `Customer Identity` for a verified
Keycloak subject. Called by the Next.js server during login/first request.

**Request:** `{ "keycloak_sub": string, "email": string, "customer_name": string, "mobile_no": string? }`
**Response:** `{ "customer": string, "created": bool }`

### `get_my_profile`
**Request:** `{ "customer": string }` (resolved server-side)
**Response:** `CustomerProfile` — name, contact, address, registration date.

### `update_my_profile`
**Request:** `{ "customer": string, "customer_name", "mobile_no", "email", "address": { ... } }`
**Response:** updated `CustomerProfile`.

## Orders

### `checkout`
Create a Sales Order from a validated cart, reserve stock, and create the
payment request.

**Request:**
```json
{
  "customer": "CUST-00001",
  "cart": [{ "item_code": "GREEN-COFFEE-BEANS", "qty": 2 }],
  "fulfilment_method": "Delivery" | "Collection",
  "contact_phone": "+256...",
  "delivery_address_line": "...", "district": "...", "city_town": "...",
  "collection_location": "..."
}
```
**Response:** `{ "sales_order", "grand_total", "currency", "order_tracking_id", "redirect_url", "payment_transaction" }`

### `get_my_orders`
**Request:** `{ "customer": string }`
**Response:** `OrderSummary[]` — name, date, totals, payment/fulfilment status.

### `get_my_order`
**Request:** `{ "customer": string, "name": string }` (ownership verified)
**Response:** `OrderDetail` — items, totals, fulfilment fields, payment ref.

### `get_payment_status`
**Request:** `{ "customer": string, "sales_order": string }`
**Response:** `{ "status", "pesapal_reference", "amount", "currency" }`

## Payments

### `get_my_transactions`
**Request:** `{ "customer": string }`
**Response:** `Transaction[]` — Pesapal reference, method, status, amount, date.

### `get_my_receipts`
**Request:** `{ "customer": string }`
**Response:** `Receipt[]` — receipt no, order, amount, payment method, PDF url.

### `get_my_receipt`
**Request:** `{ "customer": string, "name": string }`
**Response:** `Receipt`.

### `verify_payment`
Called server-side (after checkout) to re-check a Pesapal transaction.
**Request:** `{ "order_tracking_id": string }`

### `ipn`
Pesapal IPN webhook receiver. Verifies the notification, fetches the
transaction status from Pesapal, validates amount/currency/reference, records a
`Payment Transaction`, creates the `Payment Entry`, updates the Sales Order, and
generates the receipt. **Idempotent** — duplicate IPNs are detected and ignored.

### `payment_callback`
Handles the customer's return from Pesapal (redirect). Does **not** trust the
redirect; it independently verifies with Pesapal.

## Administrator (`Ecommerce API` role required)

| Method | Purpose |
|--------|---------|
| `admin_get_analytics` | Revenue, counts, payment breakdown, low-stock, recent orders/transactions |
| `admin_get_customers` | All customers with contact info |
| `admin_get_customer` | Single customer profile |
| `admin_get_products` | All products with stock |
| `admin_create_product` | Create Item + Item Price |
| `admin_update_product` | Edit item fields |
| `admin_set_price` | Update price-list rate |
| `admin_set_stock` | Adjust stock (via supported workflow) |
| `admin_get_orders` / `admin_get_order` | All orders / single order |
| `admin_update_fulfilment` | Move order through delivery/collection status |
| `admin_get_transactions` | All transactions |
| `admin_get_payment_settings` | Current payment destination |
| `admin_update_payment_settings` | Update customer-facing payment details (audited) |

## Error format

Non-2xx responses are JSON: `{ "error": string, "exc_type"? , "exc"? }`.
`404` means not found, `401`/`403` mean authentication/authorization failure,
`400` means invalid input, `409`/`417` indicate a business-rule conflict (e.g.
insufficient stock, duplicate payment).
