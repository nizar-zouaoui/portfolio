# @nizar-repo/medical-histories

## Title & Description

Dental clinic API for the acts (treatments) catalog, per-patient medical histories and appointments.

## Features & Capabilities

### Core Purpose

This service records treatment activity over time. It links clinical procedures, appointment timelines, and payment progression into a coherent history that can be reviewed and updated as care evolves.

### Key Features

- Acts/procedures catalog management: supports creation and maintenance of billable or trackable acts with pricing and optional descriptions.
- Medical history container management: creates and retrieves per-patient medical history aggregates that organize appointment references.
- Appointment lifecycle operations: supports creating, updating, retrieving, and deleting appointment events with associated acts, notes, and dates.
- Financial state tracking: appointment records capture payment status (`PAID`, `PENDING`, `FREE`) to support operational follow-up.
- Relational consistency logic: appointment create/delete operations push/pull identifiers from medical history records to keep links synchronized.
- Query-ready retrieval patterns: aggregation pipelines support paginated medical-history appointment retrieval for UI tables and workflow navigation.

### User Flows / Primary Endpoints

- Primary business entities:
  - `Act` (`name`, `price`, optional `description`)
  - `MedicalHistory` (`appointmentIds` linkage list)
  - `Appointment` (`acts`, `date`, `notes`, `confirmedPrice`, `paymentStatus`)
- Primary endpoints:
  - Acts: `GET/POST/PATCH/DELETE /acts/*`
  - Medical histories: `GET /medical-histories/:id`, `POST /medical-histories/`, `DELETE /medical-histories/:id`
  - Appointments: `GET /appointments/:id`, `POST /appointments/:medicalHistoryId`, `PATCH /appointments/:id`, `DELETE /appointments/:id`

## Tech Stack

- Node.js + Express + TypeScript
- MongoDB + Mongoose
- `@nizar-repo/custom-router`
- `@nizar-repo/route-protection`
- `express-validator`, `cors`, `http-errors`

## Internal Dependencies

- `@nizar-repo/custom-router` -> [../../../packages/node/custom-router/README.md](../../../packages/node/custom-router/README.md)
- `@nizar-repo/medical-histories-types` -> [../../../packages/node/api-types/medical-histories-types/README.md](../../../packages/node/api-types/medical-histories-types/README.md)
- `@nizar-repo/route-protection` -> [../../../packages/node/route-protection/README.md](../../../packages/node/route-protection/README.md)
- `@nizar-repo/shared-types` -> [../../../packages/node/shared-types/README.md](../../../packages/node/shared-types/README.md)

## Environment Variables

| Variable            | Required                   | Purpose                                                       | Format / Example                                                         |
| ------------------- | -------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `DATABASE_URI`      | yes                        | MongoDB connection URI                                        | `mongodb://127.0.0.1:27017/portfolio-medical-histories?authSource=admin` |
| `DATABASE_USER`     | yes                        | MongoDB user used in connect options                          | `root`                                                                   |
| `DATABASE_PASSWORD` | yes                        | MongoDB password used in connect options                      | `password`                                                               |
| `PORT`              | optional                   | service listen port (defaults `4000`, project example `4006`) | `4006`                                                                   |
| `JWT_SECRET_KEY`    | yes (via route-protection) | validates bearer token on protected routes                    | secure string                                                            |
| `JWT_EXPIRES_IN`    | optional                   | JWT expiry configuration                                      | `24h`                                                                    |
| `JWT_ISSUER`        | optional                   | issuer claim                                                  | `medical-app`                                                            |
| `CORS_ORIGINS`      | optional                   | browser origins allowed by CORS (comma-separated); default: the origin of `BASE_URL`, else `https://localhost:3000` | `https://localhost:3000` |
| `TRUSTED_PROXIES`   | optional                   | addresses trusted to set `X-Forwarded-For` (the gateway); default `loopback,172.16.0.0/12` | `loopback,172.16.0.0/12` |
| `JWT_AUDIENCE`      | optional                   | audience claim                                                | `medical-app-users`                                                      |

