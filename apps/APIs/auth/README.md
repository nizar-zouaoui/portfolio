# @nizar-repo/auth

## Title & Description

Authentication and authorization API for the Dentini application. It owns classic sign-in/sign-up, server-side sessions with rotating refresh tokens, role management, user management, and startup seeding of the initial root account.

## Features & Capabilities

### Core Purpose

This service is the access layer of the application. It decides who can sign in, what each role can do, and how identity is represented across the APIs.

### Key Features

- Classic account authentication: users can sign up and sign in with email/password and receive JWT access tokens for authenticated API usage.
- Sessions: a login creates a server-side session; access tokens live 15 minutes and are renewed from a rotating refresh token for 30 days after the session's last use. Logout, sign out everywhere and deleting a user end sessions at once.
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
  - `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all`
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
| `ACCESS_TOKEN_LIFETIME_SECONDS` | optional | access token lifetime in seconds, 10 to 3600 (route-protection); `JWT_EXPIRES_IN` is no longer read | `900` |
| `SESSION_LIFETIME_DAYS` | optional | how long a session lasts after its last use, 1 to 365 days | `30` |
| `SESSION_MAX_LIFETIME_DAYS` | optional | the longest a session lives from its login, however often it is used, 1 to 365 days (default `90`) | `90` |
| `JWT_ISSUER`        | optional        | issuer claim                                              | `medical-app`                                               |
| `JWT_AUDIENCE`      | optional        | audience claim                                            | `medical-app-users`                                         |
| `USER_EMAIL`        | yes for seeding | root seeded auth email                                    | `email@example.com`                                         |
| `USER_PASSWORD`     | yes for seeding | root password as typed; stored as scrypt of it (current scheme) | `password`                                             |
| `USER_USERNAME`     | yes for seeding | root seeded username                                      | `root`                                                      |
| `RATE_LIMIT_LOGIN_PER_EMAIL` | optional | failed logins per email and client address in the login window (default `5`) | `5` |
| `RATE_LIMIT_LOGIN_PER_ADDRESS` | optional | failed logins per client address, any email, in the login window (default `30`) | `30` |
| `RATE_LIMIT_LOGIN_WINDOW_MINUTES` | optional | login window (default `15`) | `15` |
| `RATE_LIMIT_SIGN_UP_PER_ADDRESS` | optional | sign-up attempts per client address in the sign-up window (default `10`) | `10` |
| `RATE_LIMIT_SIGN_UP_WINDOW_MINUTES` | optional | sign-up window (default `60`) | `60` |
| `RATE_LIMIT_REFRESH_PER_ADDRESS` | optional | failed refreshes per client address in the refresh window (default `60`) | `60` |
| `RATE_LIMIT_REFRESH_WINDOW_MINUTES` | optional | refresh window (default `15`) | `15` |
| `EMAIL_CONFIRMATION_LINK_HOURS` | optional | how long a confirmation link works, 1 to 168 hours (default `24`) | `24` |
| `RATE_LIMIT_EMAIL_CONFIRM_PER_ADDRESS` | optional | uses of a link that confirm nothing, per client address in the window (default `20`) | `20` |
| `RATE_LIMIT_EMAIL_CONFIRM_WINDOW_MINUTES` | optional | that window (default `15`) | `15` |
| `RATE_LIMIT_EMAIL_LINKS_PER_ACCOUNT` | optional | links asked for (send again, a change of address) per account in the window (default `3`) | `3` |
| `RATE_LIMIT_EMAIL_LINKS_PER_ADDRESS` | optional | the same per client address, any account (default `20`) | `20` |
| `RATE_LIMIT_EMAIL_LINKS_WINDOW_MINUTES` | optional | that window (default `60`) | `60` |
| `PASSWORD_RESET_LINK_MINUTES` | optional | how long a password reset link works, 5 to 120 minutes (default `30`) | `30` |
| `RATE_LIMIT_PASSWORD_FORGOT_PER_EMAIL` | optional | reset links asked for one email (from anywhere) in the window; beyond it nothing is sent and the answer stays the same 202 (default `3`) | `3` |
| `RATE_LIMIT_PASSWORD_FORGOT_PER_ADDRESS` | optional | reset links asked for from one client address, any email, in the window; beyond it 429 (default `20`) | `20` |
| `RATE_LIMIT_PASSWORD_FORGOT_WINDOW_MINUTES` | optional | that window (default `60`) | `60` |
| `RATE_LIMIT_PASSWORD_RESET_PER_ADDRESS` | optional | uses of a reset link that reset nothing, per client address in the window (default `20`) | `20` |
| `RATE_LIMIT_PASSWORD_RESET_WINDOW_MINUTES` | optional | that window (default `15`) | `15` |
| `CORS_ORIGINS`      | optional        | browser origins allowed by CORS (comma-separated); default: the origin of `BASE_URL`, else `https://localhost:3000` | `https://localhost:3000` |
| `TRUSTED_PROXIES`   | optional        | addresses trusted to set `X-Forwarded-For` (the gateway); default `loopback,172.16.0.0/12` | `loopback,172.16.0.0/12` |

