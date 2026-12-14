# Dentini (portfolio monorepo)

## Overview

Dental clinic management application. Clinic staff sign in, manage patients, maintain a catalog of acts (treatments) and record per-patient appointments with the acts performed and their payment status. Dentists apply with their practice and, once approved, keep a public profile; anyone can search the listed dentists of active practices by city, name or speciality on the public doctor pages, without an account.

The product is named "Dentini". The display name is defined once in `packages/browser/ui/src/brand.ts`.

This repository is a pnpm workspace + Turborepo monorepo. The package scope is `@nizar-repo/*`.

- Public site ([apps/client/README.md](apps/client/README.md)): Next.js app with the public pages, the login flow and the `/api/session` cookie bridge.
- Staff workspace ([apps/dashboard/README.md](apps/dashboard/README.md)): Vite React app served at `/dashboard`, used by authenticated staff for patients, acts and appointments.
- Auth API ([apps/APIs/auth/README.md](apps/APIs/auth/README.md)): accounts, users, roles and JWT issuance.
- Patients API ([apps/APIs/patients/README.md](apps/APIs/patients/README.md)): patient records.
- Medical-histories API ([apps/APIs/medical-histories/README.md](apps/APIs/medical-histories/README.md)): acts catalog, medical histories and appointments.
- Practices API ([apps/APIs/practices/README.md](apps/APIs/practices/README.md)): practices (the practice a doctor account belongs to, its name, address and status).
- Notifications API ([apps/APIs/notifications/README.md](apps/APIs/notifications/README.md)): sends emails for the other APIs (service tokens only, no gateway route), over SMTP; outside production to a local mail catcher.
- Shared packages under `packages/`: UI components, typed SDK clients, API type contracts, middleware and config presets.
- Infrastructure: an Nginx TLS gateway, a Mongo database and a mail catcher (Mailpit), all started through Docker Compose.

## Documentation Map

### Apps

- Apps index: [apps/README.md](apps/README.md)
- APIs workspace: [apps/APIs/README.md](apps/APIs/README.md)
- Client app: [apps/client/README.md](apps/client/README.md)
- Dashboard app: [apps/dashboard/README.md](apps/dashboard/README.md)
- Auth API: [apps/APIs/auth/README.md](apps/APIs/auth/README.md)
- Patients API: [apps/APIs/patients/README.md](apps/APIs/patients/README.md)
- Medical-histories API: [apps/APIs/medical-histories/README.md](apps/APIs/medical-histories/README.md)
- Practices API: [apps/APIs/practices/README.md](apps/APIs/practices/README.md)

### Packages

- Packages index: [packages/README.md](packages/README.md)
- Browser index: [packages/browser/README.md](packages/browser/README.md)
- Browser UI: [packages/browser/ui/README.md](packages/browser/ui/README.md)
- Browser Authenticator: [packages/browser/Authenticator/README.md](packages/browser/Authenticator/README.md)
- Browser Toast: [packages/browser/Toast/README.md](packages/browser/Toast/README.md)
- Node index: [packages/node/README.md](packages/node/README.md)
- Custom router: [packages/node/custom-router/README.md](packages/node/custom-router/README.md)
- Route protection: [packages/node/route-protection/README.md](packages/node/route-protection/README.md)
- Shared types: [packages/node/shared-types/README.md](packages/node/shared-types/README.md)
- Auth types: [packages/node/api-types/auth-types/README.md](packages/node/api-types/auth-types/README.md)
- Patients types: [packages/node/api-types/patients-types/README.md](packages/node/api-types/patients-types/README.md)
- Medical-histories types: [packages/node/api-types/medical-histories-types/README.md](packages/node/api-types/medical-histories-types/README.md)
- Practices types: [packages/node/api-types/practices-types/README.md](packages/node/api-types/practices-types/README.md)
- SDK index: [packages/SDK/README.md](packages/SDK/README.md)
- Server SDK: [packages/SDK/server-sdk/README.md](packages/SDK/server-sdk/README.md)
- Auth SDK: [packages/SDK/auth-sdk/README.md](packages/SDK/auth-sdk/README.md)
- Patients SDK: [packages/SDK/patients-sdk/README.md](packages/SDK/patients-sdk/README.md)
- Medical-histories SDK: [packages/SDK/medical-histories-sdk/README.md](packages/SDK/medical-histories-sdk/README.md)
- Practices SDK: [packages/SDK/practices-sdk/README.md](packages/SDK/practices-sdk/README.md)
- Notifications SDK: [packages/SDK/notifications-sdk/README.md](packages/SDK/notifications-sdk/README.md)
- Config index: [packages/configs/README.md](packages/configs/README.md)
- Tailwind config: [packages/configs/config/README.md](packages/configs/config/README.md)
- ESLint config: [packages/configs/eslint-config/README.md](packages/configs/eslint-config/README.md)
- TypeScript config: [packages/configs/typescript-config/README.md](packages/configs/typescript-config/README.md)
- Vitest config: [packages/configs/vitest-config/README.md](packages/configs/vitest-config/README.md)
- Test utils: [packages/node/test-utils/README.md](packages/node/test-utils/README.md)

