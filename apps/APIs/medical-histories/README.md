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
- Query-ready retrieval patterns: an aggregation on the appointments collection (index `{ practiceId: 1, medicalHistoryId: 1, startsAt: -1 }`) answers a medical history's appointments page by page, acts of the same practice filled in.
- Practice isolation: every act, medical history and appointment belongs to one practice (`practiceId`). Each route works only on the caller's practice, taken from the verified token (see Practice isolation below).
- Start-up migrations: before listening, the API converts appointments stored in the previous shape, then places the stored data in a practice (see Start-up migrations below).

### User Flows / Primary Endpoints

- Primary business entities:
  - `Act` (`name`, `price`, optional `description`, `practiceId`)
  - `MedicalHistory` (`practiceId` only; the patient file its appointments point to)
  - `Appointment` (`medicalHistoryId`, `startsAt`, `endsAt`, `status`, `source`, `acts`, `notes`, `confirmedPrice`, `paymentStatus`, `practiceId`)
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

Every route needs, in this order: a valid bearer token (401), the privilege below (403 "Insufficient permissions for this resource"), and a `practiceId` in the token (403 "No practice", GOD and service tokens included).

| Route | Requires | GOD | DOCTOR | USER |
| --- | --- | --- | --- | --- |
| `GET /acts` | `READ_ALL` on `ACTS` | yes | yes | 403 |
| `GET /acts/:id` | `READ` on `ACTS` | yes | yes | 403 |
| `POST /acts` | `WRITE` on `ACTS` | yes | yes | 403 |
| `PATCH /acts/:id` | `WRITE` on `ACTS` | yes | yes | 403 |
| `DELETE /acts/:id` | `DELETE` on `ACTS` | yes | yes | 403 |
| `GET /medical-histories/:id` | `READ` on `MEDICAL_HISTORIES` | yes | yes | 403 |
| `POST /medical-histories` | `WRITE` on `MEDICAL_HISTORIES` (also the patients service token, which carries the practice of the user it acts for) | yes | yes | 403 |
| `DELETE /medical-histories/:id` | `DELETE` on `MEDICAL_HISTORIES` | yes | yes | 403 |
| `GET /appointments/:id` | `READ` on `APPOINTMENTS` | yes | yes | 403 |
| `POST /appointments/:medicalHistoryId` | `WRITE` on `APPOINTMENTS` | yes | yes | 403 |
| `PATCH /appointments/:id` | `WRITE` on `APPOINTMENTS` | yes | yes | 403 |
| `DELETE /appointments/:id` | `DELETE` on `APPOINTMENTS` | yes | yes | 403 |

- Acts: `name` (unique within the practice: two practices may both have "Scaling"), `price` (number >= 0, a numeric string is accepted), `description`. `practiceId` in a body is ignored on every route.
- Appointments: `startsAt` (date), `endsAt` (date, strictly after `startsAt`; optional, default `startsAt` + 30 minutes on create), `status` (`BOOKED`, `CANCELLED`, `COMPLETED`, `NO_SHOW`; optional, default on create `BOOKED` for a start in the future, else `COMPLETED`), `paymentStatus` (`PENDING`, `PAID`, `FREE`), `confirmedPrice` (number >= 0), `acts` (non-empty array of `{ id, teeth? }`, each `id` one id string of an existing act), `notes` (optional). `medicalHistoryId` is taken from the path of `POST /appointments/:medicalHistoryId`, `source` is always `PRACTICE` on these routes and `practiceId` is the caller's; none is ever read from the body. `date` was replaced by `startsAt` and `endsAt`: a body that sends it is a 422 naming `date`. On `PATCH`, every field is optional; a new `startsAt` without `endsAt` keeps the appointment's duration, and an `endsAt` alone must be after the stored start (422 naming `endsAt`).
- Answers (`GET /appointments/:id`, the items of `GET /medical-histories/:id`) carry `_id`, `medicalHistoryId`, `practiceId`, `startsAt`, `endsAt`, `status`, `source`, `acts`, `notes`, `confirmedPrice`, `paymentStatus`, `createdAt`, `updatedAt`; in the list, each act is merged with the stored act of the same practice (`name`, `price`, `description`); an act id of another practice is never joined (the entry keeps only `id` and `teeth`).
- `POST /medical-histories` takes no field (a body is ignored) and answers the new id. `DELETE /medical-histories/:id` deletes the medical history only: its appointments stay, still pointing to the deleted id, as they stayed before this change.
- `POST /appointments/:medicalHistoryId` answers 404 when the medical history does not exist in the caller's practice; an act that is not one of the practice's is a 422 "Act not found" naming `acts[n].id` (also on `PATCH`).
- `GET /acts` and `GET /medical-histories/:id` take `page` (1 to 10000), `limit` (1 to 100), `sort-field` (acts: `name`, `price`, `description`, `createdAt`, `updatedAt`; appointments: `startsAt` (the default, newest first), `endsAt`, `status`, `confirmedPrice`, `paymentStatus`, `createdAt`, `updatedAt`), `sort-direction`, and for acts `keyword` (literal, case-insensitive, in name or description). The answer always has `items`, `totalCount`, `totalPages`, `currentPage`, `hasNextPage`, `hasPreviousPage` (zeros when empty). `GET /medical-histories/:id` answers 404 for an unknown medical history.
- Errors: JSON `{ message, timestamp, fields? }`; 401, 403, 404, 422 (with `fields`), 400 (malformed JSON, duplicate act name in the same practice; `fields` names `name`, never `practiceId`), 500 (server fault, no details).

