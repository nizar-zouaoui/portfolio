# @nizar-repo/medical-histories

## Title & Description

Dental clinic API for the acts (treatments) catalog, per-patient medical histories and appointments.

## Features & Capabilities

### Core Purpose

This service records treatment activity over time. It links clinical procedures, appointment timelines, and payment progression into a coherent history that can be reviewed and updated as care evolves.

### Key Features

- Acts/procedures catalog management: supports creation and maintenance of billable or trackable acts with pricing and optional descriptions.
- Medical history management: a medical history is the patient file (the patients API stores its id on the patient); each appointment points to its medical history with `medicalHistoryId`.
- Appointment lifecycle operations: supports creating, updating, retrieving, and deleting appointments with a start and end time, a status, associated acts and notes.
- Financial state tracking: appointment records capture payment status (`PAID`, `PENDING`, `FREE`) to support operational follow-up.
- Query-ready retrieval patterns: an aggregation on the appointments collection (index `{ medicalHistoryId: 1, startsAt: -1 }`) answers a medical history's appointments page by page, acts filled in.
- Start-up migration: before listening, the API converts appointments stored in the previous shape (see Start-up migration below).

### User Flows / Primary Endpoints

- Primary business entities:
  - `Act` (`name`, `price`, optional `description`)
  - `MedicalHistory` (no field of its own yet; the patient file its appointments point to)
  - `Appointment` (`medicalHistoryId`, `startsAt`, `endsAt`, `status`, `source`, `acts`, `notes`, `confirmedPrice`, `paymentStatus`)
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

- Acts: `name` (unique), `price` (number >= 0, a numeric string is accepted), `description`.
- Appointments: `startsAt` (date), `endsAt` (date, strictly after `startsAt`; optional, default `startsAt` + 30 minutes on create), `status` (`BOOKED`, `CANCELLED`, `COMPLETED`, `NO_SHOW`; optional, default on create `BOOKED` for a start in the future, else `COMPLETED`), `paymentStatus` (`PENDING`, `PAID`, `FREE`), `confirmedPrice` (number >= 0), `acts` (non-empty array of `{ id, teeth? }`, each `id` one id string of an existing act), `notes` (optional). `medicalHistoryId` is taken from the path of `POST /appointments/:medicalHistoryId` and `source` is always `PRACTICE` on these routes; neither is ever read from the body. `date` was replaced by `startsAt` and `endsAt`: a body that sends it is a 422 naming `date`. On `PATCH`, every field is optional; a new `startsAt` without `endsAt` keeps the appointment's duration, and an `endsAt` alone must be after the stored start (422 naming `endsAt`).
- Answers (`GET /appointments/:id`, the items of `GET /medical-histories/:id`) carry `_id`, `medicalHistoryId`, `startsAt`, `endsAt`, `status`, `source`, `acts`, `notes`, `confirmedPrice`, `paymentStatus`, `createdAt`, `updatedAt`; in the list, each act is merged with the stored act (`name`, `price`, `description`).
- `POST /medical-histories` takes no field (a body is ignored) and answers the new id. `DELETE /medical-histories/:id` deletes the medical history only: its appointments stay, still pointing to the deleted id, as they stayed before this change.
- `POST /appointments/:medicalHistoryId` answers 404 when the medical history does not exist; an unknown act is a 422 naming `acts[n].id`.
- `GET /acts` and `GET /medical-histories/:id` take `page` (1 to 10000), `limit` (1 to 100), `sort-field` (acts: `name`, `price`, `description`, `createdAt`, `updatedAt`; appointments: `startsAt` (the default, newest first), `endsAt`, `status`, `confirmedPrice`, `paymentStatus`, `createdAt`, `updatedAt`), `sort-direction`, and for acts `keyword` (literal, case-insensitive, in name or description). The answer always has `items`, `totalCount`, `totalPages`, `currentPage`, `hasNextPage`, `hasPreviousPage` (zeros when empty). `GET /medical-histories/:id` answers 404 for an unknown medical history.
- Errors: JSON `{ message, timestamp, fields? }`; 401, 403, 404, 422 (with `fields`), 400 (malformed JSON, duplicate act name), 500 (server fault, no details).

## Start-up migration

`src/start.ts` connects to the database, runs `migrateAppointments` (`src/helpers/migrateAppointments.ts`), and only then listens; when the migration throws, the API does not start. It works on the raw collections, never deletes an appointment or a medical history, and a second run changes nothing:

1. each medical history that still has `appointmentIds` sets `medicalHistoryId` on the listed appointments that have none (histories in `_id` order: when two lists name the same appointment, the older history keeps it and the other listing is logged), then the list is removed;
2. an appointment with `date` and no `startsAt` gets `startsAt = date`, `endsAt = date + 30 minutes`, and loses `date`;
3. an appointment without `status` becomes `COMPLETED` if it started in the past, else `BOOKED`; one without `source` becomes `PRACTICE`;
4. appointments left without `medicalHistoryId` (orphans) are left alone; their number is logged as a warning.

It logs one summary line, for example `Appointment migration: 2 appointments linked from 1 medical history lists (0 listed twice, 0 listed but missing), 2 dates converted, 2 statuses and 2 sources set, 0 orphans`.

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
