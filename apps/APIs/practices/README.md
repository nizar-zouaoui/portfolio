# @nizar-repo/practices

## Title & Description

Dental clinic API for practices: the practice a doctor account belongs to (its name, address, phone number and status), each member's own practice, the administrators' list and suspension, and doctor applications (a dentist applies; an administrator approves, which creates the practice and makes the dentist its doctor, or rejects with a reason).

## Features & Capabilities

### Core Purpose

A practice owns clinical data; each doctor account belongs to one practice (`practiceId` on the account in the auth API, copied into every access token). This service holds the practices themselves and the doctor applications that create them. Each doctor also keeps a public profile here, which patients find through the public doctor search (no token).

### Key Features

- Own practice: a member reads and edits its practice; the practice id comes from the access token only, never from the request, so a member of one practice cannot reach another.
- Administration: a paginated list of every practice, one practice by id, and suspending or reactivating a practice.
- Slugs: every practice has a unique, lower-case, URL-safe slug derived from its name when it is created (`smile-street`, then `smile-street-2` on collision). A rename keeps the slug.
- Doctor applications: any signed-in account applies, one pending application at a time (practice name, address, phone, licence number); administrators list, read, approve and reject. Approval creates the practice with the application's own id (never two practices for one application) and asks the auth API, with a 60-second service token, to make the applicant a DOCTOR of it.
- Doctor profiles: each doctor writes its own public profile (display name, title, specialities, languages, bio) and chooses whether it is listed in the public doctor search; the account and the practice come from the token only.
- Public doctor search (no token): listed doctors whose practice is ACTIVE right now, with public fields only.
- First practice at start-up: when the `practices` collection is empty, the API creates the first practice with the fixed id `FIRST_PRACTICE_ID` before it listens.

### User Flows / Primary Endpoints

- Primary business entity:
  - `Practice` with `name`, `slug`, `address { street, postalCode, city, country }`, `phoneNumber`, `status` and timestamps.
  - `DoctorProfile` (collection `doctorprofiles`) with `userId` (unique), `practiceId`, `slug` (unique), `displayName`, `title`, `specialities`, `languages`, `bio`, `isListed` and timestamps.
  - `DoctorApplication` (collection `doctorapplications`) with `userId`, `applicantEmail`, `status` (`PENDING`, `APPROVED`, `REJECTED`), `practiceName`, `address { street, postalCode, city, country }`, `phoneNumber`, `licenceNumber`, `rejectionReason`, `decidedBy`, `decidedAt`, `practiceId`, `roleGranted` and timestamps.
