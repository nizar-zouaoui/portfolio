# @nizar-repo/notifications

## Title & Description

Dental clinic API that sends emails. Other services queue an email by naming a template, the account it goes to and the template's data; this service stores it in an outbox, reads the account's address from the auth API at send time, builds the email from the template inside one shared layout, and sends it over SMTP with nodemailer, retrying when the SMTP server cannot take it.

Only other services call it, with their service tokens. The Nginx gateway has no route to it, and the SMTP settings live in this service only.

## Features & Capabilities

### Key Features

- Queue (`POST /emails`): only the auth, medical-histories and practices services' tokens; the data is checked against the template's own schema; the same idempotency key from the same service never makes a second email (keys are scoped to the calling service).
- Outbox: one document per email, from queued to sent, failed or skipped; the data (which may hold a one-time link) is removed once the email ends; the record is deleted 30 days later.
- Worker: in the same process; claims emails atomically, so two instances never send the same one; retries with a growing delay; never sends an email after its `notAfter`.
- Recipient: the address is never taken from the caller. The worker asks the auth API (`GET /users/:id/contact`) right before sending; an account that no longer exists means the email is skipped.
- Templates: a typed registry. Every data value is escaped in HTML (the `html` tag), subjects and names are one line (no CR, LF or other control character), no image or remote resource, no tracking. This step registers no template: the first real ones come with the features that send them.
- SMTP: nodemailer with `disableFileAccess`, `disableUrlAccess` and one recipient per message; the local mail catcher (Mailpit) outside production; in production the service does not start without a complete, TLS-protected configuration.

### The life of an email

