# Security

## Data isolation

- PostgreSQL is the only data store. Its container is **not** published to the
  host and is reachable only on the internal Compose network.
- The `DATABASE_URL` credential is server-side only; it is never exposed to
  browser JavaScript.

## Authorization

- Customer ownership checks are enforced in the data layer: every customer
  query filters by the authenticated subject (`customers.id`).
- Admin-only pages verify the `administrator` role server-side before
  rendering data.
- Order totals and prices are computed server-side; client-supplied totals are
  never trusted.

## Sessions

- Sessions are signed with `SESSION_SECRET` (HS256) using `jose`.
- Cookies are `httpOnly`, `sameSite=lax`, and `secure` in production.

## Secrets

- Never commit `.env` or real credentials.
- `.env.example` and `apps/web/.env.example` contain placeholders only.

## Database

- Use a strong, unique `POSTGRES_PASSWORD`.
- Restrict network access to the database container.
- Back up regularly (see [deployment.md](deployment.md)).

## Out of scope (external services)

The following require real credentials or third-party approval and are **not**
wired up in this codebase:

- Payment gateway integration (e.g. Pesapal) and its settlement configuration.
- Transactional email delivery (Gmail/Google Workspace SMTP).
- A production identity provider.

Do not consider these production-ready until configured and tested against the
real service or its official sandbox.
