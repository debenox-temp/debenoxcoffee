# Frappe Docker image

The `Dockerfile` here builds the ERPNext backend image used by
`docker-compose.yml`. It extends the official `frappe/frappe` image, installs
ERPNext, and layers in the `custom_ecommerce` app from this monorepo.

## Build

From the repository root:

```bash
docker build -f infrastructure/docker/Dockerfile -t debenox/erpnext .
```

## Choosing versions

Override `FRAPPE_BRANCH` to pin Frappe/ERPNext:

```bash
docker build --build-arg FRAPPE_BRANCH=version-15-hotfix \
  -f infrastructure/docker/Dockerfile -t debenox/erpnext .
```

## apps.json

`apps.json` documents the app inventory in the same format used by
[frappe_docker](https://github.com/frappe/frappe_docker). If you host
`custom_ecommerce` in its own repository (recommended for CI), update the
`url`/`branch` there; otherwise the Dockerfile copies it directly from
`frappe-apps/custom_ecommerce`.

## Notes

- The image is built as a single "backend" image; the same image is reused for
  the `worker-*` and `scheduler` services with different `command`s.
- ERPNext's frontend (desk) is served by the `frappe/erpnext-nginx` image, which
  proxies `/api/method/...` and the desk UI to this backend.
