# Architecture — ERPNext-Powered E-Commerce Platform

> Single source of truth: **ERPNext**. Customer-facing surface: **Next.js**.
> Identity: **Keycloak**. Payments: **Pesapal API 3.0**. Currency: **UGX**.

---

## 1. System Context

```
                        ┌──────────────────────────────────────────────┐
                        │                Internet / HTTPS              │
                        └───────┬───────────────┬───────────────┬──────┘
                                │               │               │
                     shop.yourdomain.com  auth.yourdomain.com  erp.yourdomain.com
                                │               │               │
                        ┌───────▼───┐   ┌───────▼───────┐   ┌───▼───────────────┐
                        │  Next.js   │   │   Keycloak    │   │   Frappe / Nginx  │
                        │  Storefront│   │  (OIDC IdP)   │   │  (ERPNext web)    │
                        │  Dashboards│   └───┬───────────┘   └───┬───────────────┘
                        └───┬───────┘       │                   │
                            │ server-side   │                   │
                            │ (token auth)  │   ┌───────────────▼───────────────┐
                            └───────────────┼──►│   Frappe / ERPNext backend     │
                                            │   │   + custom_ecommerce app       │
                                            │   │   (REST API, workers, jobs)    │
                                            │   └───────┬───────────────┬───────┘
                                            │           │               │
                                            │   ┌───────▼───┐   ┌───────▼───────┐
                                            │   │  MariaDB   │   │ Redis cache   │
                                            │   └───────────┘   │ Redis queue    │
                                            │                   └───────────────┘
                                            │
                                   ┌────────▼────────┐
                                   │  Pesapal API 3.0│
                                   │  (sandbox/prod) │
                                   └─────────────────┘
```

- `shop.yourdomain.com` — Next.js storefront + customer/admin dashboards.
- `auth.yourdomain.com` — Keycloak.
- `erp.yourdomain.com` — ERPNext web / Frappe REST API.
- MariaDB, Redis (cache + queue), websocket, scheduler, workers are **private** (internal network only).

---

## 2. Technology Stack (fixed by requirements)

| Layer            | Choice                                   |
|------------------|------------------------------------------|
| Storefront       | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, React Hook Form, Zod |
| Business backend | ERPNext + Frappe Framework + custom `custom_ecommerce` Frappe app (Python) |
| Database         | MariaDB (ERPNext-supported architecture)  |
| Identity         | Keycloak (OIDC, OAuth 2.0 Auth Code + PKCE), RBAC |
| Payments         | Pesapal API 3.0 (Mobile Money + bank)     |
| Email            | Gmail / Google Workspace SMTP (sales@domainname.com) |
| Infra            | Docker, Docker Compose (frappe_docker architecture), Dokploy |
| Currency         | UGX                                       |

**Hard constraints honoured:** no NestJS, no Prisma, no PostgreSQL. ERPNext is the
single source of truth for all business data.

---

## 3. What ERPNext Provides (Reused — NOT re-implemented)

The following native DocTypes are reused directly and are the only owners of their data:

| Concern     | Native DocTypes reused |
|-------------|------------------------|
| Products    | `Item`, `Item Group`, `Item Price`, `Price List`, `Website Item`, `Item Image`, `UOM` |
| Customers   | `Customer`, `Contact`, `Address` |
| Orders      | `Sales Order`, `Sales Order Item` |
| Accounting  | `Sales Invoice`, `Payment Entry`, `Payment Request`, `Payment Gateway Account`, `Mode of Payment`, `Account`, `GL Entry`, `Journal Entry` |
| Inventory   | `Warehouse`, `Bin`, `Stock Ledger Entry`, `Stock Reservation Entry` (v15+), `Delivery Note`, `Delivery Note Item` |
| Settings    | `E Commerce Settings`, `Website Settings`, `System Settings`, `Currency`, `Company` |
| Email       | `Email Account`, `Notification`, `Email Queue`, `Communication` |
| Permissions | `Role`, `DocPerm`, `User Permission`, `User` |

We **never** read/write ERPNext tables directly. All access goes through the
Frappe ORM / `frappe.client` / `frappe.get_doc(...).save()/submit()` and the
whitelisted REST endpoints, so ERPNext validation, permission, stock and
accounting workflows remain authoritative.

---

## 4. What the Custom Frappe App Provides

The `custom_ecommerce` Frappe app fills only the gaps ERPNext does not cover
natively for a Keycloak/Pesapal storefront:

