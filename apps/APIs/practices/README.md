# @nizar-repo/practices

## Title & Description

Dental clinic API for practices: the practice a doctor account belongs to (its name, address, phone number and status), each member's own practice, and the administrators' list and suspension.

## Features & Capabilities

### Core Purpose

A practice owns clinical data; each doctor account belongs to one practice (`practiceId` on the account in the auth API, copied into every access token). This service holds the practices themselves. The isolation of clinical data by practice is a later step; applications, doctor profiles and a public practice page are later steps too.

### Key Features

- Own practice: a member reads and edits its practice; the practice id comes from the access token only, never from the request, so a member of one practice cannot reach another.
- Administration: a paginated list of every practice, one practice by id, and suspending or reactivating a practice.
- Slugs: every practice has a unique, lower-case, URL-safe slug derived from its name when it is created (`smile-street`, then `smile-street-2` on collision). A rename keeps the slug.
- First practice at start-up: when the `practices` collection is empty, the API creates the first practice with the fixed id `FIRST_PRACTICE_ID` before it listens.

### User Flows / Primary Endpoints

- Primary business entity:
  - `Practice` with `name`, `slug`, `address { street, postalCode, city, country }`, `phoneNumber`, `status` and timestamps.
- Primary endpoints:
  - `GET /practices/mine`, `PATCH /practices/mine` (the caller's own practice)
  - `GET /practices` (paginated list, administrators)
  - `GET /practices/:id` (one practice, administrators)
  - `PATCH /practices/:id/status` (suspend or reactivate, administrators)

## Tech Stack

- Node.js + Express + TypeScript
- MongoDB + Mongoose
- `@nizar-repo/custom-router`
- `@nizar-repo/route-protection`
- `express-validator`, `cors`, `http-errors`

## Internal Dependencies

- `@nizar-repo/custom-router` -> [../../../packages/node/custom-router/README.md](../../../packages/node/custom-router/README.md)
- `@nizar-repo/practices-types` -> [../../../packages/node/api-types/practices-types/README.md](../../../packages/node/api-types/practices-types/README.md)
- `@nizar-repo/route-protection` -> [../../../packages/node/route-protection/README.md](../../../packages/node/route-protection/README.md)
- `@nizar-repo/shared-types` -> [../../../packages/node/shared-types/README.md](../../../packages/node/shared-types/README.md) (pagination, `FIRST_PRACTICE_ID`)
- `@nizar-repo/auth-types` -> [../../../packages/node/api-types/auth-types/README.md](../../../packages/node/api-types/auth-types/README.md) (`RESOURCE.PRACTICES`)
- `@nizar-repo/logger` -> [../../../packages/node/logger](../../../packages/node/logger)

This service calls no other service.

## Environment Variables

| Variable            | Required                   | Purpose                                                       | Format / Example                                                 |
| ------------------- | -------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------- |
| `DATABASE_URI`      | yes                        | MongoDB connection URI                                        | `mongodb://127.0.0.1:27017/portfolio-practices?authSource=admin` |
| `DATABASE_USER`     | yes                        | MongoDB user used in connect options                          | `root`                                                           |
| `DATABASE_PASSWORD` | yes                        | MongoDB password used in connect options                      | `password`                                                       |
| `PORT`              | optional                   | service listen port (defaults `4007`, project example `4007`) | `4007`                                                           |
| `JWT_SECRET_KEY`    | yes (via route-protection) | validates bearer token on protected routes                    | secure string                                                    |
| `JWT_EXPIRES_IN`    | optional                   | JWT expiry configuration                                      | `24h`                                                            |
| `JWT_ISSUER`        | optional                   | issuer claim                                                  | `medical-app`                                                    |
| `JWT_AUDIENCE`      | optional                   | audience claim                                                | `medical-app-users`                                              |
| `CORS_ORIGINS`      | optional                   | browser origins allowed by CORS (comma-separated); default: the origin of `BASE_URL`, else `https://localhost:3000` | `https://localhost:3000` |
| `TRUSTED_PROXIES`   | optional                   | addresses trusted to set `X-Forwarded-For` (the gateway); default `loopback,172.16.0.0/12` | `loopback,172.16.0.0/12` |

`DATABASE_USER`, `DATABASE_PASSWORD`, the `JWT_*` variables, `CORS_ORIGINS` and `TRUSTED_PROXIES` come from the root `.env`, as for the other APIs; `DATABASE_URI` and `PORT` from this folder's `.env` (`pnpm init:env` copies `.env.example`).

## Available Scripts

| Script  | Command                                                | What it does                          |
| ------- | ------------------------------------------------------ | ------------------------------------- |
| `start` | `tsx watch --env-file-if-exists=.env src/index.ts` | connects, creates the first practice if needed, then listens; hot reload; Node loads the local `.env` |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |
| `test` | `vitest run` | unit and integration tests (integration needs `pnpm test:db:up`) |

## Routes (Base URL `/api/v1/practices`)

| Route | Requires | GOD | DOCTOR | USER |
| --- | --- | --- | --- | --- |
| `GET /practices/mine` | `READ` on `PRACTICES` | yes | yes | 403 |
| `PATCH /practices/mine` | `WRITE` on `PRACTICES` | yes | yes | 403 |
| `GET /practices` | `READ_ALL` on `PRACTICES` | yes | 403 | 403 |
| `GET /practices/:id` | `READ_ALL` on `PRACTICES` | yes | 403 | 403 |
| `PATCH /practices/:id/status` | `WRITE_ALL` on `PRACTICES` | yes | 403 | 403 |

Every route needs a valid token (401 otherwise). There is no create route and no public route.

- `GET /practices/mine`: the practice whose id is the token's `practiceId`. 404 `Practice not found` when the token has no `practiceId` (or one that is not an id) or that practice does not exist. A suspended practice is shown to its member with `status: "SUSPENDED"`.
- `PATCH /practices/mine` (200, body `"OK"`): writes only `name` (text, trimmed, 1 to 100 characters), `phoneNumber` (digits, spaces and `+ ( ) - .`, 3 to 30 characters) and `address.street`, `address.postalCode`, `address.city`, `address.country` (text, at most 200 characters each). An empty `phoneNumber` or address part removes it; an address part not sent stays as it is. Everything else is ignored, in particular `slug`, `status`, `_id` and timestamps; the slug does not change with the name. Invalid fields: 422 naming each one. 404 as above.
- `GET /practices` query: `page` (1 to 10000), `limit` (1 to 100), `sort-field` (`name`, `slug`, `status`, `createdAt`, `updatedAt`; default `createdAt`), `sort-direction` (`asc`/`desc`, default `desc`), `keyword` (literal, case-insensitive substring of name, slug or city). Anything else is a 422 naming the parameter. The answer always has `items`, `totalCount`, `totalPages`, `currentPage`, `hasNextPage`, `hasPreviousPage`.
- `GET /practices/:id`: the practice; 404 `Practice not found`; 422 naming `id` when it is not an id.
- `PATCH /practices/:id/status` (200, `"OK"`): body `{ status: "ACTIVE" | "SUSPENDED" }`, nothing else is written; 422 naming `status` for anything else; 404 for an unknown id; 422 naming `id` for a bad id.
- Errors: JSON `{ message, timestamp, fields? }`; 401, 403, 404 (unknown route or practice), 422 (invalid input), 400 (malformed JSON), 500 (server fault, no details).

## Start-up

`src/start.ts`: connect, then `ensureFirstPractice()` (`src/helpers/ensureFirstPractice.ts`), then listen. If either step fails, the API logs the error, disconnects, sets exit code 1 and never listens.

`ensureFirstPractice()` builds the collection's indexes (the unique slug index), then, only when the `practices` collection is empty, creates `{ _id: FIRST_PRACTICE_ID, name: "First practice", slug: "first-practice", status: "ACTIVE" }`. Once any practice exists it does nothing, so a renamed first practice stays renamed. Two instances starting together may both find the collection empty; only one insert of the fixed id succeeds and the other's duplicate-id error is treated as done.

## Infrastructure & Deployment

- Default runtime with `.env.example` is `PORT=4007`, database `portfolio-practices`.
- Nginx proxy: `/api/v1/practices` -> `http://host.docker.internal:4007`.

Related infrastructure docs:

- Nginx proxy and TLS: [../../../nginx/README.md](../../../nginx/README.md)
- Docker image definitions: [../../../dockerfiles/README.md](../../../dockerfiles/README.md)
- Local compose environment: [../../../dev-env/README.md](../../../dev-env/README.md)

## Documentation Links

- APIs workspace index: [../README.md](../README.md)
- Root monorepo guide: [../../../README.md](../../../README.md)
- SDK consumers: [../../../packages/SDK/practices-sdk/README.md](../../../packages/SDK/practices-sdk/README.md), [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md)
- Practice membership on the account: [../auth/README.md](../auth/README.md)
