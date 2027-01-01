# Data layer

This document describes the server-side data-access functions exposed by the
storefront. They are **not** public REST endpoints — they are TypeScript
functions in `apps/web/src/lib/storefront.ts`, used by server components and
route handlers, and they always run with server-side authorization.

## Public storefront

| Function | Returns |
| --- | --- |
| `getProducts({ search?, category?, start?, pageLength? })` | `{ data: Product[], total }` (paginated) |
| `getProduct(itemCode)` | `Product \| null` |
| `getCategories()` | `Category[]` |
| `searchProducts(search)` | `Product[]` |
| `getPaymentDestination()` | `PaymentDestination` |

## Customer (authenticated by session subject)

| Function | Returns |
| --- | --- |
| `getCustomerProfile(sub)` | `CustomerProfile` |
| `updateCustomerProfile(sub, data)` | `CustomerProfile` |
| `getMyOrders(sub)` | `OrderSummary[]` |
| `getMyOrder(sub, orderName)` | `OrderDetail \| null` |
| `getMyTransactions(sub)` | `Transaction[]` |
| `getMyReceipts(sub)` | `Receipt[]` |
| `getPaymentStatus(sub, orderName)` | `{ payment_status, transaction_status? }` |

These functions are scoped to the authenticated subject; a customer can only
see their own rows.

## Checkout

| Function | Returns |
| --- | --- |
| `checkout(sub, input)` | `CheckoutResult` |

`checkout` validates stock, computes the total server-side, and inserts the
order, line items and a `Pending` transaction atomically.

## Admin

| Function | Returns |
| --- | --- |
| `getAnalytics({ fromDate?, toDate? })` | revenue, counts, payments, low stock, recent orders/transactions |
| `adminGetProducts()` | `Product[]` |
| `adminGetOrders()` | `OrderSummary[]` |
| `adminGetOrder(orderName)` | `OrderDetail \| null` |
| `adminGetTransactions()` | `Transaction[]` |
| `adminGetCustomers()` | `CustomerProfile & { name, order_count }[]` |
| `adminGetPaymentSettings()` | `PaymentDestination & { pesapal_mode? }` |
| `adminUpdatePaymentSettings(data)` | `PaymentDestination` |

Admin pages enforce the `administrator` role before rendering these results.

## Domain types

See `apps/web/src/lib/types.ts` for `Product`, `Category`, `CustomerProfile`,
`OrderSummary`, `OrderDetail`, `Transaction`, `Receipt`, `PaymentDestination`,
`CheckoutInput` and `CheckoutResult`.
