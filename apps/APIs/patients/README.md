# @nizar-repo/patients

## Title & Description

Dental clinic API for patient records: CRUD, paginated retrieval and bulk insertion.

## Features & Capabilities

### Core Purpose

This service is the source of truth for patient identity and contact records. It enables staff to maintain reliable patient profiles that downstream clinical workflows depend on.

### Key Features

- Patient master records: stores and manages full name, phone, birth date, optional email, and linked medical history identifier.
- Practice isolation: every patient belongs to one practice (`practiceId`). Each route works only on the caller's practice, taken from the verified token (see Practice isolation below).
- Paginated patient discovery: list endpoints support query-driven pagination to keep large patient registries manageable in operational UIs.
- Full lifecycle operations: supports create, retrieve, update, and delete actions for individual patient records.
- Bulk registration support: allows multi-record insertion to accelerate onboarding from external lists or migration files.
- Data consistency safeguards: a unique index on `{ practiceId, fullName, birthDate, phoneNumber }` (one identity per practice; the same person may be a patient of two practices) and duplicate-error handling reduce accidental duplicate patient entries.
- Cross-service workflow integration: patient creation automatically provisions a medical history record via the medical-histories SDK and persists the relationship.

### User Flows / Primary Endpoints

- Primary business entity:
  - `Patient` with identity/contact fields, `medicalHistoryId` linkage and `practiceId` (the owning practice).
- Primary endpoints:
  - `GET /patients/` (paginated listing/search)
  - `GET /patients/:id` (single patient retrieval)
  - `POST /patients/` (create patient + link medical history)
  - `POST /patients/bulk` (bulk create)
  - `PATCH /patients/:id` (update patient)
  - `DELETE /patients/:id` (archives the patient; nothing is deleted)
  - `POST /patients/:id/restore` (restores an archived patient)

## Tech Stack

- Node.js + Express + TypeScript
- MongoDB + Mongoose
- `@nizar-repo/custom-router`
- `@nizar-repo/route-protection`
- `express-validator`, `cors`, `http-errors`, `libphonenumber-js`

## Internal Dependencies

- `@nizar-repo/custom-router` -> [../../../packages/node/custom-router/README.md](../../../packages/node/custom-router/README.md)
- `@nizar-repo/patients-types` -> [../../../packages/node/api-types/patients-types/README.md](../../../packages/node/api-types/patients-types/README.md)
- `@nizar-repo/medical-histories-sdk` -> [../../../packages/SDK/medical-histories-sdk/README.md](../../../packages/SDK/medical-histories-sdk/README.md)
- `@nizar-repo/route-protection` -> [../../../packages/node/route-protection/README.md](../../../packages/node/route-protection/README.md)
- `@nizar-repo/shared-types` -> [../../../packages/node/shared-types/README.md](../../../packages/node/shared-types/README.md)

## Environment Variables

| Variable            | Required                   | Purpose                                                       | Format / Example                                                |
| ------------------- | -------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------- |
| `DATABASE_URI`      | yes                        | MongoDB connection URI                                        | `mongodb://127.0.0.1:27017/portfolio-patients?authSource=admin` |
| `DATABASE_USER`     | yes                        | MongoDB user used in connect options                          | `root`                                                          |
| `DATABASE_PASSWORD` | yes                        | MongoDB password used in connect options                      | `password`                                                      |
| `PORT`              | optional                   | service listen port (defaults `4000`, project example `4005`) | `4005`                                                          |
| `JWT_SECRET_KEY`    | yes (via route-protection) | validates bearer token on protected routes                    | secure string                                                   |
| `JWT_EXPIRES_IN`    | optional                   | JWT expiry configuration                                      | `24h`                                                           |
| `JWT_ISSUER`        | optional                   | issuer claim                                                  | `medical-app`                                                   |
| `CORS_ORIGINS`      | optional                   | browser origins allowed by CORS (comma-separated); default: the origin of `BASE_URL`, else `https://localhost:3000` | `https://localhost:3000` |
| `TRUSTED_PROXIES`   | optional                   | addresses trusted to set `X-Forwarded-For` (the gateway); default `loopback,172.16.0.0/12` | `loopback,172.16.0.0/12` |
| `JWT_AUDIENCE`      | optional                   | audience claim                                                | `medical-app-users`                                             |

## Available Scripts

