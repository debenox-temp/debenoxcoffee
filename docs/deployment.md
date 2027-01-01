# Deployment Guide

## Domains (production)

| Service    | Domain              | Public |
|------------|---------------------|--------|
| Storefront | `shop.yourdomain.com` | Yes  |
| ERPNext    | `erp.yourdomain.com`  | Yes (admin) |
| Keycloak   | `auth.yourdomain.com` | Yes  |
| MariaDB/Redis | internal only | No  |

All services run behind HTTPS via a reverse proxy (Dokploy/Traefik or Nginx).
Never use `localhost` as a production hostname.

## Architecture

```
Browser ──► shop.yourdomain.com (Next.js) ──► erp.yourdomain.com (ERPNext + custom_ecommerce)
                 │                                       ▲
                 └──── OIDC (PKCE) ──► auth.yourdomain.com (Keycloak)
                                                         │
                       Pesapal IPN ──► erp.yourdomain.com/api/method/custom_ecommerce.api.ipn
```

## Prerequisites

- Docker + Docker Compose
- A GitHub repo for this code
- Dokploy instance (or any Docker host)
- DNS records for the three domains
- Pesapal merchant credentials (sandbox first)
- Gmail/Google Workspace with an App Password or OAuth

## 1. ERPNext via official frappe_docker

This project follows the official [frappe_docker](https://github.com/frappe/frappe_docker)
architecture — it does **not** build an unsupported standalone ERPNext image.

1. Build a Frappe image with ERPNext and this app:
   ```bash
   cd infrastructure/docker
   docker build \
     --build-arg=FRAPPE_BRANCH=version-15-hotfix \
     --build-arg=APPS_JSON_BASE64=$(base64 -w0 apps.json) \
     -t debenox/erpnext .
   ```
2. Create a site, enable ERPNext and install `custom_ecommerce`:
   ```bash
   docker compose exec backend bench new-site erp.yourdomain.com --mariadb-root-password "$MYSQL_ROOT_PASSWORD" --admin-password "$ADMIN_PASSWORD"
   docker compose exec backend bench --site erp.yourdomain.com install-app erpnext
   docker compose exec backend bench --site erp.yourdomain.com install-app custom_ecommerce
   docker compose exec backend bench --site erp.yourdomain.com set-config host_name "erp.yourdomain.com"
   ```
3. Seed the Debenox Coffee catalogue:
   ```bash
   docker compose exec backend bench --site erp.yourdomain.com execute custom_ecommerce.seed.seed_debenox_data
   ```
4. Create the least-privilege integration user and grant it the
   `Ecommerce API` role (see `docs/security.md`), then generate an API key/secret.

## 2. Keycloak

1. Start Keycloak and create the `debenox` realm (or import
   `infrastructure/keycloak/realm-export.json`).
2. Create the confidential client `debenox-web` with a valid redirect URI:
   `https://shop.yourdomain.com/api/auth/callback`.
3. Create roles `customer` and `administrator`.
4. Enable self-registration with email verification.
5. Set `KEYCLOAK_*` in the storefront environment.

## 3. Pesapal

1. Register at [developer.pesapal.com](https://developer.pesapal.com).
2. Sandbox first: set `PESAPAL_ENV=Sandbox`.
3. Create an IPN URL pointing at
   `https://erp.yourdomain.com/api/method/custom_ecommerce.api.ipn`.
4. Provide `PESAPAL_CONSUMER_KEY`, `PESAPAL_CONSUMER_SECRET`, `PESAPAL_IPN_ID`
   in the ERPNext backend environment (read by the custom app).
5. Test the full sandbox flow before switching to `PESAPAL_ENV=Live`.

## 4. Gmail

1. Use an App Password (Google Workspace) or OAuth.
2. Set the `SMTP_*` variables (see `.env.example`).
3. If `sales@domainname.com` is a Google Group, authorize a mailbox to send-as
   the group and use that mailbox's credentials.

## 5. Storefront (Next.js)

```bash
cd apps/web
npm install
npm run build
npm run start           # or: node .next/standalone/server.js
```

For a quick demo without any backend:
```bash
DEMO_MODE=true npm run build && DEMO_MODE=true npm run start
```

## 6. Dokploy (GitHub → deploy)

1. In Dokploy, create an **Application** for each service (ERPNext stack,
   Keycloak, storefront) or a single **Compose** project using
   `docker-compose.prod.yml`.
2. Connect the GitHub repository and point Dokploy at the repo + branch.
3. Set the build context and Dockerfile (`apps/web/Dockerfile` for the
   storefront; `infrastructure/docker/Dockerfile` for the Frappe image).
4. Add all secrets from `.env` into Dokploy's secret store (never in git).
5. Configure the domains and enable HTTPS/TLS.
6. Deploy and run the one-time setup commands (site creation, app install,
   seed, Keycloak import) via the Dokploy terminal.

## 7. Database migrations

```bash
# After updating the custom app:
docker compose exec backend bench --site erp.yourdomain.com migrate
# In the storefront, nothing to migrate (stateless).
```

## 8. Backup & recovery

**Backup (nightly):**
```bash
docker compose exec backend bench --site erp.yourdomain.com backup --with-files
```
Backups land under `sites/erp.yourdomain.com/private/backups`. Copy them off
the host and/or mount the volume to object storage. Also dump Keycloak's
database (`keycloak_db`) nightly.

**Recovery:**
```bash
docker compose exec backend bench --site erp.yourdomain.com restore \
  /path/to/backup.sql.gz
```
Restore the Keycloak DB from its dump, then verify the customer identity
mapping (Keycloak `sub` → `Customer Identity`) is intact.

## External setup requiring real credentials

- Pesapal merchant account + IPN registration (sandbox, then live approval).
- Google Workspace/Gmail App Password.
- DNS + TLS certificates for the three domains.
- Dokploy (or equivalent Docker host) access.
- A real `sales@domainname.com` mailbox.