1. **Customer identity mapping** — `Customer Identity` DocType mapping a Keycloak
   `sub` to an ERPNext `Customer` (plus a `keycloak_subject` custom field on
   `Customer` for direct lookup). Prevents trusting browser-supplied IDs.
2. **E-commerce settings** — `Ecommerce Settings` (singleton) for Pesapal
   credentials/mode, payment destination (bank + mobile money), shipping
   configuration, receipt settings, and integration-account references.
3. **Payment transaction ledger** — `Payment Transaction` DocType as the
   idempotent, auditable bridge between a Pesapal order and an ERPNext
   `Payment Entry`. Enforces amount/currency/reference validation and
   duplicate-IPN protection.
4. **Receipt management** — `Payment Receipt` DocType + PDF generator issuing
   UGX receipts **only after** verified payment.
5. **Audit log** — `Ecommerce Audit Log` for sensitive operations (payment
   destination changes, integration auth, fulfilment changes, profile updates).
6. **Purpose-built REST API** — whitelisted `custom_ecommerce.api.*` methods
   (see `docs/api-documentation.md`) wrapping the native DocTypes with
   pagination, validation, rate limiting, and ownership checks.
7. **Pesapal integration** — `custom_ecommerce/pesapal.py` implementing Pesapal
   API 3.0 (OAuth2 client-credentials, SubmitOrderRequest, IPN registration &
   handling, transaction status verification).
8. **Fulfilment extensions** — delivery/collection status + fields via custom
   fields on `Sales Order` (and Delivery Note usage), email notifications.

---

## 5. How Next.js Communicates with ERPNext

- Next.js holds **server-side only** ERPNext credentials for a dedicated,
  least-privilege **integration user** (`integration@example.com`) using
  Frappe **token auth** (`Authorization: token <api_key>:<api_secret>`).
- These credentials are **never** exposed to the browser. All ERPNext calls
  happen inside Next.js API route handlers / server components / server
  actions (`apps/web/src/lib/erpnext/client.ts`).
- Public storefront data (products, categories, prices, availability) is served
  through `GET /api/storefront/...` Next.js routes that call the whitelisted
  `custom_ecommerce.api.get_*` methods and cache safe responses.
- Authenticated customer data is served through `GET/POST /api/account/...`
  routes that:
  1. verify the Keycloak token server-side (JWT signature, issuer, audience,
     `azp`, expiry) using `jose`,
  2. resolve the Keycloak `sub`,
  3. pass `sub` to ERPNext methods which map it to the `Customer` and enforce
     per-record ownership server-side.

The browser talks **only** to Next.js. It never talks to ERPNext or Pesapal directly.

---

## 6. Authentication & Identity Mapping

1. Customer clicks **Sign in** → Next.js redirects to Keycloak
   `/realms/<realm>/protocol/openid-connect/auth` with `response_type=code`,
   `code_challenge`/`code_challenge_method=S256` (PKCE), `scope=openid email profile`.
2. Keycloak authenticates (login, registration with email verification, or
   password reset via Keycloak flows) and redirects back with an authorization code.
3. Next.js exchanges the code at the token endpoint (PKCE verifier +
   confidential-client secret) and obtains ID token + access token + refresh token.
4. Next.js verifies the ID token (`jose`): signature (JWKS), `iss`, `aud`, `azp`,
   `exp`, `nonce`. The session is stored in an **HTTP-only, secure, SameSite
   cookie** (signed/encrypted), containing only opaque session state — not tokens
   needed by the browser.
5. On first sign-in, Next.js calls `custom_ecommerce.api.get_or_create_customer`
   with the Keycloak `sub` + verified profile claims. ERPNext creates/links a
   `Customer` and writes `keycloak_subject` (and a `Customer Identity` row).
6. Every subsequent request maps `sub → Customer` **on the server**. The browser
   never supplies an arbitrary customer id.

**Roles (RBAC):**
- `customer` — Keycloak realm role assigned on self-registration via a default
  group/role mapper. Maps to ERPNext `Customer` portal-ish access only.
- `administrator` — Keycloak realm role granted manually. Maps to ERPNext
  admin-side endpoints guarded by `System Manager`/integration-user checks.

---

## 7. Pesapal → ERPNext Accounting Integration

