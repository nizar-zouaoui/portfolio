# @nizar-repo/auth

## Title & Description

Authentication and authorization API for the Dental Clinic application. It owns classic sign-in/sign-up, role management, user management, refresh-access-token issuance, and startup seeding of the initial root account.

## Features & Capabilities

### Core Purpose

This service is the access layer of the application. It decides who can sign in, what each role can do, and how identity is represented across the APIs.

### Key Features

- Classic account authentication: users can sign up and sign in with email/password and receive JWT access tokens for authenticated API usage.
- Token continuity: authenticated users can request refreshed access tokens without re-entering credentials.
- Role-based authorization model: roles carry granular `accessResources` privileges, enabling controlled access by resource and action.
- User lifecycle management: supports user creation, self-profile retrieval/update (`/users/me`), and admin-level user updates/deletions.
- Role lifecycle management: supports role creation, retrieval, updates, deletion, and explicit role assignment to users.
- Bootstrap and first-admin readiness: startup seed logic provisions default roles and root credentials from environment settings.

### User Flows / Primary Endpoints

- Primary business entities:
  - `Auth` credentials (`email`, `password`, auth method)
  - `User` identity/profile (`email`, `username`, `roleId`, `auths`)
  - `Role` permission container (`name`, `accessResources`)
- Primary endpoints:
  - `POST /auth/classic/login`, `POST /auth/classic/sign-up`
  - `GET /auth/refresh-access-token`
  - `GET/POST/PATCH/DELETE /roles/*` and `POST /roles/assign-role`
  - `GET/POST/PATCH/DELETE /users/*` and `GET/PATCH /users/me`

## Tech Stack

- Node.js + Express + TypeScript
- MongoDB + Mongoose
- `@nizar-repo/custom-router` (async-safe router wrapper)
- `@nizar-repo/route-protection` (JWT auth middleware)
- `express-validator`, `cors`, `http-errors`

## Internal Dependencies

- `@nizar-repo/custom-router` -> [../../../packages/node/custom-router/README.md](../../../packages/node/custom-router/README.md)
- `@nizar-repo/route-protection` -> [../../../packages/node/route-protection/README.md](../../../packages/node/route-protection/README.md)
- `@nizar-repo/auth-types` -> [../../../packages/node/api-types/auth-types/README.md](../../../packages/node/api-types/auth-types/README.md)

## Environment Variables

| Variable            | Required        | Purpose                                                   | Format / Example                                            |
| ------------------- | --------------- | --------------------------------------------------------- | ----------------------------------------------------------- |
| `DATABASE_URI`      | yes             | MongoDB connection URI                                    | `mongodb://127.0.0.1:27017/portfolio-auth?authSource=admin` |
| `DATABASE_USER`     | yes             | MongoDB user used in connect options                      | `root`                                                      |
| `DATABASE_PASSWORD` | yes             | MongoDB password used in connect options                  | `password`                                                  |
| `PORT`              | optional        | service listen port (defaults `4001`)                     | `4001`                                                      |
| `JWT_SECRET_KEY`    | yes             | required signing secret for token generation/verification | secure string, >= 32 chars                                  |
| `JWT_EXPIRES_IN`    | optional        | JWT TTL from route-protection                             | `24h`                                                       |
| `JWT_ISSUER`        | optional        | issuer claim                                              | `medical-app`                                               |
| `JWT_AUDIENCE`      | optional        | audience claim                                            | `medical-app-users`                                         |
| `USER_EMAIL`        | yes for seeding | root seeded auth email                                    | `email@example.com`                                         |
| `USER_PASSWORD`     | yes for seeding | root password as typed; stored as scrypt of its SHA-256    | `password`                                                  |
| `USER_USERNAME`     | yes for seeding | root seeded username                                      | `root`                                                      |

## Available Scripts

| Script  | Command                | What it does                 |
| ------- | ---------------------- | ---------------------------- |
| `start` | `tsx watch --env-file-if-exists=.env src/index.ts` | launches API with hot reload; Node loads the local `.env` |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |
| `test` | `vitest run` | unit and integration tests (integration needs `pnpm test:db:up`) |

## Routes (Base URL `/api/v1/auth`)

"Token" means any valid access token, whatever the role (`authenticate()`); a privilege means `protectRoute(privilege, resource)`.

| Route | Requires | GOD | DOCTOR | USER |
| --- | --- | --- | --- | --- |
| `POST /auth/classic/login` | nothing | yes | yes | yes |
| `POST /auth/classic/sign-up` | nothing | yes | yes | yes |
| `GET /auth/refresh-access-token` | token | yes | yes | yes |
| `GET /users/me` | token | yes | yes | yes |
| `PATCH /users/me` | token | yes | yes | yes |
| `GET /users` | `READ_ALL` on `USERS` | yes | 403 | 403 |
| `POST /users` | `WRITE_ALL` on `USERS` | yes | 403 | 403 |
| `GET /users/:id` | `READ_ALL` on `USERS` | yes | 403 | 403 |
| `PATCH /users/:id` | `WRITE_ALL` on `USERS` | yes | 403 | 403 |
| `DELETE /users/:id` | `DELETE_ALL` on `USERS` | yes | 403 | 403 |
| `GET /roles` | `READ_ALL` on `ROLES` | yes | 403 | 403 |
| `GET /roles/:id` | `READ_ALL` on `ROLES` | yes | 403 | 403 |
| `POST /roles` | `WRITE_ALL` on `ROLES` | yes | 403 | 403 |
| `PATCH /roles/:id` | `WRITE_ALL` on `ROLES` | yes | 403 | 403 |
| `DELETE /roles/:id` | `DELETE_ALL` on `ROLES` | yes | 403 | 403 |
| `POST /roles/assign-role` | `WRITE_ALL` on `ROLES` | yes | 403 | 403 |

