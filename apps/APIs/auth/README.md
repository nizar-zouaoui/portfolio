# @nizar-repo/auth

## Title & Description

Authentication and authorization API for the Dentini application. It owns classic sign-in/sign-up, role management, user management, refresh-access-token issuance, and startup seeding of the initial root account.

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
- `@nizar-repo/shared-types` -> [../../../packages/node/shared-types/README.md](../../../packages/node/shared-types/README.md) (`FIRST_PRACTICE_ID`, `isPracticeId`)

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
| `RATE_LIMIT_LOGIN_PER_EMAIL` | optional | failed logins per email and client address in the login window (default `5`) | `5` |
| `RATE_LIMIT_LOGIN_PER_ADDRESS` | optional | failed logins per client address, any email, in the login window (default `30`) | `30` |
| `RATE_LIMIT_LOGIN_WINDOW_MINUTES` | optional | login window (default `15`) | `15` |
| `RATE_LIMIT_SIGN_UP_PER_ADDRESS` | optional | sign-up attempts per client address in the sign-up window (default `10`) | `10` |
| `RATE_LIMIT_SIGN_UP_WINDOW_MINUTES` | optional | sign-up window (default `60`) | `60` |
| `CORS_ORIGINS`      | optional        | browser origins allowed by CORS (comma-separated); default: the origin of `BASE_URL`, else `https://localhost:3000` | `https://localhost:3000` |
| `TRUSTED_PROXIES`   | optional        | addresses trusted to set `X-Forwarded-For` (the gateway); default `loopback,172.16.0.0/12` | `loopback,172.16.0.0/12` |

The `RATE_LIMIT_*` variables are listed in this API's `.env.example`; `CORS_ORIGINS` and `TRUSTED_PROXIES` in the root `.env.example`, since all four APIs read them.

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
| `POST /users/:id/practice-membership` | `WRITE_ALL` on `PRACTICE_MEMBERSHIPS` and the practices API's service token | 403 | 403 | 403 |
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
| `DOCTOR` | `READ`, `READ_ALL`, `WRITE`, `WRITE_ALL`, `DELETE` on `PATIENTS`, `ACTS`, `APPOINTMENTS`, `MEDICAL_HISTORIES`; `READ` and `WRITE` on `PRACTICES` (its own practice); nothing on `USERS` or `ROLES` | given by an administrator (`POST /roles/assign-role`) |
| `USER` | none | every account created by sign-up (the future patient), and `POST /users` without a `roleId` |

Rules:

