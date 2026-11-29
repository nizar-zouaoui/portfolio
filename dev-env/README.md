# dev-env

## Title & Description

Local infrastructure for the Dentini application: Docker Compose runs the Nginx reverse proxy and MongoDB. The proxy fronts the locally running app processes with a single HTTPS entrypoint.

## Tech Stack

- Docker Compose
- Nginx 1.30.8 container image (customized via repository Dockerfile)
- MongoDB 8.0.38

Both images are pinned to an exact version and digest. MongoDB stays on the 8.0 line because that is the newest server line Mongoose 9 lists as supported.

## Internal Dependencies

- `dockerfiles/dockerfile.proxy-balancer`
- `nginx/` configuration, and `nginx/cert/` (the generated development TLS certificate, mounted into the gateway; not in the image or in git)
- `dev-env/.env` variables for DB credentials (created from `dev-env/.env.example` by `pnpm run init:env`)

Linked docs:

- Dockerfiles: [../dockerfiles/README.md](../dockerfiles/README.md)
- Nginx: [../nginx/README.md](../nginx/README.md)
- Root setup guide: [../README.md](../README.md)

## Environment Variables

| Variable            | Required | Purpose                                | Format / Example |
| ------------------- | -------- | -------------------------------------- | ---------------- |
| `DATABASE_USER`     | yes      | mapped to `MONGO_INITDB_ROOT_USERNAME` | `root`           |
| `DATABASE_PASSWORD` | yes      | mapped to `MONGO_INITDB_ROOT_PASSWORD` | `password`       |

## Available Scripts

No local `package.json` scripts exist in this directory.

## Infrastructure & Deployment

- `docker-compose.yml` services:
  - `web`: builds from `../dockerfiles/dockerfile.proxy-balancer` (image `dentini-dev-gateway:local`), exposes `3007:80` and `3000:443`, and mounts `../nginx/cert` at `/etc/nginx/cert` read-only. The certificate is generated per machine by `pnpm certs`; `make compose-dev` runs it first. Compose resolves the relative path against this folder.
  - `database`: MongoDB with root credentials on `127.0.0.1:27017` (this machine only). Its data lives in the named volumes `dev-env_mongo-data` and `dev-env_mongo-config`, so it survives when the container is recreated.
- Root make target: `make compose-dev` first runs `node scripts/dev-cert.mjs` (the certificate must exist before the gateway starts), then executes `cd dev-env && docker compose up --build --force-recreate -d --remove-orphans`. It recreates both containers; the database keeps its data because of the volumes.
- **After pulling the change that moved the certificate out of the image**, recreate the existing gateway container once, from this folder: `docker compose build web`, then `docker compose up -d --no-deps web` (run `pnpm certs` first if you have not started the stack since pulling). See [../nginx/README.md](../nginx/README.md#development-tls-certificate).
- To rebuild only the gateway after an Nginx config change: `docker compose build web`, then `docker compose up -d --no-deps web`.
- To delete the development data on purpose: `docker compose down -v`.
- To upgrade an image: change the tag and the digest together (`docker buildx imagetools inspect <image>:<tag>` prints the digest). A MongoDB upgrade to a new major line needs a dump and restore, or the documented upgrade path, because the volume holds data files of the old version.
- `docker-compose.test.yml` (compose project `dental-clinic-test`, separate from the above):
  - `database`: the disposable test MongoDB on `127.0.0.1:27018` (`pnpm test:db:up` / `pnpm test:db:down`).
  - `gateway` (profile `gateway`): the same Nginx image and config as `web`, with the same read-only certificate mount (`../nginx/cert`, resolved against this folder whatever the working directory; run `pnpm certs` first, as the end-to-end set-up and CI do), container `dental-clinic-test-gateway`, image `dental-clinic-test-gateway:local`, on `127.0.0.1:${E2E_GATEWAY_PORT:-3000}`. Started by the end-to-end tests when needed (see [../e2e/README.md](../e2e/README.md)) and by CI.

## Documentation Links

- Apps index: [../apps/README.md](../apps/README.md)
- Packages index: [../packages/README.md](../packages/README.md)
