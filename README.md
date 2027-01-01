# Debenox Coffee — ERPNext-powered e-commerce platform

A production-oriented, single-vendor e-commerce platform for **Debenox Coffee**:

| Product              | Price      | Unit    |
|----------------------|------------|---------|
| Green Coffee Beans   | UGX 15,000 | per kg  |
| Plantain             | UGX 5,000  | per bunch |

- **ERPNext + Frappe** is the single source of truth for products, prices,
  stock, customers, orders, accounting, payments and receipts.
- **Next.js (App Router + TypeScript + Tailwind + shadcn/ui)** is the
  customer-facing storefront, customer dashboard and administrator dashboard.
- **Keycloak** provides OpenID Connect authentication (Authorization Code Flow
  with PKCE) and role-based access control.
- **Pesapal API 3.0** processes Mobile Money and bank payments (UGX), with
  IPN-based verification, idempotency and receipt generation.
- **Gmail/Google Workspace** sends transactional and receipt emails.

> **No NestJS, Prisma or PostgreSQL is used.** ERPNext/MariaDB replaces the
> backend; Keycloak's database is the only PostgreSQL component.

---

## Repository structure

```
ecommerce-platform/
├── apps/
│   └── web/                      # Next.js storefront + dashboards (Dockerfile)
├── frappe-apps/
│   └── custom_ecommerce/         # Custom Frappe app (API, Pesapal, receipts, …)
├── infrastructure/
│   ├── docker/                   # Frappe image (Dockerfile, apps.json)
│   ├── keycloak/                 # Realm export
│   └── deployment/               # Deployment notes
├── docs/
│   ├── architecture.md
│   ├── api-documentation.md
│   ├── deployment.md
│   └── security.md
├── docker-compose.yml
├── docker-compose.prod.yml
├── .env.example
└── README.md
```

---

## Quick start (demo mode — no backend required)

Runs the storefront with seeded Debenox Coffee data and a simulated login, so
you can preview the full site without ERPNext, Keycloak or Pesapal.

```bash
cd apps/web
npm install
DEMO_MODE=true npm run build
DEMO_MODE=true npm run start        # http://localhost:3000
```

Click **Continue with demo account** on the sign-in page to explore the
customer dashboard. Products, prices (UGX 15,000 / 5,000) and checkout totals
are all computed from the seeded catalogue.

## Full stack (local)

1. Copy `.env.example` to `.env` and fill in values.
2. Build and start:
   ```bash
   docker compose up -d --build
   ```
3. One-time setup (see `docs/deployment.md`):
   - `bench new-site`, `install-app erpnext`, `install-app custom_ecommerce`
   - seed Debenox data: `bench --site <site> execute custom_ecommerce.seed.seed_debenox_data`
   - import the Keycloak realm or create the `debenox-web` client + roles
4. Configure the storefront env (`ERPNEXT_URL`, `ERPNEXT_API_KEY/SECRET`,
   `KEYCLOAK_*`) and set `DEMO_MODE=false`.

---

## Architecture (summary)

See `docs/architecture.md` for the full design.

```
Browser ─► shop.yourdomain.com (Next.js)
             ├─ OIDC (PKCE) ─► auth.yourdomain.com (Keycloak)
             └─ server-side ─► erp.yourdomain.com (ERPNext + custom_ecommerce)
                                   ├─ MariaDB (products/stock/orders/accounting)
                                   ├─ Redis (cache + queue)
                                   └─ Pesapal IPN / status API
```

- **Reused ERPNext features:** Item, Item Group, Item Price, Price Lists,
  Website Item, Customer, Contact, Address, Sales Order, Sales Invoice,
  Payment Entry, Payment Request, Warehouse, Bin, Stock Ledger Entry, stock
  reservation, Delivery Note, Email Account, Notification.
- **Custom Frappe app (`custom_ecommerce`)** adds only what ERPNext lacks:
  purpose-built storefront API, Keycloak → Customer identity mapping, Pesapal
  integration, payment transactions, receipts, fulfilment extensions, payment
  destination settings and audit logging.
- **No duplicate databases.** Next.js holds no product/inventory/customer/
  accounting state; it always calls ERPNext server-side.

## Key directories

- `apps/web/src/lib/erpnext/client.ts` — server-side ERPNext REST client.
- `apps/web/src/lib/storefront.ts` — storefront/admin use-cases (demo + live).
- `apps/web/src/lib/auth/` — OIDC client + session handling.
- `frappe-apps/custom_ecommerce/custom_ecommerce/api/` — whitelisted API methods.
- `frappe-apps/custom_ecommerce/custom_ecommerce/pesapal.py` — Pesapal client.
- `frappe-apps/custom_ecommerce/custom_ecommerce/receipts.py` — PDF receipts.
- `frappe-apps/custom_ecommerce/custom_ecommerce/seed.py` — Debenox seed data.

## Documentation

| File | Contents |
|------|----------|
| `docs/architecture.md` | Reused vs custom functionality, integration, data flow |
| `docs/api-documentation.md` | Every endpoint, auth, request/response formats |
| `docs/deployment.md` | ERPNext install, Keycloak, Pesapal, Gmail, Dokploy, backup |
| `docs/security.md` | Threat model, least privilege, payment/payment security |

## Testing

```bash
# Custom Frappe app unit tests (Pesapal signing, idempotency, status mapping)
cd frappe-apps/custom_ecommerce
python -m pytest tests/

# Storefront
cd apps/web
npm run build          # type-checks + production build
```

## Environment variables

See `.env.example` (root) and `apps/web/.env.example`. Secrets are never
committed; `.env*` is gitignored.

## Remaining external setup

These require real credentials / approval and are **not** testable in this
repository:

- Pesapal merchant account (sandbox, then live) and IPN registration.
- Gmail/Google Workspace App Password or OAuth for `sales@domainname.com`.
- DNS + TLS certificates for the three domains.
- Dokploy (or equivalent Docker host).
- Keycloak administrator bootstrap and role assignment.

The platform is not claimed to be production-ready against Pesapal until it has
been exercised against the official Pesapal sandbox end-to-end.