Errors are always JSON: `{ "message": string, "timestamp": string, "fields"?: [...] }`. 401 without a valid token, 403 without the privilege, 404 for an unknown route or record, 422 for invalid input (`fields` names each field), 400 for malformed JSON or a duplicate (`fields` names the duplicated field), 409 for a refused change (see below), 500 only for server faults, with the message `Internal Server Error`.

## Roles and access

Three default roles are seeded at every start (idempotent):

| Role | Permissions | Who gets it |
| --- | --- | --- |
| `GOD` | everything (`*` on `*`) | the root account (`USER_EMAIL`); accounts an administrator promotes |
| `DOCTOR` | `READ`, `READ_ALL`, `WRITE`, `WRITE_ALL`, `DELETE` on `PATIENTS`, `ACTS`, `APPOINTMENTS`, `MEDICAL_HISTORIES`; nothing on `USERS` or `ROLES` | given by an administrator (`POST /roles/assign-role`) |
| `USER` | none | every account created by sign-up (the future patient), and `POST /users` without a `roleId` |

Rules:

- Privileges are literal: `READ_ALL` does not imply `READ`, so a role lists every privilege it needs.
- Wildcards in `accessResources` (`*` as resource or privilege) are honoured **only for the role named `GOD`**; on any other role they are ignored. Role names are unique, so no other role can be called `GOD`.
- Self-service routes (`/users/me`, token refresh) need only a valid token; every other protected route needs an explicit privilege. Every route meant for administrators needs an `*_ALL` privilege on `USERS` or `ROLES`, which only `GOD` holds among the default roles.
- `PATCH /users/me` and `PATCH /users/:id` write only `username` and `email` (a new email also becomes the login email). Roles change only through `POST /roles/assign-role`.
- Only `GOD` may give the `GOD` role (`POST /roles/assign-role`, or `roleId` in `POST /users`): anyone else gets 403. GOD accounts are invisible (404) to a non-GOD administrator. Nobody can change their own role or delete their own account (409).
- Default roles cannot be deleted or renamed, and the `GOD` role cannot be changed (409). A role still assigned to a user cannot be deleted (409). An administrator may change the permissions of `DOCTOR` and `USER`.
- A role change takes effect when the token is next issued: at login or at `GET /auth/refresh-access-token`, which re-reads the role from the database. Tokens already issued keep their role until they expire (24 hours by default).
- Token payload: `{ userId, email, role: { _id, name, accessResources: [{ resource, accessPrivilege, _id }] } }`. The dashboard lets an account in when `role.name` is `GOD` or `accessResources` include `READ_ALL` on `PATIENTS` (so `DOCTOR` gets in, `USER` does not).
- Seed on an existing database: missing default roles are created; a `USER` role still holding the old `*` / `READ` entry gets the current (empty) permissions; a `GOD` role that lost `*` / `*` gets it back. Other changes to roles are kept, and accounts are never touched.

## Password storage

- The client sends what it sends today as `password` (the browser sends the SHA-256 hex digest of what the user typed). The API treats that value as the password.
- Stored value: `scrypt$N=16384,r=8,p=5$<salt, base64>$<hash, base64>`: Node's `crypto.scrypt`, a random 16-byte salt per password, a 64-byte key, compared with `timingSafeEqual`. The parameters are part of the stored string, so they can be raised later; a password stored with older parameters is re-hashed at its next successful login.
- Migration: a stored value that is a bare 64-character hex digest is a legacy value (stored as sent before scrypt). At login it is compared in constant time; on a match the user is logged in and the value is replaced by a scrypt hash. Sign-up and the seed write scrypt hashes from the start; the root account stores the scrypt hash of `SHA-256(USER_PASSWORD)`, which is what the browser sends. A root account created by an older seed keeps working and is upgraded at its first login.
- Login answers `401 Invalid email or password` for an unknown email and for a wrong password alike, and runs a full scrypt check in both cases.
- No response contains a password or a hash (users and `/users/me` list auths without `password`), validation errors never echo a submitted password, and nothing logs it.
- Sign-up always creates a new account with the `USER` role. An email that already belongs to any user, with or without a password, answers 400 naming `email` and changes nothing.
- A user created by an administrator through `POST /users` has no password and cannot log in yet (there is no invitation or password-set flow); sign-up cannot be used to take such an account over.

## Infrastructure & Deployment

- Default runtime port: `4001`.
- Nginx proxy: `/api/v1/auth` -> `http://host.docker.internal:4001`.
- `src/app.ts` builds the Express app (no database, no listening socket; tests import it). `src/index.ts` connects, listens and runs `seed()` from `helpers/seed` (default roles, then the root account).

Related infrastructure docs:

- Nginx proxy and TLS: [../../../nginx/README.md](../../../nginx/README.md)
- Docker image definitions: [../../../dockerfiles/README.md](../../../dockerfiles/README.md)
- Local compose environment: [../../../dev-env/README.md](../../../dev-env/README.md)

## Documentation Links

- APIs workspace index: [../README.md](../README.md)
- Root monorepo guide: [../../../README.md](../../../README.md)
- SDK consumer: [../../../packages/SDK/auth-sdk/README.md](../../../packages/SDK/auth-sdk/README.md)