| Script  | Command                                                | What it does                          |
| ------- | ------------------------------------------------------ | ------------------------------------- |
| `start` | `tsx watch --env-file-if-exists=.env src/index.ts` | starts API from TypeScript source with hot reload; Node loads the local `.env` |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |
| `test` | `vitest run` | unit and integration tests (integration needs `pnpm test:db:up`) |

## Routes (Base URL `/api/v1/patients`)

Every route needs, in this order: a valid bearer token (401), the privilege below (403 "Insufficient permissions for this resource"), and a `practiceId` in the token (403 "No practice", GOD included).

| Route | Requires | GOD | DOCTOR | USER |
| --- | --- | --- | --- | --- |
| `GET /patients` | `READ_ALL` on `PATIENTS` | yes | yes | 403 |
| `GET /patients/matches` | `READ_ALL` on `PATIENTS` | yes | yes | 403 |
| `GET /patients/:id` | `READ` on `PATIENTS` | yes | yes | 403 |
| `POST /patients` | `WRITE` on `PATIENTS` | yes | yes | 403 |
| `POST /patients/bulk` | `WRITE_ALL` on `PATIENTS` | yes | yes | 403 |
| `PATCH /patients/:id` | `WRITE` on `PATIENTS` | yes | yes | 403 |
| `DELETE /patients/:id` (archives) | `DELETE` on `PATIENTS` | yes | yes | 403 |
| `POST /patients/:id/restore` | `WRITE` on `PATIENTS` | yes | yes | 403 |