- Privileges are literal: `READ_ALL` does not imply `READ`, so a role lists every privilege it needs.
- Wildcards in `accessResources` (`*` as resource or privilege) are honoured **only for the role named `GOD`**; on any other role they are ignored. Role names are unique, so no other role can be called `GOD`.
- Self-service routes (`/users/me`, token refresh) need only a valid token; every other protected route needs an explicit privilege. Every route meant for administrators needs an `*_ALL` privilege on `USERS` or `ROLES`, which only `GOD` holds among the default roles.
- `PATCH /users/me` and `PATCH /users/:id` write only `username` and `email` (a new email also becomes the login email). Roles change only through `POST /roles/assign-role`.
- Patient profile (build step 5b): `PATCH /users/me` also writes `fullName` (trimmed, inner spaces joined, 2 to 100 letters, spaces, hyphens, apostrophes or dots), `birthDate` (a real `YYYY-MM-DD` from 1900-01-01, before today in UTC) and `phoneNumber` (digits, spaces and `+ ( ) - .`, 3 to 30, the practices' format); `null` or `""` clears a field, an invalid value is a 422 naming it and nothing changes. The rules live in `@nizar-repo/shared-types/profile`, shared with the online booking. `GET /users/me`, `GET /users` and `GET /users/:id` answer them; `PATCH /users/:id` (admin) ignores them; no token ever carries them.
- Practice membership: a user may carry `practiceId` (the 24-hex id of a practice in the practices API). Two routes change it. On `PATCH /users/:id` (`WRITE_ALL` on `USERS`), a 24-hex id sets it (stored lower-cased), `null` removes it, absent leaves it; anything else is a 422 naming `practiceId`. The auth API does not check that the practice exists (it never calls the practices API). `PATCH /users/me`, sign-up and `POST /users` ignore `practiceId`. `GET /users`, `GET /users/:id` and `GET /users/me` include it when set. The other route is the service route below.
- `POST /users/:id/practice-membership` (200, `"OK"`), body `{ practiceId }` (a 24-hex id, required; 422 naming `practiceId` otherwise; 422 naming `id` for a bad user id): makes the account a `DOCTOR` of that practice in one update, role and practice together, stored lower-cased. It is the practices API's route for an approved doctor application. It passes only `protectRoute(WRITE_ALL, PRACTICE_MEMBERSHIPS)`, which no role holds, and then `requireService("practices")` (route-protection), which accepts only a token whose role is `SERVICE` and whose subject is `service:practices`, as `createServiceToken("practices", ...)` mints it. GOD's wildcard passes the first check but not the second, so GOD, any account with a custom role holding the privilege, and other services' tokens all get 403 `Only a service may call this route`. The update only matches an account that is not `GOD` and has no `practiceId` or already this one, so it is repeatable (the same practice again: 200, nothing changes) and never overwrites a concurrent change; otherwise 404 `User Not Found!` for an unknown account, 409 `A GOD account cannot be made a doctor of a practice`, 409 `The account already belongs to another practice`. Nothing else is written. The account's next token (login or refresh) carries `DOCTOR` and the practice.
- Only `GOD` may give the `GOD` role (`POST /roles/assign-role`, or `roleId` in `POST /users`): anyone else gets 403. GOD accounts are invisible (404) to a non-GOD administrator. Nobody can change their own role or delete their own account (409).
- Default roles cannot be deleted or renamed, and the `GOD` role cannot be changed (409). A role still assigned to a user cannot be deleted (409). An administrator may change the permissions of `DOCTOR` and `USER`.
- A role change takes effect when the token is next issued: at login or at `GET /auth/refresh-access-token`, which re-reads the role from the database. Tokens already issued keep their role until they expire (24 hours by default). The same holds for `practiceId`.
- Token payload: `{ userId, email, role: { _id, name, accessResources: [{ resource, accessPrivilege, _id }] }, practiceId? }`; `practiceId` is the account's practice when it has one (login, sign-up and refresh all read it from the database, so a sign-up token never has one). The dashboard lets an account in when `role.name` is `GOD` or `accessResources` include `READ_ALL` on `PATIENTS` (so `DOCTOR` gets in, `USER` does not).
- Seed on an existing database: missing default roles are created; a `USER` role still holding the old `*` / `READ` entry gets the current (empty) permissions; a `GOD` role that lost `*` / `*` gets it back. Other changes to roles are kept.
- One-off start-up migrations (`helpers/seed/practiceMigrations.ts`), each run once per database and then recorded by name in the `appliedmigrations` collection (`{ _id: <name>, appliedAt }`; `helpers/seed/runOnce.ts`): `doctor-role-practices-access` adds `READ` and `WRITE` on `PRACTICES` to an existing `DOCTOR` role (entries an admin added are kept, nothing is removed); `assign-first-practice` gives `FIRST_PRACTICE_ID` (`@nizar-repo/shared-types/practices`) to every existing `GOD` or `DOCTOR` account without a `practiceId` (`USER` accounts and accounts that already have one are skipped). Because they never run again, a `PRACTICES` entry an admin later removes from `DOCTOR`, or a `practiceId` an admin clears, does not come back. A failed migration is not recorded and runs again at the next start. The seeded root account gets `FIRST_PRACTICE_ID` when it is created.
- One-off start-up migration of build step 5a (`helpers/seed/availabilityMigrations.ts`, same `runOnce` and `appliedmigrations`): `doctor-role-availability-access` adds `READ` and `WRITE` on `AVAILABILITY` to an existing `DOCTOR` role (entries an admin added are kept, nothing is removed; it runs once, so an entry an admin later removes does not come back). Doctors see the new pages after their next token (reload or login).

## Password storage

- The client sends what it sends today as `password` (the browser sends the SHA-256 hex digest of what the user typed). The API treats that value as the password.
- Stored value: `scrypt$N=16384,r=8,p=5$<salt, base64>$<hash, base64>`: Node's `crypto.scrypt`, a random 16-byte salt per password, a 64-byte key, compared with `timingSafeEqual`. The parameters are part of the stored string, so they can be raised later; a password stored with older parameters is re-hashed at its next successful login.
- Migration: a stored value that is a bare 64-character hex digest is a legacy value (stored as sent before scrypt). At login it is compared in constant time; on a match the user is logged in and the value is replaced by a scrypt hash. Sign-up and the seed write scrypt hashes from the start; the root account stores the scrypt hash of `SHA-256(USER_PASSWORD)`, which is what the browser sends. A root account created by an older seed keeps working and is upgraded at its first login.
- Login answers `401 Invalid email or password` for an unknown email and for a wrong password alike, and runs a full scrypt check in both cases (unless the rate limit refuses the attempt first, see below).
- No response contains a password or a hash (users and `/users/me` list auths without `password`), validation errors never echo a submitted password, and nothing logs it.
- Sign-up always creates a new account with the `USER` role. An email that already belongs to any user, with or without a password, answers 400 naming `email` and changes nothing.
- A user created by an administrator through `POST /users` has no password and cannot log in yet (there is no invitation or password-set flow); sign-up cannot be used to take such an account over.

## Rate limits

Login and sign-up are rate limited (`src/helpers/rateLimit`), so passwords cannot be tried without limit and a flood of requests cannot keep the API busy computing scrypt hashes.

| Limit | Counts | Default | Variables |
| --- | --- | --- | --- |
| login, per email and client address | failed logins (401) | 5 in 15 minutes | `RATE_LIMIT_LOGIN_PER_EMAIL`, `RATE_LIMIT_LOGIN_WINDOW_MINUTES` |
| login, per client address | failed logins for any email | 30 in 15 minutes | `RATE_LIMIT_LOGIN_PER_ADDRESS`, `RATE_LIMIT_LOGIN_WINDOW_MINUTES` |
| sign-up, per client address | sign-up requests that pass validation (also refused ones, such as a taken email) | 10 in 60 minutes | `RATE_LIMIT_SIGN_UP_PER_ADDRESS`, `RATE_LIMIT_SIGN_UP_WINDOW_MINUTES` |

- A refused request answers `429` with `Retry-After` (seconds) and `{ "message": "Too many attempts. Try again in N minutes.", "timestamp": ... }`. It is refused before the password is looked at: no scrypt hash, no throwaway check. A known and an unknown email get the same answer.
- Each window is fixed: it starts at its first count and lasts the configured time. A successful login clears the email and address counter. Requests the validators refuse (422) are not counted.
- Every attempt is counted, with one atomic MongoDB update, before it runs; when the count goes over the limit the attempt is refused and its count given back. Simultaneous attempts therefore cannot overshoot the limit.
- The counters are documents of the `ratelimits` collection in this API's database, so they survive restarts and `tsx watch` reloads. A TTL index on `expiresAt` deletes them after their window. Their `_id` is a SHA-256 of the limit name and the lower-cased email and address: no raw email is stored.
- Values must be whole numbers above 0; anything else logs a warning and uses the default.
- The email is counted case-insensitively, like accounts.

## Client address

The limits count by `req.ip`. The API sits behind the Nginx gateway, which sends `X-Forwarded-For: $proxy_add_x_forwarded_for`: what the client sent, followed by the address Nginx saw. Express is set (`trust proxy`, from `@nizar-repo/custom-router/trustProxy`) to trust exactly one hop, and only when the connection comes from an address in `TRUSTED_PROXIES` (default `loopback,172.16.0.0/12`: Docker Desktop delivers the gateway's connections from loopback, Docker on Linux from its bridge networks). Then `req.ip` is the last `X-Forwarded-For` entry, the one the gateway wrote, and anything the client put before it is ignored. A connection from any other address is its own client address and its header is ignored.

In development the API also listens on port 4001 on every interface. A process on the same machine that calls it directly connects from loopback and can set `X-Forwarded-For` to any address; a caller on another machine cannot.

## Account emails

Account emails (users and auths) are case-insensitive: `helpers/email.ts` trims and lower-cases them, and the schemas do the same on every write. Login, sign-up, `POST /users`, `PATCH /users/:id`, `PATCH /users/me` and the root account seed all use the rule. An email that differs from a taken one only in case is refused like a taken email (400 naming `email`). Patient contact emails are not account emails and stay as typed.

At start-up, the seed lower-cases the stored email of every user and auth that is not lower-case yet (`helpers/seed/migrateAccountEmails.ts`). It is idempotent. When lower-casing would give two accounts the same email, neither is changed (nor the auths of those users) and one warning per collision names the document ids. Such accounts keep logging in with their exact stored spelling; the account that is already lower-case also answers to every other spelling. No spelling opens an account with another account's password. An administrator resolves a collision by changing one of the emails. The unique indexes on `users.email` and `auths.email` are unchanged: on lower-cased values they are case-insensitive in effect, and they cannot fail on the old data, whose colliding values differ in case.

## CORS

Browsers may call the API only from the origins in `CORS_ORIGINS` (default: the origin of `BASE_URL`, else `https://localhost:3000`). Such a request gets `Access-Control-Allow-Origin: <its origin>` and `Access-Control-Allow-Credentials: true`, and its preflight is answered. Any other origin gets no CORS header (the request itself is not refused, the browser withholds the answer). Requests without `Origin`, such as server-to-server calls, work as before. See `@nizar-repo/custom-router/cors`.

## Infrastructure & Deployment

- Default runtime port: `4001`.
- Nginx proxy: `/api/v1/auth` -> `http://host.docker.internal:4001`.
- `src/app.ts` builds the Express app (no database, no listening socket; tests import it). `src/index.ts` connects, listens and runs `seed()` from `helpers/seed` (default roles, the account email migration, the one-off practice migrations, then the root account).

Related infrastructure docs:

- Nginx proxy and TLS: [../../../nginx/README.md](../../../nginx/README.md)
- Docker image definitions: [../../../dockerfiles/README.md](../../../dockerfiles/README.md)
- Local compose environment: [../../../dev-env/README.md](../../../dev-env/README.md)

## Documentation Links

- APIs workspace index: [../README.md](../README.md)
- Root monorepo guide: [../../../README.md](../../../README.md)
- SDK consumer: [../../../packages/SDK/auth-sdk/README.md](../../../packages/SDK/auth-sdk/README.md)