- Primary endpoints:
  - `GET /practices/mine`, `PATCH /practices/mine` (the caller's own practice)
  - `GET /practices` (paginated list, administrators)
  - `GET /practices/:id` (one practice, administrators)
  - `PATCH /practices/:id/status` (suspend or reactivate, administrators)
  - `POST /applications`, `GET /applications/mine` (the applicant)
  - `GET /applications`, `GET /applications/:id`, `POST /applications/:id/approve`, `POST /applications/:id/reject` (administrators)
  - `GET /doctor-profiles/mine`, `PUT /doctor-profiles/mine` (the doctor's own profile)
  - `GET /public/doctors`, `GET /public/doctors/:slug` (public, no token)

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
- `@nizar-repo/auth-types` -> [../../../packages/node/api-types/auth-types/README.md](../../../packages/node/api-types/auth-types/README.md) (`RESOURCE.PRACTICES`, `DOCTOR_APPLICATIONS`, `PRACTICE_MEMBERSHIPS`)
- `@nizar-repo/logger` -> [../../../packages/node/logger](../../../packages/node/logger)
- `@nizar-repo/notifications-sdk` -> [../../../packages/SDK/notifications-sdk/README.md](../../../packages/SDK/notifications-sdk/README.md) (the decision emails)

Emails (email step 5, `src/services/doctorApplications/emails.ts`): an approval and a refusal each queue one email to the applicant's account through the notifications API (`doctor-application-approved`, `doctor-application-refused`, no data, never the administrator's reason), in the background and never awaited, so a notifications API that is down or slow never fails or delays the decision. The approval email is queued by the one call whose conditional write turns `roleGranted` on (the dashboard works from that moment), the refusal email by the call whose conditional update turned PENDING into REJECTED; a repeat or a race lost queues nothing. Keys: `doctor-application:<application id>:approved` and `:rejected`.

Called by another service: the medical-histories API's booking emails job reads `GET /practices/:id/email-details` (see Routes).

One call to another service: approving a doctor application calls the auth API's `POST /users/:id/practice-membership` (`src/services/authApi.ts`). The token is minted with `createServiceToken("practices", [WRITE_ALL on PRACTICE_MEMBERSHIPS])` right before the call (60 seconds, no practice). The address is chosen as `@nizar-repo/server-sdk` chooses it for the patients API's call to the medical-histories API, with no variable: outside production `https://localhost:3000/api/v1/auth` through the gateway (its development certificate is not checked), in production `http://auth:3000/api/v1/auth`. The request uses Node's own `http`/`https` (`src/helpers/httpJson.ts`, no dependency) and gives up after 10 seconds.

## Environment Variables

| Variable            | Required                   | Purpose                                                       | Format / Example                                                 |
| ------------------- | -------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------- |
| `DATABASE_URI`      | yes                        | MongoDB connection URI                                        | `mongodb://127.0.0.1:27017/portfolio-practices?authSource=admin` |
| `DATABASE_USER`     | yes                        | MongoDB user used in connect options                          | `root`                                                           |
| `DATABASE_PASSWORD` | yes                        | MongoDB password used in connect options                      | `password`                                                       |
| `PORT`              | optional                   | service listen port (defaults `4007`, project example `4007`) | `4007`                                                           |
| `JWT_SECRET_KEY`    | yes (via route-protection) | validates bearer token on protected routes                    | secure string                                                    |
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
| `POST /applications` | a valid token (any account) | 409 when in a practice | yes when in no practice | yes |
| `GET /applications/mine` | a valid token (any account) | yes | yes | yes |
| `GET /applications` | `READ_ALL` on `DOCTOR_APPLICATIONS` | yes | 403 | 403 |
| `GET /applications/:id` | `READ_ALL` on `DOCTOR_APPLICATIONS` | yes | 403 | 403 |
| `POST /applications/:id/approve` | `WRITE_ALL` on `DOCTOR_APPLICATIONS` | yes | 403 | 403 |
| `POST /applications/:id/reject` | `WRITE_ALL` on `DOCTOR_APPLICATIONS` | yes | 403 | 403 |
| `GET /doctor-profiles/mine` | `READ` on `PRACTICES`, then a practice in the token | yes, in a practice | yes | 403 |
| `PUT /doctor-profiles/mine` | `WRITE` on `PRACTICES`, then a practice in the token | yes, in a practice | yes | 403 |
| `GET /public/doctors` | nothing (public) | yes | yes | yes |
| `GET /public/doctors/:slug` | nothing (public) | yes | yes | yes |

`GET /public/doctors-by-id?ids=a,b,c` (public, build step 5b): the visible doctors among 1 to 20 comma-separated doctor (account) ids, in the order asked, in the same public shape; the others are left out; anything else in `ids` is a 422 naming `ids`. Not `/public/doctors/by-id`, which could be a doctor's slug. Rate-limited with the other public routes at the gateway.

`GET /practices/:id/email-details?doctorId=<account id>` (email step 4, service route): `protectRoute(READ_ALL, PRACTICE_EMAIL_DETAILS)` then `requireService("medical-histories")`; no role holds the privilege, and GOD, user tokens and every other service get 403. It answers `{ practiceName, doctorName }` and nothing else: the practice's name, and the doctor's name as its public profile shows it (the title, when set, then the display name, like the client's doctor pages; listed or not), only when that profile is in this practice; `null` for a name it does not have. 404 for an unknown practice, 422 for a malformed id. It is reachable through the gateway like the auth API's service routes, protected by the service token.

Every route except the public routes (`/public/doctors`, `/public/doctors/:slug`, `/public/doctors-by-id`) needs a valid token (401 otherwise). There is no practice create route; a practice other than the first is created only by approving an application.

- `GET /practices/mine`: the practice whose id is the token's `practiceId`. 404 `Practice not found` when the token has no `practiceId` (or one that is not an id) or that practice does not exist. A suspended practice is shown to its member with `status: "SUSPENDED"`.
- `PATCH /practices/mine` (200, body `"OK"`): writes only `name` (text, trimmed, 1 to 100 characters), `phoneNumber` (digits, spaces and `+ ( ) - .`, 3 to 30 characters) and `address.street`, `address.postalCode`, `address.city`, `address.country` (text, at most 200 characters each). An empty `phoneNumber` or address part removes it; an address part not sent stays as it is. Everything else is ignored, in particular `slug`, `status`, `_id` and timestamps; the slug does not change with the name. Invalid fields: 422 naming each one. 404 as above.
- `GET /practices` query: `page` (1 to 10000), `limit` (1 to 100), `sort-field` (`name`, `slug`, `status`, `createdAt`, `updatedAt`; default `createdAt`), `sort-direction` (`asc`/`desc`, default `desc`), `keyword` (literal, case-insensitive substring of name, slug or city). Anything else is a 422 naming the parameter. The answer always has `items`, `totalCount`, `totalPages`, `currentPage`, `hasNextPage`, `hasPreviousPage`.
- `GET /practices/:id`: the practice; 404 `Practice not found`; 422 naming `id` when it is not an id.
- `PATCH /practices/:id/status` (200, `"OK"`): body `{ status: "ACTIVE" | "SUSPENDED" }`, nothing else is written; 422 naming `status` for anything else; 404 for an unknown id; 422 naming `id` for a bad id. It also switches the practice's online booking off or back on in the medical-histories API (build step 5a), see below.

### Suspension and online booking (build step 5a)

`PATCH /practices/:id/status` (`services/practices.updatePracticeStatus`):

1. One write sets `status`, `statusChangedAt` (now) and `onlineBookingSynced: false`. From here the status change stands whatever happens next.
2. `services/medicalHistoriesApi.setBookingSuspension` mints a 60-second service token (`service:practices`, only `WRITE_ALL` on `BOOKING_SUSPENSIONS`, `practiceId` = this practice) and POSTs `{ suspended, changedAt }` to the medical-histories API's `POST /booking-settings/suspension`, reached like the auth API (gateway `https://localhost:3000` outside production, certificate not checked; `http://medical-histories:3000` in production), timeout 10 s. That API applies a change only when it is not older than the one it has, so calls arriving out of order end with the latest change.
3. On a 200, `onlineBookingSynced: true`, only while `statusChangedAt` is still the one sent.

If the call fails (network error, timeout, any other status): **502** `The practice status was changed, but online booking could not be updated; retry`. The practice keeps its new status and `onlineBookingSynced: false`; the dashboard's All practices list shows "Online booking not updated" and a Retry button, which sends the same status again. Repeating the same status change always repeats the call. A practice whose status was never changed through the route has no `onlineBookingSynced` (no call was ever needed).
- Errors: JSON `{ message, timestamp, fields? }`; 401, 403, 404 (unknown route or practice), 422 (invalid input), 400 (malformed JSON), 500 (server fault, no details).

### Doctor applications

The applicant routes use `authenticate()` only (no privilege, no `requirePractice`): the applicant is a USER with no practice yet. The account, its email and its practice come from the token. A service token (subject `service:<name>`) gets 403 `Only an account can apply` and an empty `mine`.

- `POST /applications` (201, the new application) needs a confirmed email address (A32): `requireConfirmedEmail()` reads the token's `emailConfirmed` claim and answers 403 `EMAIL_NOT_CONFIRMED_MESSAGE` before the body is checked. `practiceName` (text, trimmed, 1 to 100), `address` (an object: `city` text 1 to 200, required; `street`, `postalCode`, `country` text up to 200, optional, empty ones dropped), `phoneNumber` (the practice rule above, required), `licenceNumber` (text, trimmed, 1 to 100). Anything else (`userId`, `status`, `practiceId`, `roleGranted`, ...) is ignored. Refusals, all 409: `Your account already belongs to a practice` (the token has a `practiceId`), `Your application has already been approved` (the caller has an APPROVED application), `You already have a pending application` (enforced by the partial unique index `one_pending_application_per_account` on `userId` where `status` is `PENDING`, so two concurrent submits make exactly one). After a rejection the account may apply again.
- `GET /applications/mine` (200): the caller's applications, newest first; never another account's, whatever the query says.
- `GET /applications` (200): the pagination contract above plus an optional `status` (`PENDING`, `APPROVED`, `REJECTED`, exact case; 422 naming `status` otherwise). `sort-field`: `createdAt` (default), `updatedAt`, `status`, `practiceName`, `applicantEmail`, `decidedAt`. `keyword` searches practice name, applicant email, city and licence number.
- `GET /applications/:id` (200): the application; 404 `Application not found`; 422 naming `id`.
- `POST /applications/:id/reject` (200, the rejected application): `reason` (text, trimmed, 1 to 1000), required (422 naming `reason`). Only from PENDING (409 `Only a pending application can be rejected`); sets `REJECTED`, `rejectionReason`, `decidedBy` (the administrator's user id) and `decidedAt`.
- `POST /applications/:id/approve` (200, the approved application), no body:
  1. PENDING is claimed with one conditional update (`status: PENDING` to `APPROVED`, `practiceId` = the application's own id, `decidedBy`, `decidedAt`, `roleGranted: false`). A caller whose claim lost the race re-reads the application: REJECTED meanwhile is a 409, APPROVED goes on.
  2. The practice is created from the application (name, address, phone; slug from the name) with `_id` = the application's id, unless it exists. A duplicate `_id` from a concurrent approve means it exists. So one application never makes two practices, without a transaction (the database is a standalone MongoDB). A failure here: 503 `The application is approved, but its practice could not be created; retry`.
  3. The auth API makes the applicant a DOCTOR of the practice (see Internal Dependencies). A failure, a refusal or a timeout: 502 `The application is approved, but the role could not be granted; retry`; the application stays APPROVED with `roleGranted: false`.
  4. `roleGranted: true`.

  Approving again redoes only what is missing (the first `decidedBy` and `decidedAt` stay); a fully approved application (`roleGranted: true`) is answered as it is, with nothing done. A REJECTED application: 409 `A rejected application cannot be approved`.

An applicant reads its applications through `mine` only. `GET /applications/:id` is for administrators, so anyone else gets 403 there, even for an application of its own.

### Doctor profiles

`protectRoute` (READ or WRITE on `PRACTICES`, as the Practice page), then `requirePractice()` (403 `No practice` for a token without one, or on `PUT` with a `practiceId` that is not an id). The profile is always the caller's own: it is found by the token's `userId`, and `practiceId` is written from the token; no id is ever read from the path, the query or the body.

- `GET /doctor-profiles/mine` (200): the caller's profile `{ _id, userId, practiceId, slug, displayName, title?, specialities, languages, bio?, isListed, createdAt, updatedAt, __v }`; 404 `Doctor profile not found` before the first save.
- `PUT /doctor-profiles/mine`: creates the profile (201) or updates it (200); answers the profile as above.
  - `displayName`: required text, trimmed, 1 to 100.
  - `title`: optional text, trimmed, at most 20; `""` removes it.
  - `specialities`, `languages`: optional lists of texts. Each entry is trimmed, empty entries are dropped and duplicates removed ignoring case (the first spelling stays); then at most 10 entries of at most 50 characters each. A list that is sent replaces the stored one.
  - `bio`: optional plain text, trimmed, at most 2000; `""` removes it.
  - `isListed`: optional `true` or `false` (a JSON boolean; `"true"` is a 422). `true` is refused with **422** `Your practice is not active, so your profile cannot be listed in the doctor search` (`fields: [{ path: "isListed" }]`) when the caller's practice does not exist or is not `ACTIVE`; nothing is written then. `false` is always accepted.
  - A field not sent keeps its value (or its default on the first save: empty lists, not listed). Anything else in the body (`slug`, `userId`, `practiceId`, `_id`, timestamps, unknown fields) is ignored.
  - `slug`: derived from the display name when the profile is created (the practices' slug rules: `amira-ben-salah`, then `amira-ben-salah-2` on collision; `doctor` for a name without Latin letters or digits) and never changed, also when the name changes.
  - The practice follows the token: a doctor moved to another practice moves its profile on its next save.
  - Concurrency: a unique index on `userId` (`one_profile_per_account`) lets one of two simultaneous first saves insert; the other turns into an update of that profile (no duplicate, no 500). A slug taken meanwhile is retried with the next free one (up to 5 times).

### Public doctor search (no token)

These two routes are in their own router file (`src/routes/publicDoctors`), use no `protectRoute`, `authenticate` or `requirePractice`, and ignore any `Authorization` header. The gateway rate-limits `/api/v1/practices/public` per client address (10 requests per second, bursts of 40, then 429; see the Nginx README).

**Visibility**, decided on every request: the profile has `isListed: true` **and** its practice exists and has `status: "ACTIVE"` now (a `$lookup` on `practices` at read time, not a copied flag). Suspending a practice hides all its doctors from both routes at once; reactivating it shows them again.

**Public shape**, built by an explicit `$project` allow-list (nothing is deleted afterwards): `{ doctorId, slug, displayName, title?, specialities, languages, bio?, practice: { name, slug, city?, street?, postalCode?, country?, phoneNumber? } }`. `doctorId` is the doctor's account id (the profile's `userId`, build step 5a): the key of its booking information and free slots in the medical-histories API (`GET /api/v1/medical-histories/public/doctors/:doctorId/...`); nothing else of the account is public. A missing value is left out, never `null`. Never `_id`, `userId` under its own name, `practiceId`, `isListed`, the practice's id or status, emails or timestamps.

- `GET /public/doctors` (200): `{ items, totalCount, totalPages, currentPage, hasNextPage, hasPreviousPage }` of public doctors.
  - `city`: substring of the practice's city; `q`: substring of the display name, of a speciality or of the practice's name; `speciality`: one whole speciality. All case-insensitive, trimmed (blank means no filter), literal (regular expression characters escaped), at most 100 characters each, one value each.
  - `page` 1 to 10000 (default 1), `limit` 1 to 50 (default 10).
  - Anything else in these parameters (out of range, not a whole number, a text over 100, a repeated or object value) is a 422 naming the parameter. Other parameters are ignored.
  - Order: display name ascending, ignoring case (collation `en`, strength 2), then id, so pages never overlap and the order is stable.
- `GET /public/doctors/:slug` (200): one public doctor. Anything not visible (unknown, not listed, practice suspended or missing, or a slug that is not slug-shaped or longer than 80) is the same 404 `Doctor not found`, which does not tell whether a hidden profile exists.

## Start-up

`src/start.ts`: connect, then `ensureFirstPractice()` (`src/helpers/ensureFirstPractice.ts`), then build the doctor applications' indexes (the one-pending-per-account index) and the doctor profiles' indexes (one profile per account, unique slug), then listen. If either step fails, the API logs the error, disconnects, sets exit code 1 and never listens.

`ensureFirstPractice()` builds the collection's indexes (the unique slug index), then, only when the `practices` collection is empty, creates `{ _id: FIRST_PRACTICE_ID, name: "First practice", slug: "first-practice", status: "ACTIVE" }`. Once any practice exists it does nothing, so a renamed first practice stays renamed. Two instances starting together may both find the collection empty; only one insert of the fixed id succeeds and the other's duplicate-id error is treated as done.

## Infrastructure & Deployment

- Default runtime with `.env.example` is `PORT=4007`, database `portfolio-practices`.
- Nginx proxy: `/api/v1/practices` -> `http://host.docker.internal:4007`; `/api/v1/practices/public` the same, rate limited per address.

Related infrastructure docs:

- Nginx proxy and TLS: [../../../nginx/README.md](../../../nginx/README.md)
- Docker image definitions: [../../../dockerfiles/README.md](../../../dockerfiles/README.md)
- Local compose environment: [../../../dev-env/README.md](../../../dev-env/README.md)

## Documentation Links

- APIs workspace index: [../README.md](../README.md)
- Root monorepo guide: [../../../README.md](../../../README.md)
- SDK consumers: [../../../packages/SDK/practices-sdk/README.md](../../../packages/SDK/practices-sdk/README.md), [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md)
- Practice membership on the account: [../auth/README.md](../auth/README.md)