### Infrastructure

- Dev environment: [dev-env/README.md](dev-env/README.md)
- Dockerfiles: [dockerfiles/README.md](dockerfiles/README.md)
- Nginx: [nginx/README.md](nginx/README.md)

## Architecture

### Runtime Communication Model

1. Everything is reached through `https://localhost:3000` (Nginx TLS endpoint).
2. Nginx routes:

| Path                      | Target                  | Port |
| ------------------------- | ----------------------- | ---- |
| `/`                       | Next.js client          | 3001 |
| `/_next/webpack-hmr`      | Next.js client (HMR)    | 3001 |
| `/dashboard`              | Vite dashboard          | 3002 |
| `/api/v1/auth`            | auth API                | 4001 |
| `/api/v1/patients`        | patients API            | 4005 |
| `/api/v1/medical-histories` | medical-histories API | 4006 |
| `/api/v1/practices`       | practices API           | 4007 |

The notifications API (port 4008) has no gateway route: only the other APIs call it, directly.

3. Frontend SDK stack:
   - apps create an `ApiSDK` from `@nizar-repo/server-sdk`
   - domain SDKs (`auth-sdk`, `patients-sdk`, `medical-histories-sdk`, `practices-sdk`) wrap the route calls
4. Auth and session model:
   - the Next.js app exposes `/api/session` to create, read, update and delete session cookies
   - the shared cookies (the httpOnly `__Host-AUTH_SESSION` and `__Host-AUTH_REFRESH` with the access and refresh tokens, the readable `__Host-CSRF_TOKEN` and `__Host-AUTH_STATUS`) are used by both frontends under the same domain; no token is readable by page JavaScript: the Next server signs in and renews, and the APIs read the access token from its cookie, with a CSRF check (Origin and the session's `X-CSRF-Token`) on every cookie-authenticated change; access tokens live 15 minutes and are renewed from the refresh token (see `apps/client/README.md`, `packages/node/route-protection/README.md` and `apps/APIs/auth/README.md`)
5. Backend authorization:
   - protected API routes call `protectRoute(...)` from `@nizar-repo/route-protection`
   - the JWT secret, issuer, audience and expiry are read from env
   - login and sign-up are rate limited per email and client address (429 with `Retry-After`), and the Nginx gateway adds a coarse per-address limit on the sign-in, sign-up, password and email routes (rebuild the development gateway image `dev-env-web-1` after pulling a change to `nginx/`; see [nginx/README.md](nginx/README.md#rate-limit-on-the-sign-in-sign-up-password-and-email-routes)), account emails are case-insensitive, and the APIs answer CORS only for `CORS_ORIGINS`; see [apps/APIs/auth/README.md](apps/APIs/auth/README.md#rate-limits)

### Data Layer

Each API connects to its own MongoDB database through Mongoose (database names come from each service's `.env.example`):

- `portfolio-auth`
- `portfolio-patients`
- `portfolio-medical-histories`
- `portfolio-practices`
- `portfolio-notifications`

## Turborepo Pipeline

`turbo.json` defines:

- `globalDependencies`: `**/.env.*local`
- `globalEnv`: `DATABASE_USER`, `DATABASE_PASSWORD`, `JWT_SECRET_KEY`
- `tasks.build`:
  - depends on `^build`
  - outputs `.next/**` and excludes `.next/cache/**`
- `tasks.lint`:
  - depends on `^lint`
  - every workspace except the two CSS/JSON-only config packages runs `eslint .` with a preset from `@nizar-repo/eslint-config` (ESLint 10, flat config)
- `tasks.typecheck`:
  - depends on `^typecheck`
  - runs `tsc --noEmit` in every TypeScript workspace
- `tasks.test`, `tasks.test:int`, `tasks.test:coverage`: `cache: false`, no dependencies (packages are consumed as source, nothing has to be built first); `tasks.test:unit` is cacheable
- `tasks.start`:
  - inputs `$TURBO_DEFAULT$`, `.env`
  - env passthrough includes auth, database and base-url values, `CORS_ORIGINS`, `TRUSTED_PROXIES` and the `RATE_LIMIT_*` values (Turbo's strict env mode passes only listed variables from the root `.env`)
  - `cache: false`, `persistent: true` (long-running dev processes)

Root scripts:

- `pnpm build` -> `turbo build`
- `pnpm start` -> `node scripts/dev-cert.mjs && node --env-file-if-exists=.env node_modules/turbo/bin/turbo run start` (makes sure the development certificate exists, then Node loads the root `.env` and Turbo starts every persistent `start` task)
- `pnpm lint` -> `turbo lint`
- `pnpm typecheck` -> `turbo typecheck`
- `pnpm test` -> `turbo test` (unit and integration tests, see [Testing](#testing)); `pnpm test:unit`, `pnpm test:int`, `pnpm test:coverage`
- `pnpm certs` -> `node scripts/dev-cert.mjs` (generates this machine's development TLS certificate in `nginx/cert/` unless a valid one exists; `--force` regenerates it; see [step 3](#3-generate-the-development-tls-certificate)). `pnpm start`, `make compose-dev` and `pnpm test:e2e` run it first by themselves
- `pnpm test:db:up` / `pnpm test:db:down` -> start / delete the disposable test database and test mail catcher
- `pnpm test:e2e` -> end-to-end tests (`playwright test` in `e2e/`, not run through Turbo; see [End-to-end tests](#end-to-end-tests))
- `pnpm format` -> `prettier --write "**/*.{ts,tsx,md}"`
- `pnpm run init:env` -> `node ./scripts/init_env.js` (creates missing `.env` files from the `.env.example` files)

## Repository Structure

```text
apps/
 APIs/
  auth/                 # auth + users + roles API service
  patients/             # patient CRUD/bulk API service
  medical-histories/    # acts/medical-histories/appointments API service
  practices/            # practices API service (own practice, admin list and status)
  notifications/        # notifications API service (email outbox, worker, SMTP)
 client/                 # Next.js web app + /api/session endpoints
 dashboard/              # Vite React dashboard app at /dashboard

packages/
 browser/
  Authenticator/        # reusable login/sign-up form components
  Toast/                # reusable toast context + components
  ui/                   # shared design-system UI primitives
 node/
  custom-router/        # express router wrapper with try/catch middleware
  route-protection/     # JWT + RBAC middleware utilities
  shared-types/         # shared type utilities (pagination/validation)
  api-types/
   auth-types/         # auth route/model/enums contracts
   patients-types/     # patient route/model contracts
   medical-histories-types/ # medical domain contracts
   practices-types/    # practice route/model contracts
 SDK/
  server-sdk/           # base axios transport and token refresh logic
  auth-sdk/             # auth API typed client
  patients-sdk/         # patients API typed client
  medical-histories-sdk/# medical-histories API typed client
  practices-sdk/        # practices API typed client
  notifications-sdk/    # notifications API client for the other APIs (queueEmail)
 configs/
  config/               # shared Tailwind CSS 4 setup: the theme bound to the design tokens
  eslint-config/        # shared ESLint 10 flat-config presets
  typescript-config/    # shared tsconfig presets

e2e/                      # Playwright end-to-end tests on the full stack
.github/workflows/ci.yml  # CI: checks, unit/integration and end-to-end tests
dev-env/                  # docker-compose for nginx + mongo; docker-compose.test.yml: test database and gateway
dockerfiles/              # proxy container Dockerfile
nginx/                    # reverse proxy, TLS, and h5bp includes (nginx/cert/ is generated per machine and ignored by git)
scripts/                  # init_env.js: creates missing .env files; dev-cert.mjs: generates the development TLS certificate
```

## Global Setup & Installation

### Prerequisites

- Node.js `>=24.15.0` (root `package.json` `engines`); `.nvmrc` selects Node 26, the version the repo is developed on
- pnpm `12.23.0`. The root `packageManager` field pins this version together with its sha512 hash; when the installed pnpm is a different version, it downloads and runs the pinned one (pnpm's default `pmOnFail: download` behaviour). Install pnpm with `npm install -g pnpm@12.23.0` or the standalone installer from [pnpm.io/installation](https://pnpm.io/installation). Corepack 0.32 (bundled with Node 23) cannot launch pnpm 12, so `corepack enable` does not work for this repo with that Corepack version.
- Docker + Docker Compose (for the Nginx gateway and MongoDB)
- `openssl` on the PATH, or Docker (which runs openssl inside the gateway's Nginx image): needed once, to generate the development TLS certificate

### 1) Clone and install

```bash
git clone <repo-url>
cd portfolio
pnpm install --frozen-lockfile
```

`--frozen-lockfile` installs exactly what `pnpm-lock.yaml` records and fails instead of changing it. Read [Dependency safety](#dependency-safety) before adding or updating a dependency.

### 2) Configure environment

```bash
pnpm run init:env
```

This copies `.env.example` to `.env` for the repo root, `dev-env/`, `apps/*` and `apps/APIs/*`. It never overwrites an existing `.env`. Then review the root `.env` and set at least:

- `JWT_SECRET_KEY`
- `DATABASE_USER`
- `DATABASE_PASSWORD`
- `USER_EMAIL`, `USER_PASSWORD`, `USER_USERNAME` (the auth API seeds a root account from these)
- `BASE_URL`, `NEXT_PUBLIC_BASE_URL`

`apps/client/.env` needs `JWT_SECRET_KEY` too, with the same value (the client verifies session tokens in server code). Optional: `CORS_ORIGINS` (browser origins the APIs answer with CORS headers; default the origin of `BASE_URL`), `TRUSTED_PROXIES` (default `loopback,172.16.0.0/12`) and the auth API's `RATE_LIMIT_*` values; see [apps/APIs/README.md](apps/APIs/README.md#environment-variables).

Upgrading an existing checkout: rename `NEXT_PUBLIC_JWT_SECRET_KEY` to `JWT_SECRET_KEY` in `apps/client/.env`. The old name is no longer read; while only it is set, the client logs an error and treats every visitor as signed out.

Keep `DATABASE_USER` and `DATABASE_PASSWORD` in `dev-env/.env` consistent with the root `.env`; Docker Compose uses them to create the Mongo root user.

### 3) Generate the development TLS certificate

```bash
pnpm certs
```

No certificate or key is stored in the repository. This command writes a self-signed certificate for `localhost`, `127.0.0.1` and `::1` (EC P-256, valid for 365 days) and its private key to `nginx/cert/localhost3000.crt` and `.key`; the folder is ignored by git. It does nothing while a certificate that is valid for at least 30 more days exists, and regenerates it when it is missing, expired or about to expire. `pnpm certs --force` regenerates it on demand. It uses the `openssl` on your PATH, or runs openssl inside the Nginx image of the gateway when there is none (`DEV_CERT_USE_DOCKER=1` forces that).

You rarely need to run it yourself: `pnpm start`, `make compose-dev` and `pnpm test:e2e` call it first, and so does the CI workflow. The certificate is self-signed, so a browser warns about `https://localhost:3000` until you trust it; trusting it is optional and your own choice (see [nginx/README.md](nginx/README.md#trusting-the-certificate-optional)). Details, and what to do about the keys that used to be committed: [nginx/README.md](nginx/README.md#development-tls-certificate).

### 4) Start the infrastructure

```bash
make compose-dev
```

This executes:

```bash
node scripts/dev-cert.mjs
cd dev-env && docker compose up --build --force-recreate -d --remove-orphans
```

The gateway container mounts `nginx/cert` read-only; the image itself contains no key.

Exposed ports:

- `https://localhost:3000` -> Nginx TLS entrypoint (`443` in container)
- `http://localhost:3007` -> Nginx HTTP listener (`80` in container), redirects to `https://<host>:3000`
- `127.0.0.1:27017` -> MongoDB (this machine only; data in the `dev-env_mongo-data` volume, kept when the container is recreated)

### 5) Start the apps and APIs

```bash
pnpm start
```

This runs every workspace `start` script through Turbo. You can also run a single app or service from its own folder with `pnpm start`, or from the root with `pnpm --filter <package-name> start` (for example `pnpm --filter @nizar-repo/auth start`).

The Nginx container proxies to `host.docker.internal`, so the Node processes run on the host and must be listening on `3001`, `3002`, `4001`, `4005`, `4006` and `4007` for full end-to-end behavior. The notifications API listens on `4008` and sends its mail to the development mail catcher (`http://127.0.0.1:8025`).

### 6) Demo data (optional)

```bash
pnpm seed:demo
```

While `pnpm start` runs, this fills the development database with something to try every feature on: a busy practice (Dr. Amira Ben Salah in Tunis, with patients, acts, appointments of every status, online bookings and a closed day), a second practice that just started (Sfax), a waiting and a rejected dentist application, and patient accounts with bookings, one of them with an unconfirmed address. The accounts and their one shared password are written to `demo-accounts.local.md` (git-ignored, never committed).

It goes through the APIs only (`scripts/seed-demo.mjs`): nothing is written to the database directly, addresses are confirmed with the link from the development mail catcher, and the administrator is the root account of the root `.env`. Running it again adds only what is missing. The dates are relative to the day it runs. A first run uses seven of the ten sign-ups the auth API allows per hour from one computer.

## Dependency safety

pnpm is configured to make it hard for a malicious npm package to reach this repo. The settings live in `pnpm-workspace.yaml`, except the registry guard, which lives in `.npmrc`.

- **7-day release delay.** pnpm never installs a version published less than 7 days ago (`minimumReleaseAge: 10080`). If no version in the requested range is old enough, the install fails instead of quietly picking another one (`minimumReleaseAgeStrict: true`). A package whose publish time is unknown is refused (`minimumReleaseAgeIgnoreMissingTime: false`).
- **No dependency install scripts.** The `preinstall`, `install` and `postinstall` scripts of dependencies do not run. Every dependency that has one must be listed under `allowBuilds`, with `true` to let it run or `false` to keep it blocked; an unlisted one makes the install fail (`strictDepBuilds: true`). Today there are two: `esbuild` and the macOS-only `fsevents`. Both are blocked because the repo works without their scripts.
- **No git or tarball sub-dependencies.** A dependency of a dependency must come from the npm registry (`blockExoticSubdeps: true`).
- **No trust downgrades.** pnpm refuses a version that was published with weaker provenance than earlier releases of the same package, a common sign of a hijacked account (`trustPolicy: no-downgrade`). Reviewed exceptions would be listed by exact version under `trustPolicyExclude`; there are none today.
- **The lockfile is checked again on every install** against all of the rules above (`trustLockfile: false`).
- **Internal packages never come from a registry.** Every `@nizar-repo/*` dependency uses `workspace:*`. No `@nizar-repo` package is published on npmjs.com, so anyone could publish one. `.npmrc` therefore points the scope at an address that never resolves, and an accidental registry lookup fails instead of downloading someone else's package.
- **pnpm itself is pinned** by version and sha512 hash in the root `packageManager` field.

### Adding a dependency

1. Pick an exact version that is at least 7 days old and add it to the workspace that imports it:

   ```bash
   pnpm --filter @nizar-repo/dashboard add -E some-package@1.2.3
   pnpm --filter @nizar-repo/dashboard add -D -E some-tool@1.2.3
   ```

   Internal packages are added with the workspace protocol written out:

   ```bash
   pnpm --filter @nizar-repo/dashboard add "@nizar-repo/ui@workspace:*"
   ```

   Declare every package a workspace imports in that workspace's own `package.json`. pnpm does not let code use packages that another workspace or the root happens to install.

2. If the install stops with `ERR_PNPM_IGNORED_BUILDS`, read the package's install script before deciding. Set it to `false` under `allowBuilds` unless the package cannot work without the script, and write down why in a comment either way.
3. If the install stops because a version is newer than the 7-day window, use an older version or wait. Do not approve the pick interactively and do not lower `minimumReleaseAge`. When a release really cannot wait (for example a security fix), review it and add that exact version to `minimumReleaseAgeExclude` in `pnpm-workspace.yaml`, for example `- some-package@1.2.4`, with a comment. Remove the entry once the version is older than 7 days.
4. If the install stops with a trust downgrade, check who published that version and why provenance is missing before adding the exact version to `trustPolicyExclude`.
5. Review the changes to `package.json` and `pnpm-lock.yaml` before committing. A new entry under `allowBuilds`, `minimumReleaseAgeExclude` or `trustPolicyExclude` needs a second reviewer.

## Testing

Vitest 5 is the only test runner. Every workspace with code has `"test": "vitest run"` and a tiny `vitest.config.mts` that uses a preset from `@nizar-repo/vitest-config` ([README](packages/configs/vitest-config/README.md)): `node` (APIs, node packages, SDKs) or `browser` (jsdom, React Testing Library, jest-dom matchers, automatic cleanup; browser packages and both apps).

Tests live next to the code:

| File name         | Kind        | Needs the test database |
| ----------------- | ----------- | ----------------------- |
| `*.test.ts(x)`    | unit        | no                      |
| `*.int.test.ts`   | integration | yes                     |

Only the integration tests of the APIs need the database. Everything else, including the `supertest` HTTP tests of `custom-router` and `route-protection`, runs without it.

### Run everything from scratch

```bash
pnpm install --frozen-lockfile
pnpm test:db:up   # starts a disposable MongoDB on 127.0.0.1:27018 and a mail catcher on 127.0.0.1:1026/8026, and waits until both are ready
pnpm test         # unit and integration tests of every workspace
```

Other commands: `pnpm test:unit` (no database needed), `pnpm test:int`, `pnpm test:coverage` (text report in the terminal, `coverage/lcov.info` and `coverage/lcov-report/` in each workspace; git and ESLint ignore `coverage`), `pnpm test:db:down` when you are done. Inside a workspace, `pnpm test` runs just that workspace and `pnpm exec vitest` starts watch mode.

### The test database

`dev-env/docker-compose.test.yml` defines one MongoDB 8 container (the same pinned image as the development database) (`dental-clinic-test-database`, compose project `dental-clinic-test`) on port **27018**, with its data on `tmpfs`: nothing is written to disk, and `pnpm test:db:down` deletes it. It is disposable and fully separate from the development database (container `dev-env-database-1`, port 27017), which the tests never touch. Its root user and password are test-only values committed in the compose file. Never run `make compose-dev` or any compose command on `dev-env/docker-compose.yml` for tests: that file is the development environment.

Each integration test file gets its own uniquely named database on that server (`connectTestDatabase`), so files run in parallel, and drops it afterwards (`dropTestDatabase`). When the server is down the test fails within two seconds with `test database not reachable on 127.0.0.1:27018; run pnpm test:db:up`. See [packages/node/test-utils/README.md](packages/node/test-utils/README.md).

The same compose project runs the test mail catcher (Mailpit, `dental-clinic-test-mail`): SMTP on `127.0.0.1:1026`, its HTTP API on `127.0.0.1:8026`, nothing kept. The notifications API's integration tests send real mail to it and read it back through that API, each test with its own recipients, deleting only its own messages. The development catcher (1025, 8025) is never used by tests.

### End-to-end tests

```bash
pnpm test:e2e
```

Playwright drives a real browser (the installed Microsoft Edge on Windows, Playwright's Chromium in CI) through the Nginx gateway against the whole stack. The command needs only Docker: it starts the test database, the test mail catcher and a test gateway when they are missing, starts the seven apps on their usual ports with a test-only configuration and their own databases (`e2e_<runId>_*` on port 27018), proves that the apps use them before any test runs, and afterwards stops everything it started and drops those databases. It generates the development TLS certificate first when none is valid (`pnpm certs`, a no-op otherwise). It refuses to run while your own `pnpm start` holds the ports, and it never touches the development containers or the database on 27017. Details, options and the list of tests: [e2e/README.md](e2e/README.md).

### Continuous integration

`.github/workflows/ci.yml` runs on pull requests and on pushes to `master`: one job type-checks, lints, builds, runs `pnpm test` on the test database and runs `pnpm audit --audit-level high`; a second job generates the development TLS certificate (`pnpm certs`), starts the test database and gateway, installs Playwright's Chromium and runs `pnpm test:e2e`, uploading the report, traces and logs when it fails.

## Known limitations

- The development TLS certificate is self-signed and generated per machine (`pnpm certs`), so browsers warn about it until you choose to trust it. It is for local development only. The keys that earlier versions of this repository committed in `nginx/cert` (expired in 2024) remain in git history; never trust them (see [nginx/README.md](nginx/README.md#the-old-committed-keys)).
- Tests run in Chromium only (Edge locally, Playwright's Chromium in CI). Coverage is broad: about 1,700 unit and integration tests (Vitest, with a disposable MongoDB) cover the APIs, the shared packages and both frontends, and a Playwright end-to-end suite drives the whole stack through the gateway (see [Testing](#testing)).
- The APIs run from TypeScript source with tsx (watch mode) and have no production build.

## Component Documentation Index

Detailed READMEs are available in each component root, including env vars, scripts, internal deps and infrastructure notes.

- Apps: [apps/client/README.md](apps/client/README.md), [apps/dashboard/README.md](apps/dashboard/README.md), [apps/APIs/README.md](apps/APIs/README.md)
- Packages: [packages/browser/README.md](packages/browser/README.md), [packages/node/README.md](packages/node/README.md), [packages/SDK/README.md](packages/SDK/README.md), [packages/configs/README.md](packages/configs/README.md)
- Infra/config: [dev-env/README.md](dev-env/README.md), [dockerfiles/README.md](dockerfiles/README.md), [nginx/README.md](nginx/README.md)
