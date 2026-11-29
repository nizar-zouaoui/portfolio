# dockerfiles

## Title & Description

Docker build definitions used by the local environment. The only artifact is the proxy-balancer image, which packages the repository Nginx configuration.

## Tech Stack

- Docker
- Nginx base image

## Internal Dependencies

- `nginx/` (copied into `/etc/nginx/.` during image build), except `nginx/cert/`, which the root `.dockerignore` excludes

Linked docs:

- Nginx configuration: [../nginx/README.md](../nginx/README.md)
- Dev compose environment: [../dev-env/README.md](../dev-env/README.md)
- Root setup guide: [../README.md](../README.md)

## Environment Variables

No environment variables are consumed directly by the Dockerfile.

## Available Scripts

No local scripts defined in this directory.

## Infrastructure & Deployment

- `dockerfile.proxy-balancer`:
  - `FROM nginx:1.30.8@sha256:...` (the stable line, pinned to an exact version and digest)
  - `COPY ../nginx /etc/nginx/.`
  - installs `procps` package
- The image contains **no certificate or key**. The build context is the repo root; the root `.dockerignore` sends only `nginx/` and never `nginx/cert` or key files. The generated development certificate (`pnpm certs`) is mounted at `/etc/nginx/cert` read-only when the container runs (see [../dev-env/README.md](../dev-env/README.md)).
- `scripts/dev-cert.mjs` reads the image reference from the first `FROM` line of this file, to run openssl in this same image when openssl is not installed on the host.
- Used by `dev-env/docker-compose.yml` service `web` and by `dev-env/docker-compose.test.yml` service `gateway`.

## Documentation Links

- Apps index: [../apps/README.md](../apps/README.md)
- Packages index: [../packages/README.md](../packages/README.md)
