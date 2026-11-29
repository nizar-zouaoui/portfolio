# Dental Clinic (portfolio monorepo)

## Overview

Dental clinic management application. Clinic staff sign in, manage patients, maintain a catalog of acts (treatments) and record per-patient appointments with the acts performed and their payment status.

The product is named "Dental Clinic". The display name is defined once in `packages/browser/ui/src/brand.ts`.

This repository is a pnpm workspace + Turborepo monorepo. The package scope is `@nizar-repo/*`.

- Public site ([apps/client/README.md](apps/client/README.md)): Next.js app with the public pages, the login flow and the `/api/session` cookie bridge.
- Staff workspace ([apps/dashboard/README.md](apps/dashboard/README.md)): Vite React app served at `/dashboard`, used by authenticated staff for patients, acts and appointments.
- Auth API ([apps/APIs/auth/README.md](apps/APIs/auth/README.md)): accounts, users, roles and JWT issuance.
- Patients API ([apps/APIs/patients/README.md](apps/APIs/patients/README.md)): patient records.
- Medical-histories API ([apps/APIs/medical-histories/README.md](apps/APIs/medical-histories/README.md)): acts catalog, medical histories and appointments.
- Shared packages under `packages/`: UI components, typed SDK clients, API type contracts, middleware and config presets.
- Infrastructure: an Nginx TLS gateway and a Mongo database, both started through Docker Compose.

## Documentation Map

### Apps

- Apps index: [apps/README.md](apps/README.md)
- APIs workspace: [apps/APIs/README.md](apps/APIs/README.md)
- Client app: [apps/client/README.md](apps/client/README.md)
- Dashboard app: [apps/dashboard/README.md](apps/dashboard/README.md)
- Auth API: [apps/APIs/auth/README.md](apps/APIs/auth/README.md)
- Patients API: [apps/APIs/patients/README.md](apps/APIs/patients/README.md)
- Medical-histories API: [apps/APIs/medical-histories/README.md](apps/APIs/medical-histories/README.md)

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
- SDK index: [packages/SDK/README.md](packages/SDK/README.md)
- Server SDK: [packages/SDK/server-sdk/README.md](packages/SDK/server-sdk/README.md)
- Auth SDK: [packages/SDK/auth-sdk/README.md](packages/SDK/auth-sdk/README.md)
- Patients SDK: [packages/SDK/patients-sdk/README.md](packages/SDK/patients-sdk/README.md)
- Medical-histories SDK: [packages/SDK/medical-histories-sdk/README.md](packages/SDK/medical-histories-sdk/README.md)
- Config index: [packages/configs/README.md](packages/configs/README.md)
- Tailwind config: [packages/configs/config/README.md](packages/configs/config/README.md)
- ESLint config: [packages/configs/eslint-config/README.md](packages/configs/eslint-config/README.md)
- TypeScript config: [packages/configs/typescript-config/README.md](packages/configs/typescript-config/README.md)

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

3. Frontend SDK stack:
   - apps create an `ApiSDK` from `@nizar-repo/server-sdk`
   - domain SDKs (`auth-sdk`, `patients-sdk`, `medical-histories-sdk`) wrap the route calls
4. Auth and session model:
   - the Next.js app exposes `/api/session` to create, read, update and delete session cookies
   - the shared cookies (`AUTH_SESSION`, `API_TOKEN`, `AUTH_STATUS`) are used by both frontends under the same domain
5. Backend authorization:
   - protected API routes call `protectRoute(...)` from `@nizar-repo/route-protection`
   - the JWT secret, issuer, audience and expiry are read from env

### Data Layer

