# APIs Workspace

## Description

This folder contains the backend Express services for the monorepo. Each service runs independently with its own MongoDB database and is mounted behind Nginx under `/api/v1/*` paths.

## Features & Capabilities

### Core Purpose

This workspace holds the backend of the Dentini application. It handles identity and permissions, stores patients, acts and appointments, and exposes the API actions that the frontends call.

### Key Features

- Capability-oriented service design: each API owns a clear business domain (`auth`, `patients`, `medical-histories`) to reduce coupling and simplify maintenance.
- Role- and privilege-aware access control: protected routes require JWT-backed authorization and resource-specific permissions.
- Data ownership by domain: each service persists to its own MongoDB database, enabling independent scaling and safer schema evolution.
- Typed integration model: internal SDK and type packages align request/response contracts between frontend and backend.

### User Flows / Primary Endpoints

- Identity flow endpoints (`/api/v1/auth`):
  - sign-in / sign-up (`/auth/classic/login`, `/auth/classic/sign-up`)
  - server-side sessions: rotating refresh tokens (`POST /auth/refresh`), logout (`POST /auth/logout`) and sign out everywhere (`POST /auth/logout-all`)
  - user and role administration (`/users/*`, `/roles/*`)
- Patient flow endpoints (`/api/v1/patients`):
  - patient listing, retrieval, creation, updates, deletion, and bulk ingest.
- Clinical workflow endpoints (`/api/v1/medical-histories`):
  - acts catalog (`/acts/*`), medical history retrieval/creation/deletion, appointment lifecycle (`/appointments/*`).

## Components

- [auth/README.md](auth/README.md): authentication, user, and role management (`/api/v1/auth`).
- [patients/README.md](patients/README.md): patient CRUD and bulk import-style operations (`/api/v1/patients`).
- [medical-histories/README.md](medical-histories/README.md): acts, medical histories, and appointments (`/api/v1/medical-histories`).
- [practices/README.md](practices/README.md): practices: a member's own practice, the admin list and suspension (`/api/v1/practices`).
- Calls between services (each with a 60-second service token carrying one privilege, refused to every other token): patients to medical-histories (a new patient's history); practices to auth (approval) and to medical-histories (suspension); medical-histories to auth (is an address confirmed, when linking), to practices (the names a booking email shows) and to notifications (booking emails); auth to notifications (link emails and notices); notifications to auth (the recipient's contact).
- [notifications/README.md](notifications/README.md): sends emails for the other services (`/api/v1/notifications`, port 4008, service tokens only, no gateway route); SMTP through nodemailer, the local mail catcher outside production.

## Infrastructure & Routing

- Nginx proxies:
  - `/api/v1/auth` -> `http://host.docker.internal:4001`
  - `/api/v1/patients` -> `http://host.docker.internal:4005`
  - `/api/v1/medical-histories` -> `http://host.docker.internal:4006`
  - `/api/v1/practices` -> `http://host.docker.internal:4007`
  - none for the notifications API (port 4008): only the other APIs call it, directly.
- All APIs use `@nizar-repo/custom-router` and `@nizar-repo/route-protection` JWT-based authorization.

Related package docs:

- `@nizar-repo/custom-router` -> [../../packages/node/custom-router/README.md](../../packages/node/custom-router/README.md)
- `@nizar-repo/route-protection` -> [../../packages/node/route-protection/README.md](../../packages/node/route-protection/README.md)
- API domain types -> [../../packages/node/README.md](../../packages/node/README.md)

## Documentation Links

- Apps index: [../README.md](../README.md)
- Root monorepo guide: [../../README.md](../../README.md)
- Nginx routing docs: [../../nginx/README.md](../../nginx/README.md)
- Dev environment docs: [../../dev-env/README.md](../../dev-env/README.md)

## Environment Variables

Common API variables are inherited from repository root `.env` and service `.env.example` files:

| Variable            | Used By                 | Purpose                                                  | Format / Example                                            |
| ------------------- | ----------------------- | -------------------------------------------------------- | ----------------------------------------------------------- |
| `DATABASE_USER`     | all APIs                | MongoDB auth username passed to Mongoose connect options | `root`                                                      |
| `DATABASE_PASSWORD` | all APIs                | MongoDB auth password passed to Mongoose connect options | `password`                                                  |
| `DATABASE_URI`      | each API                | MongoDB connection string for that service DB            | `mongodb://127.0.0.1:27017/portfolio-auth?authSource=admin` |
| `PORT`              | each API                | HTTP listen port                                         | `4001` (auth), `4005` (patients), `4006` (medical-histories), `4007` (practices), `4008` (notifications)                              |
| `JWT_SECRET_KEY`    | auth + route-protection | signing/verifying JWTs (required, >= 32 chars)           | long secret string                                          |
| `ACCESS_TOKEN_LIFETIME_SECONDS` | route-protection (auth API) | access token lifetime in seconds, 10 to 3600 | `900` (15 minutes) |
| `JWT_ISSUER`        | route-protection        | token issuer claim                                       | `medical-app`                                               |
| `JWT_AUDIENCE`      | route-protection        | token audience claim                                     | `medical-app-users`                                         |
| `USER_EMAIL`        | auth seed               | seeded root auth email                                   | `email@example.com`                                         |
| `USER_PASSWORD`     | auth seed               | seeded root auth password                                | `password`                                                  |
| `USER_USERNAME`     | auth seed               | seeded root user username                                | `root`                                                      |
| `CORS_ORIGINS`      | all APIs                | browser origins allowed by CORS (comma-separated); default: the origin of `BASE_URL`, else `https://localhost:3000`; other origins get no CORS headers | `https://localhost:3000` |
| `TRUSTED_PROXIES`   | all APIs                | connection addresses trusted to set `X-Forwarded-For` (the gateway); only its last entry is used; default `loopback,172.16.0.0/12` | `loopback,172.16.0.0/12` |
| `RATE_LIMIT_*`      | auth                    | login and sign-up rate limits, see the [auth README](auth/README.md#rate-limits) | `5`, `30`, `15`, `10`, `60` |

## Scripts

Each service currently exposes:

| Script  | Command                                                                  | Behavior                                           |
| ------- | ------------------------------------------------------------------------ | -------------------------------------------------- |
| `start` | `tsx watch --env-file-if-exists=.env src/index.ts` | starts service from TypeScript source with auto-reload; Node loads the local `.env` |
