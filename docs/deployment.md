# Deployment

The storefront and its PostgreSQL database run in Docker, orchestrated with
Docker Compose. The database is private to the internal network.

## Services

| Service | Image | Notes |
| --- | --- | --- |
| `postgres` | `postgres:16-alpine` | private; schema + seed from `db/init.sql` |
| `storefront` | built from `apps/web/Dockerfile` | Next.js, published on `:3000` |

## Build & run

```bash
cp .env.example .env    # set POSTGRES_PASSWORD and SESSION_SECRET
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

The PostgreSQL volume (`postgres-data`) persists data across restarts. The
schema is applied automatically only when the volume is first created; to
re-apply manually:

```bash
docker compose exec -T postgres psql -U debenox -d debenox -f - < db/init.sql
```

## Domain structure (behind your reverse proxy)

| Hostname | Target |
| --- | --- |
| `shop.yourdomain.com` | storefront:3000 |

`postgres` is not published to the host and must stay private.

## HTTPS

Terminate TLS at your reverse proxy (Dokploy/Caddy/Traefik/nginx) and forward
to the storefront on port 3000. The storefront sets `secure` cookies in
production (`NODE_ENV=production`), so HTTPS is required.

## Dokploy (GitHub → deploy)

1. In Dokploy, create a **Compose** application pointing at this repository.
2. Set the environment variables from `.env.example`
   (`POSTGRES_PASSWORD`, `SESSION_SECRET`, `APP_URL`).
3. Deploy. Dokploy builds the `storefront` image and starts PostgreSQL.
4. Add a domain (`shop.yourdomain.com`) and enable HTTPS.

## Backups

Back up the database with `pg_dump`:

```bash
docker compose exec -T postgres pg_dump -U debenox -d debenox > backup.sql
```

Restore:

```bash
docker compose exec -T postgres psql -U debenox -d debenox < backup.sql
```

Schedule `pg_dump` regularly and store the output off-server.
