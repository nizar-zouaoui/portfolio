# @nizar-repo/patients

## Title & Description

Dental clinic API for patient records: CRUD, paginated retrieval and bulk insertion.

## Features & Capabilities

### Core Purpose

This service is the source of truth for patient identity and contact records. It enables staff to maintain reliable patient profiles that downstream clinical workflows depend on.

### Key Features

- Patient master records: stores and manages full name, phone, birth date, optional email, and linked medical history identifier.
- Paginated patient discovery: list endpoints support query-driven pagination to keep large patient registries manageable in operational UIs.
- Full lifecycle operations: supports create, retrieve, update, and delete actions for individual patient records.
- Bulk registration support: allows multi-record insertion to accelerate onboarding from external lists or migration files.
- Data consistency safeguards: schema-level uniqueness and duplicate-error handling reduce accidental duplicate patient entries.
- Cross-service workflow integration: patient creation automatically provisions a medical history record via the medical-histories SDK and persists the relationship.

### User Flows / Primary Endpoints

- Primary business entity:
  - `Patient` with identity/contact fields and `medicalHistoryId` linkage.
- Primary endpoints:
  - `GET /patients/` (paginated listing/search)
  - `GET /patients/:id` (single patient retrieval)
  - `POST /patients/` (create patient + link medical history)
  - `POST /patients/bulk` (bulk create)
  - `PATCH /patients/:id` (update patient)
  - `DELETE /patients/:id` (remove patient)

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

| Route | Requires | GOD | DOCTOR | USER |
| --- | --- | --- | --- | --- |
| `GET /patients` | `READ_ALL` on `PATIENTS` | yes | yes | 403 |
| `GET /patients/:id` | `READ` on `PATIENTS` | yes | yes | 403 |
| `POST /patients` | `WRITE` on `PATIENTS` | yes | yes | 403 |
| `POST /patients/bulk` | `WRITE_ALL` on `PATIENTS` | yes | yes | 403 |
| `PATCH /patients/:id` | `WRITE` on `PATIENTS` | yes | yes | 403 |
| `DELETE /patients/:id` | `DELETE` on `PATIENTS` | yes | yes | 403 |

- Body fields: `fullName` (letters of any script, spaces, apostrophes, hyphens), `phoneNumber` (a Tunisian number, checked as `+216-<value>`; a product decision), `birthDate` (a date), `email` (optional; empty means none). Nothing else is written.
- `POST /patients` and each element of `POST /patients/bulk` (a JSON array of 1 to 100 patients, as the SDK sends it) get a new medical history from the medical-histories API, called with a service token minted for that call (`createServiceToken`, 60 seconds, `WRITE` on `MEDICAL_HISTORIES` only). If that call fails: 502 and no patient is created.
- `GET /patients` query: `page` (1 to 10000), `limit` (1 to 100), `sort-field` (`fullName`, `birthDate`, `phoneNumber`, `email`, `createdAt`, `updatedAt`), `sort-direction` (`asc`/`desc`), `keyword` (literal, case-insensitive substring of name, phone or email). Anything else is a 422 naming the parameter. The answer always has `items`, `totalCount`, `totalPages`, `currentPage`, `hasNextPage`, `hasPreviousPage` (zeros when nothing matches).
- Errors: JSON `{ message, timestamp, fields? }`; 401, 403, 404 (unknown route or patient), 422 (invalid input), 400 (malformed JSON, duplicate name + birth date + phone), 502 (medical history not created), 500 (server fault, no details).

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