```
Customer ──► Next.js checkout ──► ERPNext custom_ecommerce.api.checkout
                                        │ 1. re-price from Price List (UGX)
                                        │ 2. validate stock (Bin / reservation)
                                        │ 3. create Sales Order (draft → reserved)
                                        │ 4. create Payment Transaction (Pending)
                                        │ 5. call Pesapal SubmitOrderRequest
                                        ▼
                            Pesapal redirect_url (returned to browser)
                                        │
                              Customer completes payment
                                        │
                            Pesapal IPN ──► ERPNext custom_ecommerce.api.ipn
                                        │  (idempotent, signature/source check)
                                        ▼
                            verify via GetTransactionStatus (amount/currency/ref)
                                        │
                            create + submit Payment Entry (paid receipt)
                                        │
                            mark Payment Transaction Successful
                                        │
                            generate Payment Receipt (PDF) + email customer
```

**Payment statuses:** `Pending`, `Processing`, `Successful`, `Failed`,
`Cancelled`, `Expired`. Only `Successful` (independently verified) produces a
`Payment Entry` / receipt / accounting movement.

**Idempotency & security:**
- A single `Payment Transaction` keyed by `order_tracking_id` + `reference`
  prevents duplicate `Payment Entry` creation.
- Duplicate / delayed IPNs are de-duplicated by transaction status transitions.
- Amount + currency + reference are re-validated against the `Sales Order`
  before recording. Browser claims are never trusted.
- `Payment Entry` uses ERPNext's `mode of payment` → `paid_to` account mapping.

---

## 8. Inventory & Fulfilment

- ERPNext `Bin`/`Stock Ledger Entry` is the only stock truth. Next.js asks
  `custom_ecommerce.api.get_product_availability` (warehouse-aware, real-time).
- **Overselling prevention:** checkout re-checks availability and uses ERPNext
  **Stock Reservation Entry** (Frappe/ERPNext v15) to reserve against the Sales
  Order; reservation is released on cancellation/expiry.
- Fulfilment: `Delivery Note` for delivery, or direct sales-flow collection.
  Delivery/collection metadata (district, instructions, collection point, phone)
  stored as custom fields on `Sales Order`.
- Low-stock: scheduled job compares `Bin.actual_qty`/`projected_qty` against
  reorder levels and emails the admin.

---

## 9. Email (Gmail / Google Workspace)

- ERPNext `Email Account` (SMTP `smtp.gmail.com:587`, STARTTLS) with the
  `sales@domainname.com` mailbox (or a Google Group + authorized mailbox).
- Sent via Frappe `frappe.sendmail` / `Email Queue` with retries and delivery
  logging. Templates for order confirmation, payment success, dispatch and
  collection-ready notifications; PDF receipts attached.

---

## 10. Deployment (Dokploy)

- Custom image built from `frappe/erpnext` base + `custom_ecommerce` (matches
  `frappe_docker` custom-image workflow). See `infrastructure/docker/Dockerfile`.
- `docker-compose.yml` (dev) and `docker-compose.prod.yml` (prod) orchestrate:
  ERPNext backend, Frappe/Nginx web, MariaDB, Redis cache + queue, websocket,
  scheduler, workers (default/short/long), Next.js, Keycloak + Keycloak DB.
- Persistent volumes for MariaDB data, site files, and Keycloak DB.
- Deployed via Dokploy as separate services/apps with internal networks,
  health checks, restart policies, HTTPS via reverse proxy.
- Domains: `shop.yourdomain.com`, `erp.yourdomain.com`, `auth.yourdomain.com`.

See `docs/deployment.md` for the full GitHub → Dokploy guide.

---

## 11. Security Posture

- Keycloak OIDC + PKCE, server-side JWT verification, HTTP-only secure session cookies.
- Dedicated least-privilege ERPNext integration user (token auth), never the
  `Administrator` account, never exposed to the browser.
- Customer ownership enforced server-side; administrator endpoints gated by role.
- HTTPS everywhere; rate limiting on API routes; input validation (Zod server-side,
  Frappe validation server-side); XSS/CSRF hardening; secure uploads.
- No secrets committed; `.env` + Dokploy secret stores.
- Audit log for sensitive ops; MariaDB backups.

---

## 12. Data Ownership Matrix

| Data | Owner | Notes |
|------|-------|-------|
| Products, prices, images | ERPNext | Next.js caches read-only copies |
| Customers, contacts, addresses | ERPNext | linked to Keycloak `sub` |
| Orders | ERPNext (`Sales Order`) | created via checkout API |
| Invoices, payments | ERPNext (`Sales Invoice`, `Payment Entry`) | only from verified payments |
| Stock | ERPNext (`Bin`, `SLE`, reservations) | never duplicated |
| Identity | Keycloak | ERPNext stores only `sub` mapping |
| Payment tx / receipts / audit | `custom_ecommerce` DocTypes | integration-specific |
| Settings | `Ecommerce Settings` singleton | admin-managed, audited |