The `RATE_LIMIT_*` variables, `SESSION_LIFETIME_DAYS` and `SESSION_MAX_LIFETIME_DAYS` are listed in this API's `.env.example`, `ACCESS_TOKEN_LIFETIME_SECONDS` in the root one; `CORS_ORIGINS` and `TRUSTED_PROXIES` in the root `.env.example`, since all four APIs read them.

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
| `POST /auth/refresh` | refresh token in the body (no access token) | yes | yes | yes |
| `POST /auth/logout` | refresh token in the body (no access token) | yes | yes | yes |
| `POST /auth/logout-all` | token | yes | yes | yes |
| `POST /auth/email/confirm` | a one-time link's token in the body (no access token); closed at the gateway, browsers use the client's `/api/email/confirm` | yes | yes | yes |
| `POST /auth/email/resend` | token | yes | yes | yes |
| `POST /auth/password/forgot` | nothing (an email in the body); closed at the gateway, browsers use the client's `/api/password/forgot` | yes | yes | yes |
| `POST /auth/password/reset` | a reset link's token in the body (no access token); closed at the gateway, browsers use the client's `/api/password/reset` | yes | yes | yes |
| `GET /users/me` | token | yes | yes | yes |
| `PATCH /users/me` | token (a new `email` also needs `currentPassword`) | yes | yes | yes |
| `DELETE /users/me/pending-email` | token | yes | yes | yes |
| `GET /users` | `READ_ALL` on `USERS` | yes | 403 | 403 |
| `POST /users` | `WRITE_ALL` on `USERS` | yes | 403 | 403 |
| `GET /users/:id` | `READ_ALL` on `USERS` | yes | 403 | 403 |
| `PATCH /users/:id` | `WRITE_ALL` on `USERS` | yes | 403 | 403 |
| `DELETE /users/:id` | `DELETE_ALL` on `USERS` | yes | 403 | 403 |
| `POST /users/:id/practice-membership` | `WRITE_ALL` on `PRACTICE_MEMBERSHIPS` and the practices API's service token | 403 | 403 | 403 |
| `GET /users/:id/contact` | `READ_ALL` on `USER_CONTACTS` and the notifications API's service token | 403 | 403 | 403 |
| `GET /users/:id/email-confirmation` | `READ_ALL` on `EMAIL_CONFIRMATIONS` and the medical-histories API's service token | 403 | 403 | 403 |
| `GET /roles` | `READ_ALL` on `ROLES` | yes | 403 | 403 |
| `GET /roles/:id` | `READ_ALL` on `ROLES` | yes | 403 | 403 |
| `POST /roles` | `WRITE_ALL` on `ROLES` | yes | 403 | 403 |
| `PATCH /roles/:id` | `WRITE_ALL` on `ROLES` | yes | 403 | 403 |
| `DELETE /roles/:id` | `DELETE_ALL` on `ROLES` | yes | 403 | 403 |
| `POST /roles/assign-role` | `WRITE_ALL` on `ROLES` | yes | 403 | 403 |

Errors are always JSON: `{ "message": string, "timestamp": string, "fields"?: [...] }`. 401 without a valid token, 403 without the privilege, 404 for an unknown route or record, 422 for invalid input (`fields` names each field), 400 for malformed JSON or a duplicate (`fields` names the duplicated field), 409 for a refused change (see below), 500 only for server faults, with the message `Internal Server Error`.

## Email confirmation (email step 2)

`src/services/emailLinks`, `src/models/emailTokens`.

