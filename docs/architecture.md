# Architecture

Debenox Coffee is a single-vendor storefront backed directly by PostgreSQL.
There is no separate ERP/business backend — the Next.js application is the
only application layer and PostgreSQL is the single source of truth.

## Components

- **Next.js (App Router)** — customer storefront, customer dashboard and admin
  dashboard. Server components and route handlers query PostgreSQL directly.
- **PostgreSQL 16** — relational store for all business data.

## Data model

| Domain | Table | Notes |
| --- | --- | --- |
| Products | `products` | item code, name, group, price, stock, reorder level |
| Customers | `customers` | identity subject (`id`) → customer code |
| Orders | `orders`, `order_items` | header + line items |
| Payments | `transactions` | payment status, method, reference |
| Receipts | `receipts` | paid receipts (issued only for verified payments) |
| Settings | `settings` | key/value JSON (payment destination, etc.) |

Schema and seed live in [`db/init.sql`](../db/init.sql) and are applied
automatically on first boot via `docker-entrypoint-initdb.d`.

## Data access

All database access is server-side only:

- `src/lib/db.ts` — `pg` pool, `query`, `queryOne`, `withTransaction`.
- `src/lib/storefront.ts` — typed data-access functions (products, customers,
  orders, transactions, receipts, checkout, admin analytics).

Client components never touch the database or credentials directly; they call
route handlers (`/api/...`) or read data rendered by server components.

## Auth model

Authentication is a simulated local sign-in (no external identity provider).
The session subject (`sub`) maps to a row in `customers.id`, so customer
ownership checks are enforced server-side by filtering on `customer = sub`.

## Pricing & stock

- Prices are stored in `products.price_rate` (UGX). Order totals are computed
  server-side; the browser never supplies trusted prices.
- Stock is `stock_qty - reserved_qty`. Checkout validates availability and
  increments `reserved_qty` inside a transaction to prevent overselling.

## Checkout flow

1. Customer adds products to the cart.
2. Checkout posts to `/api/checkout`.
3. The server loads current prices, validates stock, computes the total, and
   inserts the order, line items and a `Pending` transaction in one transaction.
4. The customer is redirected to the order-confirmation page.
