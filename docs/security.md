# Security

## Threat model & controls

| Risk | Control |
|------|---------|
| ERPNext credentials leaked to browser | API key/secret live only in the Next.js server environment; `ERPNEXT_*` are never sent to the client |
| Unauthorized ERPNext resource access | Customers call only whitelisted `custom_ecommerce` methods, never raw `frappe.client`/`get_list` |
| Customer data exfiltration | Every customer-scoped method resolves the `Customer` from the verified identity and asserts ownership on the server |
| Arbitrary customer-id spoofing | Browser never supplies a customer id; the server maps Keycloak `sub` → `Customer Identity` → `Customer` |
| Token forgery | ID token signature + `iss`/`aud`/`exp` verified server-side with the JWKS; session JWT signed HS256 with `SESSION_SECRET` |
| CSRF | Auth via HTTP-only SameSite=Lax cookies; state-changing API routes validate the session; OIDC state param prevents login CSRF |
| XSS | React escaping + Tailwind/Next defaults; no `dangerouslySetInnerHTML` on user data |
| Payment spoofing | Payment success is only recorded after an independent Pesapal status check (never from the redirect or a browser claim) |
| Duplicate payments | Idempotent IPN handling + unique constraint on Pesapal confirmation code |
| Over-charging / price tampering | Prices and totals are recomputed from ERPNext server-side; browser totals ignored |
| Overselling | Stock reserved via ERPNext reservation at checkout; released on cancel/expiry |
| Secrets in git | `.env*` gitignored; `.env.example` is the only tracked env file |
| Open redirects | `next`/`redirect_uri` params validated to app origins |

## Least-privilege ERPNext integration account

Create a dedicated ERPNext user (not `Administrator`) with a custom role
`Ecommerce API` granting only the DocType permissions the app needs. The app's
`constants.INTEGRATION_ROLE` and the `admin_*` methods assert this role.

## Keycloak

- Authorization Code Flow with PKCE (`S256`).
- Confidential client (`debenox-web`) with a secret, used server-side only.
- Roles `customer` and `administrator`; the `administrator` role is assigned
  manually in Keycloak — it is never self-service.
- `sub` (subject) is the stable key mapped to ERPNext `Customer Identity`.

## Cookies

- `debenox_session` — HTTP-only, `Secure` in production, `SameSite=Lax`, 8h TTL.
- OIDC state/PKCE cookies — HTTP-only, short TTL (10 min), cleared after use.

## Payments & receipts

- Only `Successful` (Pesapal `COMPLETED`) payments produce a `Payment Entry` and
  a `Payment Receipt` PDF.
- Amount, currency and reference are validated against the Sales Order.
- Every payment-setting change and every IPN is written to
  `Ecommerce Audit Log`.

## Backups

- MariaDB dump daily (see `docs/deployment.md`).
- Receipt PDFs and site files stored on a persistent volume, backed up with the
  database.