- **The state.** A user has `emailConfirmedAt` (absent: not confirmed; accounts from before this step stay unconfirmed, A31) and `pendingEmail` (a new address waiting for its link). Every access token carries `emailConfirmed`, read from the database at login, sign-up and every refresh, so a confirmation in another browser counts at the next renewal. The development seed creates its root account confirmed (it is the developer's own account); an existing account is never marked.
- **One-time links** (collection `emailtokens`, shared with the password reset below): the account, the `purpose` (`email-confirmation`, `email-change` or `password-reset`), the address the link was issued for, the SHA-256 of the token only (the token is 32 random bytes of `node:crypto`, base64url, 43 characters), `expiresAt` with a TTL index, `usedAt`. A link is used by one atomic `findOneAndUpdate` (not used, not expired), so it works once; the account is then written only with a filter on the address the link was issued for (`email` for a confirmation, `pendingEmail` for a change), so a link for an address the account no longer has is void. Issuing a confirmation or change link voids the earlier unused ones of the same account and purpose (a reset link does not, see below). Links live `EMAIL_CONFIRMATION_LINK_HOURS` (24 by default). Every failure of `POST /auth/email/confirm` is the same 400 `INVALID_EMAIL_LINK_MESSAGE`.
- **Emails** go through `queueEmail("auth", ...)` of `@nizar-repo/notifications-sdk`: templates `email-confirmation`, `email-change-confirmation` and `email-change-requested` (the new address masked by this API: the full one never reaches that email; the notifications API sends that notice only to a confirmed current address), idempotency key `<template>:<link record id>`, `notAfter` = the link's expiry. Sign-up queues the confirmation in the background after the account exists: the notifications API down or slow never fails or slows a sign-up. A failure to queue is logged with the template, the account and the status, never the token.
- **Sending again** (`POST /auth/email/resend`, `{ purpose? }`): the account's unconfirmed address, or its pending address; 202 with the same message whether or not a link was sent (nothing for a confirmed account).
- **Changing the address** (A35): `PATCH /users/me` with a new `email` needs `currentPassword`, checked with the password helper and counted like a login (`beginLoginAttempt` on the current address and the client address: a wrong one keeps its count, 403 `The current password is not correct`; too many are a 429). The new address must be free (400 naming `email`) and becomes `pendingEmail`; a link goes to it and a notice to the current address. Using the link checks the address is still free (the unique index on users decides a race), makes it the login address of the user and its auths, confirmed, and clears `pendingEmail`. Asking again replaces the pending address and its link; `DELETE /users/me/pending-email` cancels. An administrator's change (`PATCH /users/:id` with `email`) applies at once, clears `emailConfirmedAt` and `pendingEmail`, and sends a confirmation link to the new address.
- **Service route** `GET /users/:id/email-confirmation`: `{ emailConfirmed }` only, for the medical-histories API when a practice links an account to a patient record. `GET /users/:id/contact` also answers `emailConfirmed` and `pendingEmail` (the notifications API's address rules).

## Password reset (email step 3)

`src/services/passwordReset`, on the one-time links above with the purpose `password-reset`.

- **Asking for a link** (`POST /auth/password/forgot`, `{ email }`, no session): counted first, per client address (beyond the limit a 429 with `Retry-After`, the same for every email, so it tells nothing about any of them) and per email, lower-cased (beyond the limit nothing is sent but the answer is the same 202: a 429 would tell anyone that someone asked for this email lately). The counts are taken before the account is looked up, so they are the same whether an account uses the email or not. Then the account whose login address it is is looked up, and its link is issued and queued in the background, never awaited: the answer is always 202 `FORGOT_PASSWORD_MESSAGE`, at about the same time. 422 only for text that cannot be an email.
- **The link**: 32 random bytes, only the SHA-256 stored, issued for the account's current address, valid `PASSWORD_RESET_LINK_MINUTES` (30 by default). A new reset link does not void the earlier ones (otherwise anyone who knows an address could keep voiding the link its owner just received); the per-email limit bounds how many there are. Email `password-reset`, idempotency key `password-reset:<record id>`, `notAfter` = the link's expiry. A failure to queue it is logged without the account or the email.
- **Using it** (`POST /auth/password/reset`, `{ token, password }`, no session): the password rules of sign-up are checked first (422 with their own messages; the link stays usable). Rate limited per client address before the token is looked at; only links that reset nothing keep their count. A token with no live record costs no scrypt. One atomic `findOneAndUpdate` takes the record (two uses at the same moment: exactly one succeeds), and the account is written only while its login address is still the one the link was issued for; that same update cancels a pending change of address. Then: the password of the classic auth is replaced in the current scheme (an account an administrator created, which has no auth and so no password, gets its classic auth now: the mailbox is the proof); the failed-login counts of the account's email are cleared from every client address, so the owner can sign in at once (the per-client-address counts stay, so a reset never helps someone guessing passwords for many accounts from one place); every session of the account is revoked (reason `password-reset`: refresh tokens stop working at once; an access token already issued keeps working until it expires, 15 minutes at most by default); the address is marked confirmed if it was not (A33); the account's change links and every other reset link are voided; a `password-changed` notice is queued (key `password-changed:<record id>`, no data, no `notAfter`). The answer is 200 `PASSWORD_RESET_DONE_MESSAGE` and signs nobody in. Every link failure is the same 400 `INVALID_RESET_LINK_MESSAGE`.
- There is no signed-in "change my password" route; the reset is the only way to change a password.
- Nothing logs the token, the password, the email, or whether an email has an account.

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
- Self-service routes (`/users/me`, `POST /auth/logout-all`) need only a valid token; every other protected route needs an explicit privilege. Every route meant for administrators needs an `*_ALL` privilege on `USERS` or `ROLES`, which only `GOD` holds among the default roles.
- `PATCH /users/me` and `PATCH /users/:id` write only `username` and `email` (a new email also becomes the login email). Roles change only through `POST /roles/assign-role`.
- Patient profile (build step 5b): `PATCH /users/me` also writes `fullName` (trimmed, inner spaces joined, 2 to 100 letters, spaces, hyphens, apostrophes or dots), `birthDate` (a real `YYYY-MM-DD` from 1900-01-01, before today in UTC) and `phoneNumber` (digits, spaces and `+ ( ) - .`, 3 to 30, the practices' format); `null` or `""` clears a field, an invalid value is a 422 naming it and nothing changes. The rules live in `@nizar-repo/shared-types/profile`, shared with the online booking. `GET /users/me`, `GET /users` and `GET /users/:id` answer them; `PATCH /users/:id` (admin) ignores them; no token ever carries them.
- Practice membership: a user may carry `practiceId` (the 24-hex id of a practice in the practices API). Two routes change it. On `PATCH /users/:id` (`WRITE_ALL` on `USERS`), a 24-hex id sets it (stored lower-cased), `null` removes it, absent leaves it; anything else is a 422 naming `practiceId`. The auth API does not check that the practice exists (it never calls the practices API). `PATCH /users/me`, sign-up and `POST /users` ignore `practiceId`. `GET /users`, `GET /users/:id` and `GET /users/me` include it when set. The other route is the service route below.
- `POST /users/:id/practice-membership` (200, `"OK"`), body `{ practiceId }` (a 24-hex id, required; 422 naming `practiceId` otherwise; 422 naming `id` for a bad user id): makes the account a `DOCTOR` of that practice in one update, role and practice together, stored lower-cased. It is the practices API's route for an approved doctor application. It passes only `protectRoute(WRITE_ALL, PRACTICE_MEMBERSHIPS)`, which no role holds, and then `requireService("practices")` (route-protection), which accepts only a token whose role is `SERVICE` and whose subject is `service:practices`, as `createServiceToken("practices", ...)` mints it. GOD's wildcard passes the first check but not the second, so GOD, any account with a custom role holding the privilege, and other services' tokens all get 403 `Only a service may call this route`. The update only matches an account that is not `GOD` and has no `practiceId` or already this one, so it is repeatable (the same practice again: 200, nothing changes) and never overwrites a concurrent change; otherwise 404 `User Not Found!` for an unknown account, 409 `A GOD account cannot be made a doctor of a practice`, 409 `The account already belongs to another practice`. Nothing else is written. The account's next token (login or renewal) carries `DOCTOR` and the practice.
- `GET /users/:id/contact` (200): `{ email, username, fullName? }` of the account, built field by field, nothing else (no role, practice, birth date or phone number). It is the notifications API's route: it reads the address of the account an email goes to right before sending, so the address never comes from the service that queued the email. It passes only `protectRoute(READ_ALL, USER_CONTACTS)`, which no role holds, and then `requireService("notifications")`, so GOD, any account with a custom role holding the privilege, and every other service's token get 403. GOD accounts are answered too (account notices go to administrators). 404 `User Not Found!` for an unknown account (the notifications API then skips the email), 422 naming `id` for a malformed id. Read-only (it is in the audited GET list of `cookieAuth.int.test.ts`).
- Only `GOD` may give the `GOD` role (`POST /roles/assign-role`, or `roleId` in `POST /users`): anyone else gets 403. GOD accounts are invisible (404) to a non-GOD administrator. Nobody can change their own role or delete their own account (409).
- Default roles cannot be deleted or renamed, and the `GOD` role cannot be changed (409). A role still assigned to a user cannot be deleted (409). An administrator may change the permissions of `DOCTOR` and `USER`.
- A role change takes effect when the token is next issued: at login or at the next renewal (`POST /auth/refresh`), which re-reads the role from the database, so nobody is signed out. Tokens already issued keep their role until they expire (15 minutes by default). The same holds for `practiceId`.
- Token payload: `{ userId, email, role: { _id, name, accessResources: [{ resource, accessPrivilege, _id }] }, practiceId?, sid }` (`sid`: the session's id); `practiceId` is the account's practice when it has one (login, sign-up and refresh all read it from the database, so a sign-up token never has one). The dashboard lets an account in when `role.name` is `GOD` or `accessResources` include `READ_ALL` on `PATIENTS` (so `DOCTOR` gets in, `USER` does not).
- Seed on an existing database: missing default roles are created; a `USER` role still holding the old `*` / `READ` entry gets the current (empty) permissions; a `GOD` role that lost `*` / `*` gets it back. Other changes to roles are kept.
- One-off start-up migrations (`helpers/seed/practiceMigrations.ts`), each run once per database and then recorded by name in the `appliedmigrations` collection (`{ _id: <name>, appliedAt }`; `helpers/seed/runOnce.ts`): `doctor-role-practices-access` adds `READ` and `WRITE` on `PRACTICES` to an existing `DOCTOR` role (entries an admin added are kept, nothing is removed); `assign-first-practice` gives `FIRST_PRACTICE_ID` (`@nizar-repo/shared-types/practices`) to every existing `GOD` or `DOCTOR` account without a `practiceId` (`USER` accounts and accounts that already have one are skipped). Because they never run again, a `PRACTICES` entry an admin later removes from `DOCTOR`, or a `practiceId` an admin clears, does not come back. A failed migration is not recorded and runs again at the next start. The seeded root account gets `FIRST_PRACTICE_ID` when it is created.
- One-off start-up migration of build step 5a (`helpers/seed/availabilityMigrations.ts`, same `runOnce` and `appliedmigrations`): `doctor-role-availability-access` adds `READ` and `WRITE` on `AVAILABILITY` to an existing `DOCTOR` role (entries an admin added are kept, nothing is removed; it runs once, so an entry an admin later removes does not come back). Doctors see the new pages after their next token (reload or login).

## Sessions

A login (or sign-up) creates a session (`services/sessions`, collection `sessions`) and answers:

```json
{
  "accessToken": "<JWT, 15 minutes>",
  "accessTokenExpiresAt": "2026-12-01T10:15:00.000Z",
  "refreshToken": "<session id>.<generation>.<256 random bits, base64url>.<MAC>",
  "refreshTokenExpiresAt": "2026-12-31T10:00:00.000Z",
  "email": "ann@example.com",
  "username": "ann"
}
```

- The access token is signed as before (HS256, issuer and audience) and lives `ACCESS_TOKEN_LIFETIME_SECONDS` (900 by default). Its payload adds `sid`, the session's id. The APIs never look sessions up: an access token stays valid until it expires, also after its session was revoked (at most 15 minutes by default).
- The refresh token is `<session id>.<generation>.<secret>.<MAC>` (`helpers/refreshToken.ts`, P29 round 2): the 24-hex session id selects the session; the generation counts its rotations (0 at login); the secret is 32 random bytes from `node:crypto`; the MAC is `base64url(HMAC-SHA256(key, "<session id>.<generation>.<secret>"))` with `key = HMAC-SHA256(JWT_SECRET_KEY, "dentini/refresh-token/v1")`, a key derived for this one purpose. The MAC proves the server issued the token for that session and generation, so an old token is recognised without storing it, and a forged one is refused before anything is read. The database stores only the SHA-256 of the current and the previous token (and the current generation), compared with `timingSafeEqual`; the MAC is compared in constant time too.
- A session lasts `SESSION_LIFETIME_DAYS` (30) after its last use: every successful renewal moves its end (`expiresAt`), but never past `createdAt` + `SESSION_MAX_LIFETIME_DAYS` (90): after that the renewal answers the usual 401 and the account signs in again.
- Sessions created before generations existed (and tokens in the old `<session id>.<secret>` format) cannot be renewed: everyone signs in again once.

### The session document

| Field | Meaning |
| --- | --- |
| `_id` | the session id (also `sid` in its access tokens) |
| `userId` | the account |
| `refreshTokenHash` | SHA-256 (hex) of the current refresh token |
| `refreshTokenIssuedAt` | when the current refresh token was issued (login or its rotation) |
| `previousRefreshTokenHash` | SHA-256 of the token the last rotation replaced |
| `refreshGeneration` | the generation of the current refresh token (the previous one is this minus 1) |
| `createdAt`, `lastUsedAt`, `expiresAt` | login time, last renewal, end of the session (sliding, capped at `createdAt` + `SESSION_MAX_LIFETIME_DAYS`) |
| `revokedAt`, `revokedReason` | when and why it was ended early: `logout`, `logout-all`, `reuse`, `user-deleted` |
| `userAgent` | the browser's User-Agent at login, cut to 200 characters, for the owner's information |

No IP address is stored. Indexes: `{ userId: 1 }` (sign out everywhere, deleting a user) and a TTL index on `expiresAt` that deletes a session 7 days after it ended; revoking sets `expiresAt` to the time of the revocation, so revoked sessions go 7 days later too.

### `POST /auth/refresh`

Body `{ refreshToken }`, no access token needed. Answer 200 with the shape above, with the role and practice read from the database now; `refreshToken` is left out when the token was not rotated (keep the one you have). Any token that renews nothing (missing, malformed, unknown, expired, revoked, reused, or its user deleted) answers the same `401 { "message": "Session expired. Please sign in again." }`. Rate limited per client address (failed refreshes; see below), before the token is looked at.

The checks, in order:

1. Shape (`<24 hex>.<generation>.<43 base64url>.<43 base64url>`) and MAC, in constant time. A token that fails is the 401 and nothing is read or changed, however often it is sent: nobody can end someone's session by guessing.
2. Load the session; none, no `refreshGeneration` (created before this format), revoked, past `expiresAt` or past `createdAt` + `SESSION_MAX_LIFETIME_DAYS`: 401.
3. The token's generation against the session's (both hash comparisons always run, in constant time):
   - newer than the session's: 401, nothing changes (this server never issued it);
   - the current one: its hash must be the stored current hash, else 401;
   - the previous one: its hash must be the stored previous hash, else 401; more than 30 seconds after the rotation that replaced it: **reuse**;
   - older than the previous one: **reuse**.
   Reuse revokes the session (`reuse`; a warning names the session and the generations, never a token) and answers 401. That also ends whoever holds the newer tokens: the thief, or the victim.
4. The user no longer exists: the session is revoked (`user-deleted`), 401.
5. The previous token within 30 seconds of its rotation, or the current token within 30 seconds of its issue: a new access token for the session as it is now, without rotating; `lastUsedAt` and `expiresAt` move.
6. Otherwise the current token is rotated in one conditional update that matches only while it is still the current one and the generation unchanged: the new token (generation + 1) becomes current, the presented one previous, with the time; `lastUsedAt` and `expiresAt` move. If the update matched nothing (a parallel request rotated first), the session is read again and step 3 runs again, where the token is now the previous one within 30 seconds (step 5).

### Parallel renewals

Two tabs, or several requests of one page load, often renew with the same refresh token at the same moment. The conditional update lets exactly one of them rotate; every other one gets a new access token without a refresh token, so it does not undo the rotation. In a browser all tabs share one cookie jar: the response that rotated sets the new refresh cookie, the others leave it alone, so every tab ends up with the rotated token. Because a token is not rotated again within 30 seconds of its own issue (step 7), a session rotates at most once per 30 seconds, and a slow request always carries the current or the previous token, never one two rotations old.

A copied token is caught at any age: its first use after the 30 seconds that follow a rotation, by whichever side is late, revokes the session, and so does any genuine token two or more generations old (a thief who rotated twice leaves the victim two generations behind: the victim's next renewal revokes the session, and the thief's next renewal fails).

### Logout and sign out everywhere

- `POST /auth/logout`, body `{ refreshToken }`, no access token needed (it works after the access token expired): revokes the session of that token, whatever its generation: a stale token's holder can still end a session a thief rotated away from them. Always `204`, also for an unknown, malformed or forged token, and again for the same token (idempotent). A guess changes nothing: the MAC must verify.
- `POST /auth/logout-all`, a valid access token: revokes every session of the account (`logout-all`). `204`.
- Deleting a user (`DELETE /users/:id`) revokes its sessions (`user-deleted`).
- A revoked session's refresh token is useless at once; the access tokens issued for it stay valid until they expire (15 minutes by default), since the APIs check tokens by signature only.
- `GET /auth/refresh-access-token` is gone (404): an access token alone can no longer be renewed.

## Password storage

- The browsers send the password **as typed**, over TLS; they no longer hash it.
- Stored value (current scheme): `scrypt-typed$N=16384,r=8,p=5$<salt, base64>$<hash, base64>`: Node's `crypto.scrypt` of the typed password, a random 16-byte salt per password, a 64-byte key, compared with `timingSafeEqual`. The parameters are part of the stored string, so they can be raised later; a password stored with older parameters is re-hashed at its next successful login.
- Older accounts hold one of two earlier forms, from when the browser sent the SHA-256 hex digest of the typed password: `scrypt$N=...$<salt>$<hash>` (scrypt of that digest) or the bare 64-character digest (before scrypt). At login the API computes the digest of the typed password itself for these, checks it, and on success stores the current scheme (`helpers/password.ts`, `verifyPassword` answers `needsRehash`). A wrong password never changes the stored value. No account is locked out: every form logs in with the typed password.
- Every check costs one scrypt with the current parameters, whatever the stored form (the bare digest runs a throwaway one), and a login for an unknown email runs one against a throwaway hash, so the time does not tell whether the email exists or which form its password has.
- A browser tab loaded before this change still sends the digest. It is treated like any typed password: digested again, it matches nothing, and the login fails with the usual `401 Invalid email or password` (after a reload the tab sends the password). Accepting the digest would have made it a lasting password equivalent; it never is. Sign-up refuses a password that looks like such a digest (64 hex characters) with 422 `This page is out of date. Reload it and try again.`, so an account can never store a digest as its password.
- Sign-up requires 8 to 1024 characters (the sign-up form's length rule, now checked on the typed password); login accepts 1 to 1024, so an older account with a shorter password still signs in. Passwords are compared exactly as typed (no Unicode normalisation; the older forms were digests of the exact UTF-8 bytes).
- The root account (`USER_PASSWORD`) is seeded in the current scheme; a root account seeded by an older version keeps working and is moved at its first login.
- Login answers `401 Invalid email or password` for an unknown email and for a wrong password alike (unless the rate limit refuses the attempt first, see below).
- No response contains a password, a hash or a refresh token hash (users and `/users/me` list auths without `password`), validation errors never echo a submitted password or refresh token, and nothing logs them.
- Sign-up always creates a new account with the `USER` role. An email that already belongs to any user, with or without a password, answers 400 naming `email` and changes nothing.
- A user created by an administrator through `POST /users` has no password and cannot log in yet (there is no invitation or password-set flow); sign-up cannot be used to take such an account over.

## Rate limits

Login, sign-up and refresh are rate limited (`src/helpers/rateLimit`), so passwords and refresh tokens cannot be tried without limit and a flood of requests cannot keep the API busy computing scrypt hashes.

The gateway adds a much coarser layer in front of these: Nginx limits requests per client address on the Next server's sign-in, sign-up, password and email routes (about 2 per second with bursts of 100; `PUT /api/session` renewals have a generous zone of their own), so a flood is stopped before it reaches Node, and answers `429` with `Retry-After: 60` and `{ "message": "Too many attempts. Try again in a minute." }` (see [../../../nginx/README.md](../../../nginx/README.md#rate-limit-on-the-sign-in-sign-up-password-and-email-routes)). This API keeps its own limits, with their tests: Nginx cannot see the email in a request body or whether a login failed, so only the app can count failed logins per email, clear them after a password reset, and refuse a wrong password with the exact message. Its numbers are far lower, so for wrong passwords this API answers first. After pulling a change of the gateway config, rebuild the development gateway image (`dev-env-web-1`).

The Next client renews sessions from its server, so all its renewals reach this API from one address (the client's server, through the gateway). Only failed refreshes count, but someone who sends many invalid refresh cookies to the client could use up that address's allowance and delay renewals for everyone until the window ends (the pages then treat visitors as signed out without clearing their cookies). The default leaves room for that; forwarding the visitor's own address from the client to this API is left for later.

| Limit | Counts | Default | Variables |
| --- | --- | --- | --- |
| login, per email and client address | failed logins (401); a password reset of that email clears them from every client address | 5 in 15 minutes | `RATE_LIMIT_LOGIN_PER_EMAIL`, `RATE_LIMIT_LOGIN_WINDOW_MINUTES` |
| login, per client address | failed logins for any email | 30 in 15 minutes | `RATE_LIMIT_LOGIN_PER_ADDRESS`, `RATE_LIMIT_LOGIN_WINDOW_MINUTES` |
| email confirmation, per client address | links that confirm nothing | 20 in 15 minutes | `RATE_LIMIT_EMAIL_CONFIRM_PER_ADDRESS`, `RATE_LIMIT_EMAIL_CONFIRM_WINDOW_MINUTES` |
| email links, per account | requests that may send a link (send again, a change of address), whatever the outcome | 3 in 60 minutes | `RATE_LIMIT_EMAIL_LINKS_PER_ACCOUNT`, `RATE_LIMIT_EMAIL_LINKS_WINDOW_MINUTES` |
| email links, per client address | the same, any account | 20 in 60 minutes | `RATE_LIMIT_EMAIL_LINKS_PER_ADDRESS`, `RATE_LIMIT_EMAIL_LINKS_WINDOW_MINUTES` |
| password reset links, per email | requests for a link for that email, from anywhere, whether it has an account or not; beyond it the same 202 and nothing sent | 3 in 60 minutes | `RATE_LIMIT_PASSWORD_FORGOT_PER_EMAIL`, `RATE_LIMIT_PASSWORD_FORGOT_WINDOW_MINUTES` |
| password reset links, per client address | the same, any email; beyond it 429 | 20 in 60 minutes | `RATE_LIMIT_PASSWORD_FORGOT_PER_ADDRESS`, `RATE_LIMIT_PASSWORD_FORGOT_WINDOW_MINUTES` |
| password reset, per client address | reset links that reset nothing | 20 in 15 minutes | `RATE_LIMIT_PASSWORD_RESET_PER_ADDRESS`, `RATE_LIMIT_PASSWORD_RESET_WINDOW_MINUTES` |
| sign-up, per client address | sign-up requests that pass validation (also refused ones, such as a taken email) | 10 in 60 minutes | `RATE_LIMIT_SIGN_UP_PER_ADDRESS`, `RATE_LIMIT_SIGN_UP_WINDOW_MINUTES` |
| refresh, per client address | refreshes that renewed nothing (401) | 60 in 15 minutes | `RATE_LIMIT_REFRESH_PER_ADDRESS`, `RATE_LIMIT_REFRESH_WINDOW_MINUTES` |

- A refused request answers `429` with `Retry-After` (seconds) and `{ "message": "Too many attempts. Try again in N minutes.", "timestamp": ... }`. It is refused before the password is looked at: no scrypt hash, no throwaway check. A known and an unknown email get the same answer.
- Each window is fixed: it starts at its first count and lasts the configured time. A successful login clears the email and address counter. Requests the validators refuse (422) are not counted.
- Every attempt is counted, with one atomic MongoDB update, before it runs; when the count goes over the limit the attempt is refused and its count given back. Simultaneous attempts therefore cannot overshoot the limit.
- The counters are documents of the `ratelimits` collection in this API's database, so they survive restarts and `tsx watch` reloads. A TTL index on `expiresAt` deletes them after their window. Their `_id` is a SHA-256 of the limit name and the lower-cased email and address: no raw email is stored.
- Values must be whole numbers above 0; anything else logs a warning and uses the default.
- The email is counted case-insensitively, like accounts.

## Client address

The limits count by `req.ip`. The API sits behind the Nginx gateway, which sends `X-Forwarded-For: $proxy_add_x_forwarded_for`: what the client sent, followed by the address Nginx saw. Express is set (`trust proxy`, from `@nizar-repo/custom-router/trustProxy`) to trust exactly one hop, and only when the connection comes from an address in `TRUSTED_PROXIES` (default `loopback,172.16.0.0/12`: Docker Desktop delivers the gateway's connections from loopback, Docker on Linux from its bridge networks). Then `req.ip` is the last `X-Forwarded-For` entry, the one the gateway wrote, and anything the client put before it is ignored. A connection from any other address is its own client address and its header is ignored.

In development the API also listens on port 4001 on every interface. A process on the same machine that calls it directly connects from loopback and can set `X-Forwarded-For` to any address; a caller on another machine cannot.

Since P29 the browsers' logins, sign-ups and renewals reach this API through the Next server, which calls it **directly** (`AUTH_API_URL`: `http://localhost:4001/api` in development and the e2e stack, `http://auth:3000/api` in production), never through the gateway again, with `X-Forwarded-For: <browser address>`, a single entry: the last entry of the `X-Forwarded-For` the gateway sent to Next (`apps/client/src/helpers/clientAddress.ts`). The chain:

| | browser -> gateway | gateway -> Next | Next -> auth API | the auth API counts |
| --- | --- | --- | --- | --- |
| development (`pnpm start`) | `https://localhost:3000` | `X-Forwarded-For: <browser's own>, <address Nginx saw>` | from loopback (`TRUSTED_PROXIES` default) | the address Nginx saw |
| e2e stack | `https://localhost:3000` or `:3443` | same | from loopback, `AUTH_API_URL=http://localhost:4001/api` | the address Nginx saw |
| production | the public gateway | same | from the client container on the internal network (172.16.0.0/12 by default; set `TRUSTED_PROXIES` to that network) | the browser's address |

A browser that writes its own `X-Forwarded-For` changes only the entries before the one Nginx adds: the Next server drops them, and so does this API for calls through the gateway (tests: `routes/auth/clientAddress.int.test.ts`, the client's `csrfAndAddress.test.ts` and `session-management.test.ts`). Two browsers therefore no longer share one allowance. On Docker Desktop every browser of the developer's own machine still reaches Nginx from one Docker address, so they share one there (F59). Without a usable address the Next server sends none and this API counts the Next server's own address: stricter, never looser.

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