1. `POST /emails` stores it as `queued` (`attempts: 0`, `nextAttemptAt`: now) and kicks the worker.
2. The worker claims it with one `findOneAndUpdate`: an email that is `queued` and due, or `sending` whose lease has run out (its worker died). The claim sets `sending`, `leaseOwner` (the worker's random id) and `leaseUntil` (now + `EMAIL_LEASE_MS`), and adds one to `attempts`. Every later write is conditional on still holding that claim.
3. The attempt:
   - `notAfter` has passed: `skipped` (`NOT_AFTER_PASSED`), checked before the lookup and again right before sending. Never sent late.
   - The template is not registered: `failed` (`UNKNOWN_TEMPLATE`).
   - The auth API's contact: unknown account `skipped` (`USER_NOT_FOUND`); an unusable address `failed` (`UNUSABLE_ADDRESS`); the auth API cannot answer: retried (`AUTH_API <status or code>`).
   - The send: `sent` with `sentAt` and `messageId`; a permanent SMTP rejection (5xx except 503) `failed` at once; any other failure retried.
4. A retry: back to `queued`, `nextAttemptAt` = now + `EMAIL_RETRY_BASE_DELAY_MS` × 2^(attempts − 1), at most `EMAIL_RETRY_MAX_DELAY_MS`. After `EMAIL_MAX_ATTEMPTS` attempts: `failed`.
5. `sent`, `failed` and `skipped` set `completedAt` and unset `data`, `leaseOwner` and `leaseUntil`. A TTL index deletes the record 30 days after `completedAt`.

`lastError` is a short code (`SMTP ESOCKET ECONNREFUSED`, `SMTP EENVELOPE 550`, `AUTH_API 503`, `USER_NOT_FOUND` ...), never an error message or a server's reply, which may repeat an address.

The worker runs once when kicked and otherwise every `EMAIL_POLL_INTERVAL_MS`. On `SIGINT` or `SIGTERM` it finishes the email it is sending, then the listener and the SMTP transport close. An email left `sending` by a hard kill is claimed again once its lease runs out. The lease (2 minutes) is longer than one attempt can take (auth API 10 s, SMTP connection 10 s, greeting 10 s, idle socket 30 s).

### Templates

`src/templates/registry.ts`. A template is:

- `name`: lower-case letters, digits and hyphens, starting with a letter.
- `dataSchema`: the data's fields with express-validator rules, in the `checkSchema` format, without the `data.` prefix. A field not listed is refused (422 naming `data.<field>`). Values are text, numbers or booleans.
- `texts`: per language (English only for now, A28), `subject(data, context)`, `text(data, context)` and `html(data, context)`. The HTML body is built with the `html` tagged template (`src/templates/safeText.ts`): every interpolated value is escaped, except HTML the tag built itself. `context.link(path, { query, fragment })` builds an absolute link on the site's address (`BASE_URL`). `query` becomes the query string and `fragment` the part after `#`, both as name-value pairs with every name and value percent-encoded (`encodeURIComponent`). One-time tokens go in the fragment: a browser never sends it to a server, so it never reaches a server log or a Referer header. The path must start with one `/` and hold no `?`, `#`, backslash, `.` or `..` segment, and the result must still be under `BASE_URL`, so a link never leaves the site. `context.appName` is the product name (`@nizar-repo/shared-types/brand`).

`renderEmail` (`src/templates/render.ts`) puts the body into the shared layout (`src/templates/layout.ts`: the product name, the body, a footer with the site's address; inline styles only). The subject goes through `headerText`: every run of control characters becomes a space, it is trimmed and cut to 200 characters. The recipient's name (the account's full name, else its username) goes through the same, cut to 100, and is passed to nodemailer as `{ name, address }`, never as a header string.

`registerTemplate(template)` adds one and returns a function that removes it (tests).

**Who may be mailed** (criterion C57). Every template declares `recipient`, enforced by the worker between reading the contact (which now answers `emailConfirmed` and `pendingEmail`) and sending (`addressFor` in `src/worker/index.ts`):

| Policy | Goes to | Otherwise |
| --- | --- | --- |
| `confirmed` (default) | the account's address, only when `emailConfirmed` is exactly `true` | skipped, `lastError: ADDRESS_NOT_CONFIRMED` |
| `any` | the account's address, confirmed or not; the template must state why in `recipientReason` (registration throws without it) | |
| `pending` | the account's `pendingEmail` only | skipped, `lastError: NO_PENDING_ADDRESS` |

**Production templates** (`src/templates/production`, registered when `src/app.ts` is imported; texts in English, one file per template):

| Template | Policy | Data | Sent by |
| --- | --- | --- | --- |
| `email-confirmation` | `any` (its purpose is to confirm that address) | `token` (43 base64url characters), `validHours` (1 to 168) | auth: sign-up, send again, an administrator's change of address |
| `email-change-confirmation` | `pending` | `token`, `validHours` | auth: a change of address asked for, send again |
| `email-change-requested` | `confirmed` (C57: a notice to an address nobody proved is theirs protects nobody, so it is skipped for an unconfirmed one) | `maskedNewEmail` (must contain `*`), `validHours` | auth: a change of address asked for |
| `password-reset` | `any` (receiving it proves the mailbox; C57's second exception) | `token`, `validMinutes` (1 to 1440) | auth: forgot password |
| `password-changed` | `confirmed` | none | auth: after a password reset (which confirms the address first) |
| `booking-confirmed` | `confirmed` | `startsAt`, `timeZone`, optional `doctorName`, `practiceName` | medical-histories: an online booking was made (to the patient) |
| `booking-received` | `confirmed` | `startsAt`, `timeZone`, `patientName` | medical-histories: an online booking was made (to the doctor) |
| `booking-cancelled` | `confirmed` | `startsAt`, `timeZone`, `cancelledBy` (`patient` or `practice`), optional `doctorName`, `practiceName` | medical-histories: an online booking was cancelled by either side (to the patient) |
| `booking-cancelled-by-patient` | `confirmed` | `startsAt`, `timeZone`, `patientName` | medical-histories: the patient cancelled (to the doctor) |
| `booking-moved` | `confirmed` | `startsAt` (the new one), `timeZone`, optional `doctorName`, `practiceName` | medical-histories: the practice moved an online booking (to the patient) |
| `appointment-reminder` | `confirmed` | `startsAt`, `timeZone`, optional `doctorName`, `practiceName` | medical-histories: about 24 hours before a booked appointment (to the patient) |
| `doctor-application-approved` | `confirmed` | none | practices: an administrator approved a doctor application and the role was granted (to the applicant) |
| `doctor-application-refused` | `confirmed` | none (never the administrator's reason) | practices: an administrator refused a doctor application (to the applicant) |
| `account-linked` | `confirmed` | optional `practiceName` | medical-histories: a practice linked the account to a patient record (to the linked account) |

**Booking emails** (email step 4, `src/templates/production/appointmentFields.ts`). `startsAt` is an instant in UTC (`2026-12-02T09:30:00.000Z`, a real date, checked) and `timeZone` an IANA zone of the platform's list (`Intl.supportedValuesOf("timeZone")`, as the medical-histories API checks the practice's zone; `+01:00`, an unknown zone or markup are refused). The template formats the time, so the wording is in one place: `Wednesday 2 December 2026 at 10:30 (Africa/Tunis time, GMT+1)`, the local date and a 24-hour time in the practice's zone, the zone named and its offset at that instant (the hour a clock repeats when daylight saving ends is never ambiguous). The patient's emails link to `/appointments`, the doctor's to `/dashboard/online-bookings`; no token, no act, price, note, phone number or anything clinical. `patientName` is the name given at booking (1 to 200 characters, escaped in HTML). The four patient emails take optional `doctorName` and `practiceName` (one line, no control character, 1 to 120 characters, escaped in HTML), read by the medical-histories API from the practices API; the sentences say "with <doctor> at <practice>" with only the names given ("Your appointment with Dr. Amira Ben Salah at Clinique du Lac is booked for ...", or "Your appointment is booked for ..." with none). The doctor's emails take neither.

**Account notices** (email step 5, `src/templates/production/accountFields.ts`): no token and no text anyone typed. `doctor-application-approved` links to `/dashboard`, `doctor-application-refused` to `/application` (the page that shows the applicant what there is to see), `account-linked` to `/appointments`, where "Remove my connection to this practice" is (under an appointment the practice entered). The practices API queues the first two in the background after the decision (key `doctor-application:<application id>:approved` or `:rejected`, to the applicant's account); the medical-histories API queues the third after the write that made the link (key `account-linked:<history id>:<account id>:<link time in ms>`), with the practice's name from the practices API when it can be read.

The links are `/confirm-email#token=...` and, for the reset, `/reset-password#token=...` (`link` with the fragment option). Only `email-confirmation` and `password-reset` may reach an address that is not confirmed (a test holds the list). The reset email says the link works once, for how many minutes, and that the reader can ignore it and the password stays as it is; the `password-changed` notice says every device was signed out and points to `/forgot-password` (no token) if it was not the reader. The page they open confirms nothing by itself: the reader presses "Confirm this email address", and the emails say so. Each email says how long its link works and that the reader can ignore it if they did not ask for it; the confirmation email also says to confirm only if the reader created the account.

## Endpoint (Base URL `/api/v1/notifications`)

### `POST /emails`

Requires a service token (`createServiceToken`) of `auth`, `medical-histories` or `practices` carrying `WRITE_ALL` on `EMAILS`. No role holds that privilege; `requireService` refuses every other token, GOD and other services included (403 `Only a service may call this route`). Without a valid token: 401.

Body:

| Field | Rule |
| --- | --- |
| `template` | a registered template's name (422 `Unknown template`) |
| `to` | `{ userId }` and nothing else: a 24-hex account id. Never an address. |
| `data` | an object checked against the template's `dataSchema`; only its fields are stored |
| `idempotencyKey` | 1 to 200 letters, digits or `. _ : -`. Scoped to the calling service: the same key from another service is another email, so no service can suppress or collide with another's. Name the purpose in it, for example `confirm:<userId>:<n>`. |
| `notAfter` | optional ISO 8601 date and time; the email is skipped when it could not be sent by then |

Answer (no data): `{ id, template, status, idempotencyKey, createdAt }`, **201** for a new email, **200** with that service's existing email when the same service used the key before (whatever the repeat asked for; nothing new is queued, the worker is not kicked). The unique index `one_email_per_service_and_idempotency_key` on `{ requestedBy, idempotencyKey }` decides between simultaneous requests; `requestedBy` is the service named in the verified token, never a field of the body. Once the record has expired (30 days after the email ended) the key can be used again.

Errors: JSON `{ message, timestamp, fields? }`; 422 names each field; 400 malformed JSON; 413 a body over 32 kB.

## The client for other services

The client and the contract live in [`@nizar-repo/notifications-sdk`](../../../packages/SDK/notifications-sdk/README.md), beside the other API clients; no service depends on this service's package, and this service imports the contract (caller names, statuses, body and answer types, the idempotency-key pattern) from the SDK. A service adds `"@nizar-repo/notifications-sdk": "workspace:*"` and calls:

```ts
import { queueEmail } from "@nizar-repo/notifications-sdk";

await queueEmail("auth", { template, to: { userId }, data, idempotencyKey });
```

It mints a 60-second service token for the calling service with only `WRITE_ALL` on `EMAILS`, right before the call, and gives up after 5 seconds. It resolves with the queued email (201 or 200) and rejects with a `QueueEmailError` (`status`, or none when the API could not be reached). Queueing again with the same idempotency key is always safe. Address: outside production `http://localhost:4008/api/v1/notifications` (never the gateway), in production `http://notifications:3000/api/v1/notifications`. The auth API (links and notices), the medical-histories API (booking emails, reminders, the account-linked notice) and the practices API (the doctor application decisions) call it; `src/sdk.int.test.ts` runs it against this API.

## Call to the auth API

`src/services/authApi.ts`: `GET /users/:id/contact` with a 60-second token `createServiceToken("notifications", [READ_ALL on USER_CONTACTS])`. The address is chosen as the practices API chooses it: outside production through the gateway on `https://localhost:3000/api/v1/auth` (its development certificate is not checked), in production `http://auth:3000/api/v1/auth`. Timeout 10 s. Only the route's own 404 (`User Not Found!`) means the account does not exist.

## Environment Variables

| Variable | Required | Purpose | Default |
| --- | --- | --- | --- |
| `DATABASE_URI` | yes | MongoDB connection URI | `.env.example`: `mongodb://127.0.0.1:27017/portfolio-notifications?authSource=admin` |
| `DATABASE_USER`, `DATABASE_PASSWORD` | yes | MongoDB credentials (root `.env`) | |
| `PORT` | optional | listen port | `4008` |
| `JWT_SECRET_KEY` (and `JWT_ISSUER`, `JWT_AUDIENCE`) | yes | verifies service tokens and signs this API's own (root `.env`) | |
| `BASE_URL` | yes in production (`https:` only) | the site's address, the base of every link in an email (root `.env`) | `https://localhost:3000/` |
| `SMTP_HOST` | yes in production | SMTP server | `127.0.0.1` |
| `SMTP_PORT` | optional | SMTP port | `1025`; `465` with `SMTP_TLS=tls` |
| `SMTP_USER`, `SMTP_PASSWORD` | yes in production | SMTP login, both or neither | none (the mail catcher takes none) |
| `SMTP_TLS` | optional | `off` (STARTTLS ignored; refused in production), `starttls` (required, the send fails without it), `tls` (from the first byte). Certificates are always checked, TLS 1.2 at least. | `off`; `starttls` in production |
| `SMTP_FROM` | yes in production | the From address, one line | `Dentini <no-reply@dentini.localhost>` |
| `EMAIL_POLL_INTERVAL_MS` | optional | how often the worker looks for due emails | `15000` |
| `EMAIL_MAX_ATTEMPTS` | optional | attempts before an email fails | `6` |
| `EMAIL_RETRY_BASE_DELAY_MS` | optional | delay before the second attempt, doubled each time | `30000` |
| `EMAIL_RETRY_MAX_DELAY_MS` | optional | longest delay between attempts | `1800000` |
| `EMAIL_LEASE_MS` | optional | how long a claim holds an email | `120000` |

With `NODE_ENV=production` the API does not start (it never connects or listens, exit code 1) unless `SMTP_HOST`, `SMTP_FROM`, `SMTP_USER`, `SMTP_PASSWORD` and `BASE_URL` are set, `BASE_URL` is an `https:` address (the links carry one-time tokens) and `SMTP_TLS` is not `off`; the message names every missing setting and never a value. Blank variables count as unset. Connection, greeting and socket timeouts: 10 s, 10 s, 30 s.

Outside production the defaults send to the local mail catcher of `dev-env/docker-compose.yml` (Mailpit: SMTP `127.0.0.1:1025`, web `http://127.0.0.1:8025`), so `pnpm start` needs nothing more than `make compose-dev` (or `docker compose -f dev-env/docker-compose.yml up -d`).

## Available Scripts

| Script | Command | What it does |
| --- | --- | --- |
| `start` | `tsx watch --env-file-if-exists=.env src/index.ts` | checks the configuration, connects, builds the outbox's indexes, starts the worker, then listens; hot reload |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |
| `test` | `vitest run` | unit and integration tests (integration needs `pnpm test:db:up`: the test database and the test mail catcher) |

## Tests

The integration tests (`*.int.test.ts`) use the test database (127.0.0.1:27018) and send real mail to the test Mailpit (SMTP 127.0.0.1:1026), reading it back through its HTTP API (127.0.0.1:8026). Each test addresses its mail to a recipient of its own and deletes only that recipient's messages afterwards (`src/test/helpers.ts`), so tests never see or remove each other's mail. Unreachable SMTP is a closed local port. Templates are registered by the tests themselves. No test starts the worker's loop except the loop's own tests.

## Start-up

`src/start.ts`: `loadConfig` (refuses an incomplete production configuration), connect, `Emails.init()` (one email per service and idempotency key, the claim's index, the 30-day TTL), start the worker, listen. Any failure: logged, disconnected, exit code 1, never listening.

## Infrastructure & Deployment

- Port 4008, database `portfolio-notifications`; joins `pnpm start` through its `start` script.
- No Nginx route (`src/gateway.test.ts` checks `nginx/`): reachable only by the other services.

## Documentation Links

- APIs workspace index: [../README.md](../README.md)
- The contact route: [../auth/README.md](../auth/README.md)
- Service tokens: [../../../packages/node/route-protection/README.md](../../../packages/node/route-protection/README.md)
- Mail catcher: [../../../dev-env/README.md](../../../dev-env/README.md)