## Practice isolation

- The caller's practice is `practiceId` in the verified token, put on `res.locals.practiceId` by `requirePractice()` from `@nizar-repo/route-protection` and read with `callerPracticeId(res)`. It is never taken from the path, the query or the body.
- Creates stamp it; reads by id, updates and deletes filter by `_id` and `practiceId`, so a document of another practice answers exactly like a missing one (404, same message: "Act not found", "MedicalHistory not found", "Appointment not found"); lists match the practice first, so search, sort, pages and counts only see the practice's documents.
- Cross-references stay in the practice: an appointment is created only under a medical history of the practice (else 404) and with acts of the practice (else 422 "Act not found"); the act join of `GET /medical-histories/:id` matches the practice inside the `$lookup`.
- GOD has every privilege but sees only its own practice's data; a token without `practiceId` (GOD, or a service token minted without one) gets 403 "No practice".

## Start-up migrations

`src/start.ts` connects to the database, runs `migrateAppointments` (`src/helpers/migrateAppointments.ts`), then `migrateClinicalDataToPractices` (`src/helpers/migratePractice.ts`), and only then listens; when either throws, the API does not start.

### Appointment migration (build step 1)

It works on the raw collections, never deletes an appointment or a medical history, and a second run changes nothing:

1. each medical history that still has `appointmentIds` sets `medicalHistoryId` on the listed appointments that have none (histories in `_id` order: when two lists name the same appointment, the older history keeps it and the other listing is logged), then the list is removed;
2. an appointment with `date` and no `startsAt` gets `startsAt = date`, `endsAt = date + 30 minutes`, and loses `date`;
3. an appointment without `status` becomes `COMPLETED` if it started in the past, else `BOOKED`; one without `source` becomes `PRACTICE`;
4. appointments left without `medicalHistoryId` (orphans) are left alone; the number of those with `source` `PRACTICE` is logged as a warning (an online booking may have no medical history yet and is not counted).

It logs one summary line, for example `Appointment migration: 2 appointments linked from 1 medical history lists (0 listed twice, 0 listed but missing), 2 dates converted, 2 statuses and 2 sources set, 0 orphans`.

### Practice migration (build step 2b)

It never deletes a document, and a second run changes nothing:

1. every act, appointment (including one without `medicalHistoryId`) and medical history without `practiceId` gets `FIRST_PRACTICE_ID` (`000000000000000000000001`, from `@nizar-repo/shared-types/practices`); a document that has one is not touched;
2. the unique act index `{ practiceId, name }` is created unless it exists, then the old unique index on `name` is dropped if it is still there;
3. the appointment index `{ practiceId, medicalHistoryId, startsAt }` is created unless it exists, then the old `{ medicalHistoryId, startsAt }` is dropped if it is still there.

Indexes are replaced by `src/helpers/replaceIndex.ts` (Mongoose's `autoIndex` only creates, never drops). It logs one line, for example `Practice migration: 3 acts, 4 appointments and 2 medical histories placed in 000000000000000000000001; unique index on practiceId, name created, 1 old unique index on name dropped; appointment index on practiceId, medicalHistoryId, startsAt created, 1 old index on medicalHistoryId, startsAt dropped`.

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
