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
  - Acts: `GET/POST/PATCH/DELETE /acts/*` (`DELETE` archives), `POST /acts/:id/restore`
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
| `JWT_ISSUER`        | optional                   | issuer claim                                                  | `medical-app`                                                            |
| `CORS_ORIGINS`      | optional                   | browser origins allowed by CORS (comma-separated); default: the origin of `BASE_URL`, else `https://localhost:3000` | `https://localhost:3000` |
| `TRUSTED_PROXIES`   | optional                   | addresses trusted to set `X-Forwarded-For` (the gateway); default `loopback,172.16.0.0/12` | `loopback,172.16.0.0/12` |
| `JWT_AUDIENCE`      | optional                   | audience claim                                                | `medical-app-users`                                                      |
| `REMINDER_HOURS_BEFORE` | optional | hours before the start the reminder goes out (1 to 168) | `24` |
| `BOOKING_EMAILS_POLL_INTERVAL_MS` | optional | the booking emails job runs at least this often | `60000` |
| `BOOKING_EMAILS_RETRY_BASE_DELAY_MS`, `BOOKING_EMAILS_RETRY_MAX_DELAY_MS` | optional | delay after a failed queueing (doubled each time) and its maximum | `60000`, `3600000` |
| `BOOKING_EMAILS_LEASE_MS` | optional | how long one instance holds an appointment | `120000` |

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
| `DELETE /acts/:id` (archives) | `DELETE` on `ACTS` | yes | yes | 403 |
| `POST /acts/:id/restore` | `WRITE` on `ACTS` | yes | yes | 403 |
| `GET /medical-histories/:id` | `READ` on `MEDICAL_HISTORIES` | yes | yes | 403 |
| `POST /medical-histories` | `WRITE` on `MEDICAL_HISTORIES` (also the patients service token, which carries the practice of the user it acts for) | yes | yes | 403 |
| `DELETE /medical-histories/:id` | `DELETE` on `MEDICAL_HISTORIES` | yes | yes | 403 |
| `DELETE /medical-histories/:id/link` | `WRITE` on `MEDICAL_HISTORIES`; an account, never a service token | yes | yes | 403 |
| `GET /appointments/:id` | `READ` on `APPOINTMENTS` | yes | yes | 403 |
| `POST /appointments/:medicalHistoryId` | `WRITE` on `APPOINTMENTS` | yes | yes | 403 |
| `POST /appointments/:id/link` | `WRITE` on `MEDICAL_HISTORIES` and `WRITE` on `APPOINTMENTS`; an account, never a service token | yes | yes | 403 |
| `PATCH /appointments/:id` | `WRITE` on `APPOINTMENTS` | yes | yes | 403 |
| `DELETE /appointments/:id` | `DELETE` on `APPOINTMENTS` | yes | yes | 403 |
| `GET /booking-settings` | `READ` on `AVAILABILITY` | yes | yes | 403 |
| `PUT /booking-settings` | `WRITE` on `AVAILABILITY` | yes | yes | 403 |
| `POST /booking-settings/suspension` | `WRITE_ALL` on `BOOKING_SUSPENSIONS`, then `requireService("practices")` (the practices API's own service token only) | 403 | 403 | 403 |
| `GET /availability/mine` | `READ` on `AVAILABILITY` | yes | yes | 403 |
| `PUT /availability/mine` | `WRITE` on `AVAILABILITY` | yes | yes | 403 |
| `GET /availability/mine/exceptions` | `READ` on `AVAILABILITY` | yes | yes | 403 |
| `POST /availability/mine/exceptions` | `WRITE` on `AVAILABILITY` | yes | yes | 403 |
| `DELETE /availability/mine/exceptions/:id` | `WRITE` on `AVAILABILITY` | yes | yes | 403 |
| `GET /public/doctors/:doctorId/booking-info` | nothing: public, no token | - | - | - |
| `GET /public/doctors/:doctorId/slots` | nothing: public, no token | - | - | - |

- Acts: `name` (unique within the practice: two practices may both have "Scaling"), `price` (number >= 0, a numeric string is accepted), `description`, `durationMinutes` (whole minutes 5 to 480 in steps of 5, a JSON number or digits; **required on create**, 422 naming `durationMinutes` otherwise; optional on update; an act stored without one reads as 30) and `bookableOnline` (JSON boolean; optional, default false). The duration decides how long an appointment for the act lasts and the step between the start times patients are offered (slot length per act, D45). `practiceId` in a body is ignored on every route.
- Appointments: `startsAt` (date), `endsAt` (date, strictly after `startsAt`; optional, default `startsAt` + 30 minutes on create), `status` (`BOOKED`, `CANCELLED`, `COMPLETED`, `NO_SHOW`; optional, default on create `BOOKED` for a start in the future, else `COMPLETED`), `paymentStatus` (`PENDING`, `PAID`, `FREE`), `confirmedPrice` (number >= 0), `acts` (non-empty array of `{ id, teeth? }`, each `id` one id string of an existing act), `notes` (optional). `medicalHistoryId` is taken from the path of `POST /appointments/:medicalHistoryId`, `source` is always `PRACTICE` on these routes, `practiceId` is the caller's and `doctorId` is the caller's account id (the token's `userId`); none is ever read from the body, and `doctorId` never changes on `PATCH`. Appointments created before build step 5a have no `doctorId`. `date` was replaced by `startsAt` and `endsAt`: a body that sends it is a 422 naming `date`. On `PATCH`, every field is optional; a new `startsAt` without `endsAt` keeps the appointment's duration, and an `endsAt` alone must be after the stored start (422 naming `endsAt`).
- Answers (`GET /appointments/:id`, the items of `GET /medical-histories/:id`) carry `_id`, `medicalHistoryId`, `practiceId`, `doctorId` (when set), `startsAt`, `endsAt`, `status`, `source`, `acts`, `notes`, `confirmedPrice`, `paymentStatus`, `createdAt`, `updatedAt`; each act entry stores the `name` and `price` it was put on the appointment with (build step 6b), and every answer shows those stored values; in the list, each act is also merged with the act of the same practice (`description`, `archived`, ...), the stored name and price winning; only a legacy entry without stored values shows the act's current ones (also in `GET /appointments/:id`); an act id of another practice is never joined (the entry keeps only what it stores).
- `POST /medical-histories` takes no field (a body is ignored) and answers the new id. `DELETE /medical-histories/:id` removes an empty, unlinked medical history only (the clean-up of a history left by a failed patient creation): 409 `This medical history has appointments, so it cannot be removed. Archive the patient instead.` when any appointment (any source) points to it, 409 `This medical history is linked to an online account, so it cannot be removed. Archive the patient instead.` when it is linked; 404 as before. No code of the repo calls it.
- `POST /appointments/:medicalHistoryId` answers 404 when the medical history does not exist in the caller's practice; an act that is not one of the practice's is a 422 "Act not found" naming `acts[n].id` (also on `PATCH`).
- `GET /acts` and `GET /medical-histories/:id` take `page` (1 to 10000), `limit` (1 to 100), `sort-field` (acts: `name`, `price`, `description`, `createdAt`, `updatedAt`; appointments: `startsAt` (the default, newest first), `endsAt`, `status`, `confirmedPrice`, `paymentStatus`, `createdAt`, `updatedAt`), `sort-direction`, and for acts `keyword` (literal, case-insensitive, in name or description). The answer always has `items`, `totalCount`, `totalPages`, `currentPage`, `hasNextPage`, `hasPreviousPage` (zeros when empty). `GET /medical-histories/:id` answers 404 for an unknown medical history.
- Errors: JSON `{ message, timestamp, fields? }`; 401, 403, 404, 422 (with `fields`), 400 (malformed JSON, duplicate act name in the same practice; `fields` names `name`, never `practiceId`), 500 (server fault, no details).

## Working hours, closed days and booking settings (build step 5a)

All of these are scoped to the practice of the token, and "the doctor" is always the caller (`doctorId` = the token's `userId`). Times are local clock times `HH:mm` of the practice's time zone, dates are local dates `YYYY-MM-DD`.

**Collections**
- `bookingsettings`: one document per practice (unique `practiceId`): `timezone`, `horizonDays`, `minNoticeMinutes`, `cancellationDeadlineHours`, `onlineBookingEnabled`, `practiceSuspended`, `suspensionChangedAt`.
- `availabilityrules`: one document per doctor (unique `doctorId`) holding the whole week (`rules: [{ weekday, startTime, endTime }]`, weekday 0 = Sunday) and `practiceId`. One document, so a save replaces the week in a single write.
- `availabilityexceptions`: `{ practiceId, doctorId, fromDate, toDate, reason? }`, index `{ practiceId, doctorId, toDate }`.
- Appointments gain `doctorId` and the index `{ practiceId, status, startsAt }` (the slot query).

**`GET /booking-settings`** answers exactly `{ timezone, horizonDays, minNoticeMinutes, cancellationDeadlineHours, onlineBookingEnabled, practiceSuspended }`; before the practice saves anything: `Africa/Tunis`, 60, 120, 24, false, false (nothing is stored by a read).

**`PUT /booking-settings`** needs every writable field and writes only them (`practiceSuspended`, ids, a `slotMinutes` sent by an older page and anything else are ignored); answers the settings (200).
- `timezone`: a name of the platform's list (`Intl.supportedValuesOf("timeZone")`); `horizonDays` 1 to 180; `minNoticeMinutes` 0 to 10080; `cancellationDeadlineHours` 0 to 168 (whole JSON numbers); `onlineBookingEnabled` a JSON boolean. Otherwise 422 naming the field, nothing written.
- There is no practice-wide slot length any more (D45): the act's duration decides. A stored document that still has `slotMinutes` is read without it, and the start-up migration removes it.
- Two first saves at once: one inserts, the other updates (unique `practiceId`, one retry on the duplicate key).

**`GET /availability/mine`** answers `{ rules }` (weekday, then start); `{ rules: [] }` before the first save. **`PUT /availability/mine`** with `{ rules: [...] }` (at most 70) replaces the whole week and answers it. Each range: `weekday` a whole JSON number 0 to 6, `startTime` and `endTime` `HH:mm` (00:00 to 23:59), end after start, both on 5-minute clock times (`TIME_STEP_MINUTES`; 09:05 is accepted, 09:07 is refused with `TIME_STEP_MESSAGE`), and no two ranges of a weekday overlapping or touching (join them into one). Any invalid range: 422 naming `rules[n].field`, nothing changes. Other fields of a range or the body are ignored. `[]` clears the week.

**Closed days**
- `GET /availability/mine/exceptions`: the periods ending today or later (today in the practice's time zone), earliest first (at most 500), then the 50 most recent past ones, latest first.
- `POST /availability/mine/exceptions` with `{ fromDate, toDate, reason? }`: real dates from 2000-01-01 to 2100-12-31, `toDate` not before `fromDate`, at most 366 days both included; `reason` optional text of at most 200 (trimmed; empty is not stored; never public). 201 with the stored document. At most 500 upcoming periods per doctor.
- `DELETE /availability/mine/exceptions/:id`: 200 `"OK"`; 404 `Closed period not found` for an unknown id, a colleague's or another practice's; 422 for a malformed id.

**`POST /booking-settings/suspension`** (the practices API only): body `{ suspended: boolean, changedAt: ISO date }`; the practice is the service token's `practiceId`. Sets `practiceSuspended` (creating the settings document with the defaults when needed) unless the stored `suspensionChangedAt` is newer; answers `{ practiceSuspended }` (the value stored afterwards). A repeated call with the same `changedAt` applies again; an older one changes nothing. GOD, DOCTOR, other services' tokens and a practices token without the privilege get 403; a practices token without a practice 403 `No practice`.

## Public booking routes (no token)

`routes/publicBooking`: never `protectRoute`, `authenticate` or `requirePractice`. The gateway rate-limits `/api/v1/medical-histories/public` (5 per second, bursts of 20; see [../../../nginx/README.md](../../../nginx/README.md)).

- **`GET /public/doctors/:doctorId/booking-info`**: exactly `{ timezone, horizonDays, acts }`, each act exactly `{ id, name, durationMinutes, price }`, only the practice's acts with `bookableOnline: true` (by name, at most 100).
- **`GET /public/doctors/:doctorId/slots?actId=&from=&days=`**: exactly `{ timezone, slots }`, `slots` the free start times as UTC ISO strings, ascending. `from` is a date (default today in the practice's time zone), `days` 1 to 14 (default 7); a bad `from` or `days` is a 422 naming it.
- **One 404 `Booking not available`** for both routes when: the doctor id is not 24 lower-case hex, the doctor has no stored hours or an empty week, the practice of those hours has not switched online booking on, or is suspended; and on the slots route when `actId` is missing, malformed, unknown, not `bookableOnline`, or of another practice. The doctor's practice is the `practiceId` of its stored hours; no other service is asked.
- Nothing about patients, appointments, notes, reasons or practice ids is ever in an answer.

## Online booking (build step 5b)

Routes for any signed-in account (`authenticate()`, never `requirePractice`; service tokens get 403); the patient is always the token's account:

- `POST /bookings` `{ doctorId, actId, startsAt, patient: { fullName, birthDate, phoneNumber }, patientNote? }`: needs a confirmed email address (email step 2, D38): `requireConfirmedEmail()` reads the token's `emailConfirmed` claim and answers 403 `EMAIL_NOT_CONFIRMED_MESSAGE` (`@nizar-repo/auth-types/security/emailConfirmation`) before anything else. Then it resolves the doctor as the public routes do (same 404 `Booking not available`), checks the act is a bookable act of that practice (same 404), allows at most 5 upcoming BOOKED online bookings per account (409) and at most 10 online bookings made in any 24 hours, cancelled ones included (409 `TOO_MANY_RECENT_BOOKINGS_MESSAGE`; both counted again after the insert, so racing bookings never leave more than a limit), recomputes the free slots of that act on the local date of `startsAt` and books only one of them (409 `This time is no longer available`). Stores `practiceId`, `doctorId`, `patientUserId`, `patientSnapshot` (the details and the token's email), `status: BOOKED`, `source: ONLINE`, `reasonActId`, `acts: [{ id, name, price }]`, `confirmedPrice`, `paymentStatus: PENDING`, `patientNote?` and `slots` (the start of every 5-minute unit the appointment occupies). 201 with the patient's view.
- `GET /bookings/mine?page=&limit=` (limit at most 50): the caller's appointments, upcoming (soonest first) then past (latest first).
- `POST /bookings/:id/cancel`: own booking only (404 otherwise), while BOOKED and online, until `cancellationDeadlineHours` before the start (409 telling to call the practice); already cancelled is answered as it is.

The patient's view is built from an explicit allow-list: exactly `id, startsAt, endsAt, status, source, doctorId, acts[{ name, price }], confirmedPrice, paymentStatus, patientNote, cancelledBy, cancelledAt, canCancel, cancelUntil, timezone, linkedRecord` (`linkedRecord` since build step 6a).

Appointments the practice makes in the dashboard (`POST /appointments/:medicalHistoryId`) need no confirmed address, nor do the other patient routes above.

**Linking needs a confirmed address too** (`POST /appointments/:id/link`, `services/links`): the caller's token says nothing about the booking's account, so after the cheaper checks the API asks the auth API `GET /users/:id/email-confirmation` (`services/authApi.ts`, a 60-second `medical-histories` service token with only `READ_ALL` on `EMAIL_CONFIRMATIONS`, through the gateway outside production, `http://auth:3000` in production, 10-second timeout, `helpers/httpJson.ts`). Not confirmed: 409 `LINKED_ACCOUNT_NOT_CONFIRMED_MESSAGE`, nothing written. No usable answer (the auth API down, an unknown account, anything but a boolean): 503, nothing written (fails closed). Every test file replaces `helpers/httpJson` with `test/httpJsonStub.ts` (`test/setup.ts`), so no test reaches a gateway.

The link stores the address the patient booked with (`linkedAccountEmail`, from the booking's snapshot) for the practice to see. It is not updated when the account later changes its address: the practice's page keeps showing the old one until the account is linked again. Keeping it current needs the auth API to tell this API about the change, or the page to read it live; left for later.

For the practice (`protectRoute` + `requirePractice`): `GET /appointments/online?page=&limit=&status=` (READ on APPOINTMENTS) lists its online bookings with the snapshot and the note. `PATCH /appointments/:id` setting `status: CANCELLED` records `cancelledBy: PRACTICE` and `cancelledAt`; it never writes `patientUserId`, `patientSnapshot`, `source` or `slots`; moving an online booking recomputes `endsAt` and `slots` (on the practice's grid, units touched by an off-grid time included).

**No double booking** without transactions: the unique partial index `online_booking_slots_unique` on `{ doctorId, slots }` over `{ status: BOOKED, source: ONLINE }`. Two BOOKED online bookings of one doctor can never share a unit; the losing insert, move or re-booking gets a duplicate key, answered 409. A cancelled booking leaves the index. Created by the start-up migration `helpers/migrateBookingIndex.ts` (repeatable) and declared on the schema.

## Archive instead of delete, and appointments that keep their acts (build step 6b)

Acts are archived, never deleted; every appointment keeps the name and price of each of its acts.

- Acts carry `archived` (default false) and `archivedAt`. `DELETE /acts/:id` sets both (200 `OK`; idempotent, the first `archivedAt` is kept; 404 `Act not found` for an unknown id or another practice's act). No route deletes an act.
- `GET /acts` lists the active acts; `archived=true` lists the archived ones instead (`archived` must be exactly `true` or `false`, one value, else 422 naming `archived`). `GET /acts/:id` answers an archived act too, with `archived: true`.
- `POST /acts/:id/restore` (`WRITE` on `ACTS`): un-archives (removes `archivedAt`); idempotent for an active act; 409 `An active act is already named "<name>". Rename one of them, then restore this act.` when an active act of the practice has the name (checked first, and the unique index's duplicate key answers the same).
- Names are unique among the practice's ACTIVE acts: the unique index `act_name_active_unique` on `{ practiceId, name }` has the partial filter `{ archived: false }`. A new or renamed act may take an archived act's name.
- An archived act is left out of the public booking information, its slots and `POST /bookings` answer as for an unknown act (404 `Booking not available`), and it cannot be put on a new appointment or added to one (422 naming `acts[n].id`, `Act not found`). It stays on every appointment that has it.
- Appointments: `POST /appointments/:medicalHistoryId` stores each act's current `name` and `price`; `PATCH /appointments/:id` with `acts` keeps the stored name and price of each act already on the appointment (matched by id, in order, once per stored entry; an archived act or, for a legacy entry, an act that no longer exists may stay), and stores the current values of each act added now (which must be active). A change without `acts` keeps them as they are. Names or prices in a body are ignored.
- Reads show the stored values: the list of `GET /medical-histories/:id`, `GET /appointments/:id`, `GET /appointments/online` and `GET /bookings/mine` (whose items keep exactly the same keys). Only an entry without stored values falls back to the act's current values (same practice only; `helpers/actSnapshots.ts`).



Only a member of the practice links an online account to one of the practice's medical histories (D21); matching details never link anything (the patients API's `GET /patients/matches` only suggests). The link lives on the medical history: `linkedUserId`, `linkedAt`, `linkedBy`, `linkedAccountEmail` (the booking snapshot's email, which came from the account's token at booking time) and `linkedByEmail` (the linking member's token email); and `unlinkedUserId`, the account whose link was removed last, used only to answer that account's repeated unlink the same way and cleared by the next link. A member can never link its own account (409 `You cannot link your own account to a patient record`).

- `POST /appointments/:id/link` `{ medicalHistoryId }` (WRITE on MEDICAL_HISTORIES and on APPOINTMENTS, `requirePractice`, no service token): the booking and the history must both be the caller's practice's (404, exactly like a missing one); 422 naming `id` or `medicalHistoryId` for a malformed id or a non-text. 409 when the booking is not an online booking with an account, is already in another history, the history is linked to another account, or the account is already linked to another history of this practice (also the duplicate key of the unique index when two links race). Otherwise the history gets the link (only if it has none, or already this account's) and then every online booking of the account in this practice that is in no history yet gets this `medicalHistoryId`; the link is then read again, and if it is no longer this account's (removed or replaced meanwhile) the bookings this call filed are taken out again and the answer is a 409 (`The link was removed while it was being made. Please try again.`, or the other-account message). 200 `{ medicalHistoryId, linkedAt, attachedAppointments }`. Repeating it changes nothing (`attachedAppointments: 0`); after a failure between the two writes, repeating it finishes the job.
- `DELETE /medical-histories/:id/link` (WRITE on MEDICAL_HISTORIES, `requirePractice`, no service token): removes the link and its emails; 200 `{ linked }` read after the write (`false`, or `true` when a racing request linked it again). The appointments keep their `medicalHistoryId`.
- `POST /bookings/:id/unlink` (any account, `authenticate()`, no service token): the caller removes its own link to the practice of an appointment it can see (its own online booking, or an appointment the practice entered in a history linked to it); 404 for any other appointment, 422 for a malformed id. 200 `{ linked: false }`, idempotent.
- `GET /appointments/online` items gain `linked` (the booking's history is linked to the account that booked) and `medicalHistoryId` when set. `GET /medical-histories/:id` gains `link: { linkedAt, accountEmail, linkedByEmail } | null` (never the account id; never in a patient-facing answer) and lists the linked online bookings with the record's other appointments.
- A new online booking of an account linked to a history of the doctor's practice goes into that history at once (looked up after the insert, so a link made meanwhile is never missed; the link is read again after the write and the booking taken out if it is gone).
- `GET /bookings/mine` lists the caller's own online bookings and, for every history linked to the caller, that history's practice-entered appointments (`source: PRACTICE`, matched on the history's own practice), through the same allow-list, with one more key, `linkedRecord` (true for those). They are never cancellable by the patient (`canCancel: false`, `cancelUntil: null`), and their act names and prices are the ones stored on the appointment (build step 6b).

## Booking emails and the reminder (email step 4)

Emails go out through the notifications API (`queueEmail("medical-histories", ...)`, `@nizar-repo/notifications-sdk`); a mail server or a notifications API that is down never fails or slows a booking, a cancellation or a move.

**Marks, in the event's own write** (`services/bookingNotices`). Every event writes the notices it makes owed on the appointment in the same insert or update as the event itself, under `mail` (never answered: the path is `select: false` and left out of the history pipeline):

| Event | Write | Owed (`mail.owed`) |
| --- | --- | --- |
| Online booking (`POST /bookings`) | the insert | `booked-patient`, `booked-doctor` (due 30 s later, so a booking removed again by the per-account limit is never mailed; the hold is lifted as soon as the booking is final) |
| The patient cancels (`POST /bookings/:id/cancel`) | the conditional update to CANCELLED (one pipeline update) | `cancelled-patient`, and `cancelled-doctor` unless `booked-doctor` is still owed and the job holds no lease on it: then `booked-doctor` is withdrawn and the doctor is owed nothing |
| The practice cancels an online booking (`PATCH /appointments/:id`, status CANCELLED from BOOKED) | the same update | `cancelled-patient` |
| The practice moves a booked online booking to another start (`PATCH /appointments/:id`) | the same update | `moved-patient` |

Each such write also sets `mail.dueAt` (now) and raises `mail.version`. An appointment created or moved inside the reminder window gets `mail.reminderFor` = its start in the same write: the patient was just told (the confirmation, the move email, or in person), so no reminder for that start. Practice-made appointments owe no notice. Nothing in a request waits for an email: after the write the job is kicked without being awaited.

**The job** (`jobs/bookingEmails`, started by `src/start.ts` after the migrations, stopped on SIGINT/SIGTERM; tests start it only themselves). A system job across practices, but each email is built from its own appointment only: its own patient account (`patientUserId`), its own doctor (`doctorId`, the doctor's account id), or the account linked to its own medical history looked up with its own `practiceId`; the time zone is its practice's booking setting.

- Claim: one atomic `findOneAndUpdate` takes an appointment whose `mail.leaseUntil` is absent or past and sets `mail.leaseOwner`/`mail.leaseUntil`, so two instances never work on the same appointment; every later write is conditional on the lease.
- Owed notices: each is queued with a deterministic idempotency key: `booked-patient:<id>`, `booked-doctor:<id>`, `cancelled-patient:<id>:<cancelledAt>`, `cancelled-doctor:<id>:<cancelledAt>`, `moved-patient:<id>:<new start>`; `notAfter` is the appointment's start for every one of them (an email about something that has begun helps nobody). A notice that no longer applies is dropped without an email: the start has passed, a booking notice of an appointment cancelled meanwhile, a cancellation of one booked again, a doctor's notice of a cancellation by the practice. The done ones are removed only when no event wrote meanwhile (`mail.version`); otherwise they are queued again under the same keys on the next pass (the notifications API answers the existing email). A failed queueing leaves the rest owed and moves `mail.dueAt` by `BOOKING_EMAILS_RETRY_BASE_DELAY_MS` x 2^(attempts - 1), at most `BOOKING_EMAILS_RETRY_MAX_DELAY_MS`, until it works or the start has passed.
- Reminder: a BOOKED appointment whose start is within `REMINDER_HOURS_BEFORE` hours (and not past) and whose `mail.reminderFor` is not its start: one reminder (`reminder:<id>:<start>`, `notAfter` the start) to the booking account of an online booking, or to the account linked to the medical history of a practice-made one (A30); without such an account it is marked handled with no email. The mark is conditional on the start and the status being unchanged, so a move is reminded for its new start. Cancelled, completed and no-show appointments get none.
- Runs at once when kicked and every `BOOKING_EMAILS_POLL_INTERVAL_MS` otherwise. Settings (`src/config.ts`, read first at start-up; a bad value stops the start): `REMINDER_HOURS_BEFORE` (24, 1 to 168), `BOOKING_EMAILS_POLL_INTERVAL_MS` (60000), `BOOKING_EMAILS_RETRY_BASE_DELAY_MS` (60000), `BOOKING_EMAILS_RETRY_MAX_DELAY_MS` (3600000), `BOOKING_EMAILS_LEASE_MS` (120000).

**Existing data**: no migration. Appointments stored before this step carry no owed notice, so nothing is mailed about them; a BOOKED one whose start is within the window gets its reminder (one that has begun never does).

**Names** (round 2): the patient's emails (confirmed, cancelled, moved, reminder) also carry `practiceName` and `doctorName` when known. The job reads them from the practices API's service route `GET /practices/:id/email-details?doctorId=` (`src/services/practicesApi.ts`) with the appointment's own `practiceId` and `doctorId`, never anything from a request or the patient. The token is `createServiceToken("medical-histories", [READ_ALL on PRACTICE_EMAIL_DETAILS])` (60 seconds), the address is chosen as for the auth API (gateway `https://localhost:3000/api/v1/practices` outside production, certificate not checked; `http://practices:3000/api/v1/practices` in production; no variable), timeout 3 s. Answers are cached in memory for a minute per practice and doctor (a failed lookup too, as "no names", so a practices API that is down costs one timeout per practice and minute). Names are optional: on any failure the email goes without them, at once; the failure is logged with the status or error code only. Names are made one line and cut to 120 characters; one with a control character is dropped. The doctor's emails carry the patient's name (from the booking) and no practice name (a doctor works in one practice).

**Deleting an online booking**: `DELETE /appointments/:id` refuses an online booking that has not begun and is not CANCELLED, whether it is BOOKED or was marked completed or no-show early (409 `LIVE_ONLINE_BOOKING_DELETE_MESSAGE`: cancel it first, so the patient is told). The condition is part of the delete's own filter. Practice-made appointments and online bookings that are cancelled or already begun are deleted as before. No other path removes an appointment: `DELETE /medical-histories/:id` refuses a history with any appointment, archiving a patient or an act keeps every appointment, and the only other delete is `createBooking` removing its own just-inserted booking when the per-account limit is exceeded (the patient gets the 409 answer).

## The account-linked email (email step 5)

When a practice links an account to a patient record (`POST /appointments/:id/link`), the account gets one email (`account-linked`, `services/links/accountLinkedEmail.ts`): which practice linked it (the name read from the practices API with the history's own practice id, left out when it cannot be read), what it means, and where to remove it (the appointments page). No name, birth date or phone number of the record. It is started only by the call whose conditional write made the link (`modifiedCount` 1), so a repeat, a link of an already linked record or a race lost sends nothing; the key is `account-linked:<history id>:<account id>:<link time in ms>`, so one link is one key and a link made again after an unlink is a new one. The name lookup and the queueing run in the background, never awaited: a practices or notifications API that is down or slow never fails or delays the link (a failure is logged with the template, the history id and the status only).

## Free slots (`src/helpers/slots.ts`)

A pure function (`computeFreeSlots`), no database or clock, unit-tested in `slots.test.ts`. It uses `Temporal` (Node 26, typed by TypeScript's `esnext` lib) for the time zone's offsets and their changes. Rules:

There is no practice-wide slot length: D is the act's `durationMinutes`.

1. Working time: each working range of the date's weekday is the set of real instants whose local time on that date is inside it (one interval, or two when clocks go back in the middle of it; one hour less when clocks go forward).
2. Free intervals: the working time minus the appointments that block the doctor. Only `BOOKED` appointments block: one without `doctorId` blocks every doctor of the practice, one with `doctorId` that doctor only; `CANCELLED`, `NO_SHOW` and `COMPLETED` never block, a `COMPLETED` one in the future included. A free interval that begins where an appointment ends begins at that end rounded up to the next 5-minute clock time.
3. Start times: in each free interval, its start, start + D, start + 2D, ... in real time, as long as the whole act fits before the interval ends. So with nothing booked a 60-minute act in 09:00-12:00 is offered at 09:00, 10:00, 11:00 and a 45-minute act at 09:00, 09:45, 10:30, 11:15; after a 30-minute appointment at 09:00 the 60-minute act is offered at 09:30 and 10:30 (appointments pack back to back).
4. No start time on a date inside a closed period.
5. A start time before now + `minNoticeMinutes` is skipped (the others keep their place); none on a local date after today (in the practice's time zone) + `horizonDays`.
6. Impossible input (unknown time zone, a range not on 5-minute clock times or overlapping, a date that does not exist, an appointment ending before it starts...) throws `SlotInputError`; the public route then answers the 404 and logs a warning.

## Practice isolation

- The caller's practice is `practiceId` in the verified token, put on `res.locals.practiceId` by `requirePractice()` from `@nizar-repo/route-protection` and read with `callerPracticeId(res)`. It is never taken from the path, the query or the body.
- Creates stamp it; reads by id, updates and deletes filter by `_id` and `practiceId`, so a document of another practice answers exactly like a missing one (404, same message: "Act not found", "MedicalHistory not found", "Appointment not found"); lists match the practice first, so search, sort, pages and counts only see the practice's documents.
- Cross-references stay in the practice: an appointment is created only under a medical history of the practice (else 404) and with acts of the practice (else 422 "Act not found"); the act join of `GET /medical-histories/:id` matches the practice inside the `$lookup`.
- GOD has every privilege but sees only its own practice's data; a token without `practiceId` (GOD, or a service token minted without one) gets 403 "No practice".

## Start-up migrations

`src/start.ts` connects to the database, runs `migrateAppointments` (`src/helpers/migrateAppointments.ts`), then `migrateClinicalDataToPractices` (`src/helpers/migratePractice.ts`), then `migrateActBookingFields` (`src/helpers/migrateActBooking.ts`), `migrateBookingIndex`, `migrateLinkIndex`, `migrateActArchive` (`src/helpers/migrateActArchive.ts`), `migrateActSnapshots` (`src/helpers/migrateActSnapshots.ts`) and `migrateSlotLength` (`src/helpers/migrateSlotLength.ts`), and only then listens; when one throws, the API does not start.

### Slot length per act (D45)

`migrateSlotLength` (safe to repeat, deletes nothing): (1) every `bookingsettings` document that still has `slotMinutes` loses it (`$unset`, the rest untouched); (2) every BOOKED online booking that has not ended gets its `slots` in the 5-minute units new bookings use, instead of units of the former slot length, with a write conditional on its start, end and status being unchanged (a booking whose new units another booking already holds, which only hand-made data can do, is left as it is, counted and logged as a warning). It filters on what it changes, so a second run writes nothing. Log: `Slot length migration: slotMinutes removed from 3 booking settings; 4 upcoming online bookings given 5-minute units, 0 left as they are`.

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

### Act archive flag and name index (build step 6b)

`migrateActArchive` (`helpers/archiveIndex.ts`, safe to repeat, deletes nothing): (1) every act without `archived` gets `archived: false` (a partial filter cannot match a missing field); (2) the unique partial index `act_name_active_unique` on `{ practiceId, name }` with `{ archived: false }` is created unless it is there with exactly those options (an index of that name with other options is dropped first); (3) only then the older unique index on the same key without a filter is dropped. Log: `Act archive migration: 3 acts given archived: false; unique index on practiceId, name for active acts created, 1 older act name index dropped`; a second run logs `0 acts ... already present, 0 older act name index dropped`.

### Act names and prices on appointments (build step 6b)

`migrateActSnapshots`: every appointment act entry without a `name` or a `price` gets the missing value from the act as it is now, read only in the appointment's own practice; an entry whose act no longer exists (or is another practice's) is left as it is; each appointment is written with one update conditional on its `acts` being unchanged. Nothing is deleted; a second run writes nothing (the entries without an act are only counted). Log: `Act snapshot migration: 4 act entries of 3 appointments given the act's name and price; 1 entries left as they are (act no longer exists in the practice)`.

### Account link index (build step 6a)

`migrateLinkIndex()` runs after the online booking index: when the index `medical_history_account_link_unique` on `medicalhistories` (`{ practiceId, linkedUserId }`, unique, partial on `linkedUserId` existing) is missing or differs, it drops the differing one and creates it; otherwise it changes nothing. No history had a link before this step, so it cannot fail on existing data. No document is changed.

### Online booking index (build step 5b)

`migrateBookingIndex()` runs after the act migration: when the index `online_booking_slots_unique` is missing or differs (key, uniqueness, partial filter), it drops the differing one and creates it; otherwise it changes nothing. No document is changed.

### Act booking migration (build step 5a)

Every act without `durationMinutes` gets 30, every act without `bookableOnline` gets false (so no existing act becomes bookable by itself). It filters on what it changes, never deletes, and a second run changes nothing. It logs `Act booking migration: N durations set to 30 minutes, M acts marked not bookable online`. Existing appointments are left without `doctorId`: nothing stored says which doctor they were with; for free slots they block every doctor of their practice.

## Infrastructure & Deployment

- Default runtime with `.env.example` is `PORT=4006`.
- Nginx proxy: `/api/v1/medical-histories` -> `http://host.docker.internal:4006`; `/api/v1/medical-histories/public` the same, rate limited.
- Deploy one version at a time: stop the old version before starting the new one.
- The start-up migration (slot units of upcoming online bookings, removal of the practice-wide slot length) runs when the new version starts; an old version still serving afterwards would write bookings in the former units.

Related infrastructure docs:

- Nginx proxy and TLS: [../../../nginx/README.md](../../../nginx/README.md)
- Docker image definitions: [../../../dockerfiles/README.md](../../../dockerfiles/README.md)
- Local compose environment: [../../../dev-env/README.md](../../../dev-env/README.md)

## Documentation Links

- APIs workspace index: [../README.md](../README.md)
- Root monorepo guide: [../../../README.md](../../../README.md)
- SDK consumers: [../../../packages/SDK/medical-histories-sdk/README.md](../../../packages/SDK/medical-histories-sdk/README.md), [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md)