- Body fields: `fullName` (letters of any script, spaces, apostrophes, hyphens), `phoneNumber` (a Tunisian number, checked as `+216-<value>`; a product decision), `birthDate` (a date), `email` (optional; empty means none). Nothing else is written: `practiceId`, `medicalHistoryId` and `_id` in a body are ignored.
- `POST /patients` and each element of `POST /patients/bulk` (a JSON array of 1 to 100 patients, as the SDK sends it) get a new medical history from the medical-histories API, called with a service token minted for that call (`createServiceToken`, 60 seconds, `WRITE` on `MEDICAL_HISTORIES` only, carrying the caller's `practiceId`, so the history is created in the same practice). If that call fails: 502 and no patient is created. The history is created first: if the patient then cannot be saved (for example a duplicate, 400), the new history stays behind, empty, in the same practice (unchanged behaviour, F47).
- `GET /patients` query: `page` (1 to 10000), `limit` (1 to 100), `sort-field` (`fullName`, `birthDate`, `phoneNumber`, `email`, `createdAt`, `updatedAt`), `sort-direction` (`asc`/`desc`), `keyword` (literal, case-insensitive substring of name, phone or email). Anything else is a 422 naming the parameter. The answer always has `items`, `totalCount`, `totalPages`, `currentPage`, `hasNextPage`, `hasPreviousPage` (zeros when nothing matches).
- `GET /patients` also takes `medicalHistoryIds`: one text of 1 to 100 comma-separated 24-hex ids (spaces around ids allowed, repeats merged); only the practice's patients of those medical histories are listed. Anything else (empty, a bad entry, more than 100, a repeated parameter) is a 422 naming `medicalHistoryIds`.
- `GET /patients/matches?fullName=&birthDate=&phoneNumber=&email=` (build step 6a): suggestions only, for the doctor linking an online booking to a record; nothing is linked or changed. Each detail is optional and must be one text (`fullName` 1 to 100 characters, `birthDate` a real `YYYY-MM-DD`, `phoneNumber` 3 to 30 of digits, spaces and `+ ( ) - .`, `email` 1 to 254 characters, no control characters); at least `birthDate` or `phoneNumber` (422 naming `birthDate` otherwise). Answers at most 5 of the practice's own patients, best first, each `{ _id, fullName, birthDate, phoneNumber, email?, medicalHistoryId?, matchedFields }`.
  - A candidate shares the birth date AND (the name or the phone), or shares the phone AND the name. The email never qualifies a candidate; it only adds to `matchedFields` and to the order.
  - Name: NFKD, combining marks removed (accents), lower case, every run of spaces, hyphens, apostrophes, backticks and dots is one space; the same words in any order match. Phone: digits only, a leading `00` dropped, then a leading `216` when 8 digits remain; fewer than 6 digits never match. Birth date: the calendar date. Email: trimmed, lower case.
  - Order: more matched fields first, then name > birth date > phone > email, then name and id. Only patients sharing the birth date or the phone are read (at most 500 per query); the phone is searched with a pattern built from digits only, so nothing of the input is ever a regular expression or an operator.
- Errors: JSON `{ message, timestamp, fields? }`; 401, 403, 404 (unknown route or patient), 422 (invalid input), 400 (malformed JSON, duplicate name + birth date + phone in the same practice; `fields` names those three, never `practiceId`), 502 (medical history not created), 500 (server fault, no details).

## Archive instead of delete (build step 6b)

- Patients carry `archived` (default false) and `archivedAt`. `DELETE /patients/:id` sets both (200 `OK`; idempotent, the first `archivedAt` is kept; 404 `Patient not found` for an unknown id or another practice's patient). No route deletes a patient. The patient's medical history, appointments and account link (medical-histories API) are not touched by archiving or restoring, and no other service is called.
- `GET /patients` lists the active patients; `archived=true` lists the archived ones (exactly `true` or `false`, one value, else 422 naming `archived`). A `medicalHistoryIds` lookup without `archived` finds archived patients too, each with its `archived` flag (the dashboard names the record of a linked online booking with it). `GET /patients/:id` answers an archived patient too, with `archived: true`. `GET /patients/matches` never suggests an archived patient.
- `POST /patients/:id/restore` (`WRITE` on `PATIENTS`): un-archives; idempotent for an active patient; 409 `An active patient with the same name, birth date and phone number already exists. Change one of the two records, then restore this patient.` when an active patient of the practice has the same identity.
- The identity (`fullName`, `birthDate`, `phoneNumber`) is unique among the practice's ACTIVE patients: the unique index `patient_identity_active_unique` on `{ practiceId, fullName, birthDate, phoneNumber }` has the partial filter `{ archived: false }`.

## Practice isolation

- The caller's practice is `practiceId` in the verified token, put on `res.locals.practiceId` by `requirePractice()` from `@nizar-repo/route-protection` and read with `callerPracticeId(res)`. It is never taken from the path, the query or the body.
- Create (single and bulk) stamps it; read by id, update and delete filter by `_id` and `practiceId`, so a patient of another practice answers exactly like a missing one (404 "Patient not found"); the list matches the practice first, so search, sort, pages and counts only see the practice's patients.
- GOD has every privilege but sees only its own practice's patients, like everyone else; a GOD token without `practiceId` gets 403 "No practice".

## Start-up migration

`src/start.ts` connects to the database, runs `migratePatientsToPractices` (`src/helpers/migratePractice.ts`), and only then listens; when the migration throws, the API does not start (`src/index.ts` logs the error and sets exit code 1). It never deletes a document and a second run changes nothing:

1. every patient without `practiceId` gets `FIRST_PRACTICE_ID` (`000000000000000000000001`, from `@nizar-repo/shared-types/practices`); a patient that has one is not touched;
2. the unique index `{ practiceId, fullName, birthDate, phoneNumber }` is created unless it exists, then the old unique index `{ fullName, birthDate, phoneNumber }` is dropped if it is still there (`src/helpers/replaceIndex.ts`; Mongoose's `autoIndex` only creates, never drops).

It logs one line, for example `Practice migration: 12 patients placed in 000000000000000000000001; unique index on practiceId, fullName, birthDate, phoneNumber created; 1 old unique index on fullName, birthDate, phoneNumber dropped`.

### Patient archive flag and identity index (build step 6b)

After the practice migration, `migratePatientArchive` (`helpers/archiveIndex.ts`, safe to repeat, deletes nothing): (1) every patient without `archived` gets `archived: false`; (2) the unique partial index `patient_identity_active_unique` is created (an index of that name with other options is dropped first); (3) only then the older unique index on the same key without a filter is dropped. Log: `Patient archive migration: 4 patients given archived: false; unique index on practiceId, fullName, birthDate, phoneNumber for active patients created, 1 older patient identity index dropped`; a second run logs zeros and `already present`.

## Infrastructure & Deployment

- Default runtime with `.env.example` is `PORT=4005`.
- Nginx proxy: `/api/v1/patients` -> `http://host.docker.internal:4005`.

Related infrastructure docs:

- Nginx proxy and TLS: [../../../nginx/README.md](../../../nginx/README.md)
- Docker image definitions: [../../../dockerfiles/README.md](../../../dockerfiles/README.md)
- Local compose environment: [../../../dev-env/README.md](../../../dev-env/README.md)

## Documentation Links

- APIs workspace index: [../README.md](../README.md)
- Root monorepo guide: [../../../README.md](../../../README.md)
- SDK consumers: [../../../packages/SDK/patients-sdk/README.md](../../../packages/SDK/patients-sdk/README.md), [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md)