## Available Scripts

| Script  | Command                                                | What it does                          |
| ------- | ------------------------------------------------------ | ------------------------------------- |
| `start` | `tsx watch --env-file-if-exists=.env src/index.ts` | starts API from TypeScript source with hot reload; Node loads the local `.env` |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |
| `test` | `vitest run` | unit and integration tests (integration needs `pnpm test:db:up`) |

## Routes (Base URL `/api/v1/medical-histories`)

| Route | Requires | GOD | DOCTOR | USER |
| --- | --- | --- | --- | --- |
| `GET /acts` | `READ_ALL` on `ACTS` | yes | yes | 403 |
| `GET /acts/:id` | `READ` on `ACTS` | yes | yes | 403 |
| `POST /acts` | `WRITE` on `ACTS` | yes | yes | 403 |
| `PATCH /acts/:id` | `WRITE` on `ACTS` | yes | yes | 403 |
| `DELETE /acts/:id` | `DELETE` on `ACTS` | yes | yes | 403 |
| `GET /medical-histories/:id` | `READ` on `MEDICAL_HISTORIES` | yes | yes | 403 |
| `POST /medical-histories` | `WRITE` on `MEDICAL_HISTORIES` (also the patients service token) | yes | yes | 403 |
| `DELETE /medical-histories/:id` | `DELETE` on `MEDICAL_HISTORIES` | yes | yes | 403 |
| `GET /appointments/:id` | `READ` on `APPOINTMENTS` | yes | yes | 403 |
| `POST /appointments/:medicalHistoryId` | `WRITE` on `APPOINTMENTS` | yes | yes | 403 |
| `PATCH /appointments/:id` | `WRITE` on `APPOINTMENTS` | yes | yes | 403 |
| `DELETE /appointments/:id` | `DELETE` on `APPOINTMENTS` | yes | yes | 403 |

- Acts: `name` (unique), `price` (number >= 0, a numeric string is accepted), `description`. Appointments: `date`, `paymentStatus` (`PENDING`, `PAID`, `FREE`), `confirmedPrice` (number >= 0), `acts` (non-empty array of `{ id, teeth? }`, each `id` one id string of an existing act), `notes` (optional). Nothing else is written.
- `POST /appointments/:medicalHistoryId` answers 404 when the medical history does not exist; an unknown act is a 422 naming `acts[n].id`.
- `GET /acts` and `GET /medical-histories/:id` take `page` (1 to 10000), `limit` (1 to 100), `sort-field` (acts: `name`, `price`, `description`, `createdAt`, `updatedAt`; appointments: `date`, `confirmedPrice`, `paymentStatus`, `createdAt`, `updatedAt`), `sort-direction`, and for acts `keyword` (literal, case-insensitive, in name or description). The answer always has `items`, `totalCount`, `totalPages`, `currentPage`, `hasNextPage`, `hasPreviousPage` (zeros when empty). `GET /medical-histories/:id` answers 404 for an unknown medical history.
- Errors: JSON `{ message, timestamp, fields? }`; 401, 403, 404, 422 (with `fields`), 400 (malformed JSON, duplicate act name), 500 (server fault, no details).

## Infrastructure & Deployment

- Default runtime with `.env.example` is `PORT=4006`.
- Nginx proxy: `/api/v1/medical-histories` -> `http://host.docker.internal:4006`.

Related infrastructure docs:

- Nginx proxy and TLS: [../../../nginx/README.md](../../../nginx/README.md)
- Docker image definitions: [../../../dockerfiles/README.md](../../../dockerfiles/README.md)
- Local compose environment: [../../../dev-env/README.md](../../../dev-env/README.md)

## Documentation Links

- APIs workspace index: [../README.md](../README.md)
- Root monorepo guide: [../../../README.md](../../../README.md)
- SDK consumers: [../../../packages/SDK/medical-histories-sdk/README.md](../../../packages/SDK/medical-histories-sdk/README.md), [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md)