Each API connects to its own MongoDB database through Mongoose (database names come from each service's `.env.example`):

- `portfolio-auth`
- `portfolio-patients`
- `portfolio-medical-histories`

## Turborepo Pipeline

`turbo.json` defines:

- `globalDependencies`: `**/.env.*local`
- `globalEnv`: `DATABASE_USER`, `DATABASE_PASSWORD`, `JWT_SECRET_KEY`
- `tasks.build`:
  - depends on `^build`
  - outputs `.next/**` and excludes `.next/cache/**`
- `tasks.lint`:
  - depends on `^lint`
- `tasks.start`:
  - inputs `$TURBO_DEFAULT$`, `.env`
  - env passthrough includes auth, database and base-url values
  - `cache: false`, `persistent: true` (long-running dev processes)

Root scripts:

- `pnpm build` -> `turbo build`
- `pnpm start` -> `dotenv -- turbo run start --parallel`
- `pnpm lint` -> `turbo lint`
- `pnpm format` -> `prettier --write "**/*.{ts,tsx,md}"`
- `pnpm run init:env` -> `node ./scripts/init_env.js` (creates missing `.env` files from the `.env.example` files)

## Repository Structure

```text
apps/
 APIs/
  auth/                 # auth + users + roles API service
  patients/             # patient CRUD/bulk API service
  medical-histories/    # acts/medical-histories/appointments API service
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
 SDK/
  server-sdk/           # base axios transport and token refresh logic
  auth-sdk/             # auth API typed client
  patients-sdk/         # patients API typed client
  medical-histories-sdk/# medical-histories API typed client
 configs/
  config/               # shared Tailwind/design token assets
  eslint-config/        # shared ESLint presets
  typescript-config/    # shared tsconfig presets

dev-env/                  # docker-compose for nginx + mongo
dockerfiles/              # proxy container Dockerfile
nginx/                    # reverse proxy, TLS, and h5bp includes
scripts/                  # init_env.js: creates missing .env files
```

## Global Setup & Installation

### Prerequisites

- Node.js `>=18` (enforced in root `package.json`)
- pnpm `12.23.0`. The root `packageManager` field pins this version together with its sha512 hash; when the installed pnpm is a different version, it downloads and runs the pinned one (pnpm's default `pmOnFail: download` behaviour). Install pnpm with `npm install -g pnpm@12.23.0` or the standalone installer from [pnpm.io/installation](https://pnpm.io/installation). Corepack 0.32 (bundled with Node 23) cannot launch pnpm 12, so `corepack enable` does not work for this repo with that Corepack version.
- Docker + Docker Compose (for the Nginx gateway and MongoDB)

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

Keep `DATABASE_USER` and `DATABASE_PASSWORD` in `dev-env/.env` consistent with the root `.env`; Docker Compose uses them to create the Mongo root user.

### 3) Start the infrastructure

```bash
make compose-dev
```

This executes:

```bash
cd dev-env && docker compose up --build --force-recreate -d --remove-orphans
```

Exposed ports:

- `https://localhost:3000` -> Nginx TLS entrypoint (`443` in container)
- `http://localhost:3007` -> Nginx HTTP listener (`80` in container), redirects to `https://<host>:3000`
- `localhost:27017` -> MongoDB

### 4) Start the apps and APIs

```bash
pnpm start
```

This runs every workspace `start` script through Turbo. You can also run a single app or service from its own folder with `pnpm start`, or from the root with `pnpm --filter <package-name> start` (for example `pnpm --filter @nizar-repo/auth start`).

The Nginx container proxies to `host.docker.internal`, so the Node processes run on the host and must be listening on `3001`, `3002`, `4001`, `4005` and `4006` for full end-to-end behavior.

## Dependency safety

pnpm is configured to make it hard for a malicious npm package to reach this repo. The settings live in `pnpm-workspace.yaml`, except the registry guard, which lives in `.npmrc`.

- **7-day release delay.** pnpm never installs a version published less than 7 days ago (`minimumReleaseAge: 10080`). If no version in the requested range is old enough, the install fails instead of quietly picking another one (`minimumReleaseAgeStrict: true`). A package whose publish time is unknown is refused (`minimumReleaseAgeIgnoreMissingTime: false`).
- **No dependency install scripts.** The `preinstall`, `install` and `postinstall` scripts of dependencies do not run. Every dependency that has one must be listed under `allowBuilds`, with `true` to let it run or `false` to keep it blocked; an unlisted one makes the install fail (`strictDepBuilds: true`). Today there are two: `esbuild` and the macOS-only `fsevents`. Both are blocked because the repo works without their scripts.
- **No git or tarball sub-dependencies.** A dependency of a dependency must come from the npm registry (`blockExoticSubdeps: true`).
- **No trust downgrades.** pnpm refuses a version that was published with weaker provenance than earlier releases of the same package, a common sign of a hijacked account (`trustPolicy: no-downgrade`). Reviewed exceptions are listed by exact version under `trustPolicyExclude`.
- **The lockfile is checked again on every install** against all of the rules above (`trustLockfile: false`).
- **Internal packages never come from a registry.** Every `@nizar-repo/*` dependency uses `workspace:*`. No `@nizar-repo` package is published on npmjs.com, so anyone could publish one. `.npmrc` therefore points the scope at an address that never resolves, and an accidental registry lookup fails instead of downloading someone else's package.
- **pnpm itself is pinned** by version and sha512 hash in the root `packageManager` field.
- The `overrides` block at the end of `pnpm-workspace.yaml` is temporary. It pins a few transitive dependencies to the versions Yarn 1 resolved, so that the switch from Yarn changed no versions. Remove it when the dependencies are upgraded.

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

## Known limitations

- There are no automated tests yet.
- The dev TLS certificate and its private keys in `nginx/cert` are committed for local development only and must never be used outside it.
- The APIs run from TypeScript source with ts-node and have no production build.
- Turbo 2.0.6 cannot read the two-document `pnpm-lock.yaml` that pnpm 12 writes and prints `Issues occurred when constructing package graph ... more than one document is not supported`. Builds, lint and start still run; lockfile-aware Turbo features (for example `turbo prune`) are unavailable until Turbo is upgraded.

## Component Documentation Index

Detailed READMEs are available in each component root, including env vars, scripts, internal deps and infrastructure notes.

- Apps: [apps/client/README.md](apps/client/README.md), [apps/dashboard/README.md](apps/dashboard/README.md), [apps/APIs/README.md](apps/APIs/README.md)
- Packages: [packages/browser/README.md](packages/browser/README.md), [packages/node/README.md](packages/node/README.md), [packages/SDK/README.md](packages/SDK/README.md), [packages/configs/README.md](packages/configs/README.md)
- Infra/config: [dev-env/README.md](dev-env/README.md), [dockerfiles/README.md](dockerfiles/README.md), [nginx/README.md](nginx/README.md)
