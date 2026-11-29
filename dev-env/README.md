# dev-env

## Title & Description

Local infrastructure for the Dental Clinic application: Docker Compose runs the Nginx reverse proxy and MongoDB. The proxy fronts the locally running app processes with a single HTTPS entrypoint.

## Tech Stack

- Docker Compose
- Nginx container image (customized via repository Dockerfile)
- MongoDB 7.0.5

## Internal Dependencies

- `dockerfiles/dockerfile.proxy-balancer`
- `nginx/` configuration and cert files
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
  - `web`: builds from `../dockerfiles/dockerfile.proxy-balancer`, exposes `3007:80` and `3000:443`.
  - `database`: MongoDB with root credentials, exposes `27017:27017`.
- Root make target: `make compose-dev` executes `cd dev-env && docker compose up --build --force-recreate -d --remove-orphans`.
- `docker-compose.test.yml` (compose project `dental-clinic-test`, separate from the above):
  - `database`: the disposable test MongoDB on `127.0.0.1:27018` (`pnpm test:db:up` / `pnpm test:db:down`).
  - `gateway` (profile `gateway`): the same Nginx image and config as `web`, container `dental-clinic-test-gateway`, image `dental-clinic-test-gateway:local`, on `127.0.0.1:${E2E_GATEWAY_PORT:-3000}`. Started by the end-to-end tests when needed (see [../e2e/README.md](../e2e/README.md)) and by CI.

## Documentation Links

- Apps index: [../apps/README.md](../apps/README.md)
- Packages index: [../packages/README.md](../packages/README.md)
