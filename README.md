# Debenox Coffee — Storefront

A single-vendor e-commerce storefront for **Debenox Coffee**, built with
**Next.js** (App Router, TypeScript, Tailwind CSS, shadcn/ui) and backed by
**PostgreSQL**.

## Products

| Product | Price | Unit |
| --- | --- | --- |
| Green Coffee Beans | UGX 15,000 | kg |
| Plantain | UGX 5,000 | bunch |

## Architecture

- **Next.js** — customer storefront, customer dashboard and admin dashboard.
- **PostgreSQL** — the single source of truth for products, customers, orders,
  order items, transactions, receipts and settings.

All business data lives in PostgreSQL. There is no separate business backend;
the Next.js server reads and writes the database directly through a dedicated
server-side data layer (`apps/web/src/lib/storefront.ts`), which is never
imported from client components.

```
Browser ──► Next.js (server components / route handlers) ──► PostgreSQL
```

## Project layout

```
apps/web/          Next.js storefront + dashboards
  src/lib/db.ts           PostgreSQL client (pg)
  src/lib/storefront.ts   server-side data access layer
  src/lib/types.ts        shared domain types
db/init.sql        PostgreSQL schema + seed (auto-applied on first boot)
docs/              architecture, deployment, security, data-layer docs
docker-compose.yml / docker-compose.prod.yml
```

## Local development

1. Start PostgreSQL:
   ```bash
   docker compose up -d postgres
   ```
   The schema and Debenox Coffee seed data are applied automatically from
   `db/init.sql` on first boot.

2. Install dependencies and run the storefront:
   ```bash
   cd apps/web
   npm install
   cp .env.example .env.local      # adjust DATABASE_URL if needed
   npm run dev
   ```

3. Open http://localhost:3000.

## Docker

```bash
docker compose up -d --build
```

This builds the Next.js storefront and starts it together with PostgreSQL.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (server-side only) |
| `APP_URL` | Public origin of the storefront |
| `SESSION_SECRET` | Session signing secret (HS256) |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Database credentials (compose) |

See `.env.example` and `apps/web/.env.example`.

## Documentation

- [Architecture](docs/architecture.md)
- [Deployment](docs/deployment.md)
- [Security](docs/security.md)
- [Data layer](docs/api-documentation.md)

## Currency

All prices and totals are in Ugandan Shillings (UGX).
