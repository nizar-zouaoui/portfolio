# @nizar-repo/dashboard

The authenticated staff workspace of the dental clinic management application.
Staff manage patients, a catalog of acts (treatments with a price) and
per-patient appointments (start date and time, a duration of 15 minutes to
2 hours, status Booked / Cancelled / Completed / No show, acts performed with
tooth numbers, confirmed price, payment status PAID / PENDING / FREE, notes).
The appointments list shows each appointment's day, start and end time and
status, newest first. It also serves a public
Home page, an About page and the login page.

It is a single-page app built with Vite 8, React 19 and React Router 8, served at the base
path `/dashboard` (Vite `base` and router `basename`). The product name comes
from `APP_NAME` in `@nizar-repo/ui` (`packages/browser/ui/src/brand.ts`);
`index.html` is static, so its title and description are hard-coded and must be
kept in sync with that file.

## Routes

Paths are relative to `/dashboard`.

Always available:

| Path        | Page                                              |
| ----------- | ------------------------------------------------- |
| `/`         | Home (links to Patients and Acts once signed in)  |
| `/about-us` | About                                             |

Signed out only (anything else redirects to `/login`):

| Path     | Page  |
| -------- | ----- |
| `/login` | Login |

Signed in only (unknown paths redirect to `/`):

| Path                                                                                      | Page                    |
| ----------------------------------------------------------------------------------------- | ----------------------- |
| `/patients`, `/patients/add`, `/patients/edit/:id`                                        | Patients                |
| `/acts`, `/acts/add`, `/acts/edit/:id`                                                    | Acts catalog; the list shows each act's duration, and "Duration (minutes)" is required on the act form (no prefilled value on Add New Act, steps of 5, 5 to 480): how long an appointment for the act lasts and the step between the times patients are offered |
| `/practice`                                                                               | Practice: the account's own practice (name, web name, i.e. the slug, address, phone); needs `READ` on `PRACTICES`, editing needs `WRITE` |
| `/working-hours` | Working hours: the caller's week as ranges per weekday (add, change and remove ranges; start and end are selects in 15-minute steps; a stored time on another 5-minute clock time is shown and kept), saved as a whole with `PUT /availability/mine` (the page checks end after start and no overlapping or touching ranges first; API errors show on their range), and the caller's closed days (list, add with first day, last day and an optional reason, remove after confirmation); needs `READ` on `AVAILABILITY` and a practice, editing needs `WRITE` |
| `/acts`, `/patients` (archive, build step 6b) | The row action is "Archive" (DELETE archives; nothing is deleted), after a native confirmation that says what archiving means (hidden from lists and from booking or matching, existing appointments and records keep it, it can be restored). "Show archived" (a switch, kept in the address as `archived=true`) lists the archived items with "Restore"; a restore refused because an active act has the name or an active patient the identity shows the API's message in a toast. Archived patients keep their "Medical History" link. |
| `/patients/:id/medical-histories` (archived patient) | Reachable from the archived list and from a linked online booking ("(archived)" after the record's name there); says "Archived patient" with what that means, "Restore" with `WRITE` on `PATIENTS`, and keeps the link information and "Unlink". The acts of each appointment show the name and price stored on it. |
| `/patients/:id/medical-histories/.../appointments/add`, `.../edit/:appointmentId` (acts) | The act choices are the active acts; an act already on the edited appointment that is archived (or gone) stays shown and selected as "<stored name> - $<stored price> (archived)" and is kept when the appointment is saved. |
| `/patients/:id/medical-histories` (account link) | When the patient's record is linked to an online account (`link` of `GET /medical-histories/:id`): "Linked to an online account" with the account's email, who linked it and when, and, with `WRITE` on `MEDICAL_HISTORIES`, "Unlink" after a native confirmation (`DELETE /medical-histories/:id/link`); the appointments stay in the record |
| `/booking-settings` | Booking settings of the practice: time zone (a select grouped by region of the browser's time zones), how far ahead, minimum notice, cancellation deadline and the "Online booking" switch with what it does (`ONLINE_BOOKING_EXPLANATION` and `ONLINE_BOOKING_WHERE` in `pages/Availability/availabilityOptions.ts`: patients book free times at once, and the bookings appear under Online bookings); API errors show on their fields; a notice when the practice is suspended; needs `READ` on `AVAILABILITY`, editing `WRITE` |
| `/online-bookings` | Online bookings: the practice's online appointments, upcoming first, with the time (in the practice's time zone when the account may read the booking settings), reason, the patient's name, birth date and phone from the booking, the patient's note and the status; a status filter; Cancel after a native confirmation (`PATCH /appointments/:id` with `status: CANCELLED`, recorded as cancelled by the practice); needs `READ` on `APPOINTMENTS` and a practice, Cancel needs `WRITE`. Patient records (build step 6a): a booking in no record shows "Not in a patient record yet"; one in a record shows "Patient record:" with that patient's name linking to its appointments page (the patients of the page's bookings are read in one `GET /patients?medicalHistoryIds=`), and "The account is not linked to it." when its account link was removed. "Link to a patient" (needs `READ_ALL` on `PATIENTS`, `WRITE` on `MEDICAL_HISTORIES` and on `APPOINTMENTS`) opens a panel with the possible matches for the booking's details (`GET /patients/matches`, matched fields named), a plain search of the practice's patients, "Link to this patient" and, with `WRITE` on `PATIENTS`, "Create a new patient from this booking"; the panel shows the booking account's email first and says plainly that the name, birth date and phone were entered by the person who booked and are not verified; each outcome asks first, natively: "Link the account E, which booked as X, born D, to the patient record Y, born D? The account will see this record's appointments." followed by the same sentence Creating is three repeatable steps (`pages/OnlineBookings/linking.ts`): create the patient (a leading +216 is dropped from the phone, which the patients API checks as +216-<number>), find it again among the matches by exactly the name, birth date and phone sent, link its medical history; a duplicate identity on a repeat means the patient was created before, so it is found and linked instead of a second one being made |
| `/public-profile`                                                                         | Public profile: the doctor's own public profile (display name, title, specialities and languages as tags with suggestions and free text, bio, and the "Listed in the doctor search" switch), its public web address (`<origin>/doctors/<slug>`) once saved; saves through `PUT /doctor-profiles/mine` and shows the API's validation errors on the fields; needs `READ` on `PRACTICES` and a practice, editing needs `WRITE` |
| `/practices`                                                                              | All practices: every practice with name, city and status, and suspend / reactivate; needs `READ_ALL` on `PRACTICES`, the action needs `WRITE_ALL` |
| `/applications`, `/applications/:id`                                                     | Doctor applications: list (applicant email, practice, city, status, submitted date) with a status filter, pending by default, and search; the detail shows every field with Approve (after a confirmation), Reject (with a required reason) and, for an approval whose role grant failed ("Approved, role not granted"), Retry; needs `READ_ALL` on `DOCTOR_APPLICATIONS`, the decisions need `WRITE_ALL` |
| `/patients/:id/medical-histories`                                                         | Appointments of a patient |
| `/patients/:id/medical-histories/:medicalHistoryId/appointments/add`                      | Add appointment         |
| `/patients/:id/medical-histories/:medicalHistoryId/appointments/edit/:appointmentId`      | Edit appointment        |

The route table is rebuilt from the authentication state in
`src/Wrappers/AppRouter`.

The sidebar shows the Practice, Public profile and All practices entries only when the token
grants the privilege (`visibleSideBarLinks` in `src/components/Layout/links.ts`,
`useAccess` in `src/contexts/AuthContext/useAccess.ts`, with the APIs' rule:
GOD has everything, privileges are literal, wildcards count for GOD only).
The two pages also check it themselves (`src/components/RequireAccess`), so a
path typed by hand shows "No access" instead of the page. The APIs check
every request anyway. An account in no practice sees "No practice" on the
Practice page (the API answers 404).

Clinical data (patients, their appointments, acts) belongs to the account's
practice; the dashboard sends nothing practice-specific, the APIs take the
practice from the token. An account with clinic access but no `practiceId` in
its token (the APIs would answer 403 "No practice") gets the No practice
notice (`src/components/NoPractice`) on every `/patients/*` and `/acts/*`
path instead of the pages: `getPrivateRoutes({ hasPractice })` in
`src/Wrappers/PrivateRoutes` swaps them, so no loader runs and nothing is
requested. The sidebar keeps its entries. Once an administrator places the
account in a practice, the next session refresh (a reload) brings the pages
back.

## Authentication and session

- The session is the Next client's (same origin behind the gateway): its
  `/api/session` routes keep both tokens in httpOnly cookies that no script,
  this app included, can read (see `apps/client/README.md`). The dashboard
  holds no token and sends no `Authorization` header: the browser sends the
  `AUTH_SESSION` cookie to the APIs by itself, and the SDKs add the session's
  CSRF token (readable `CSRF_TOKEN` cookie) as `X-CSRF-Token` to every
  POST, PUT, PATCH and DELETE (`@nizar-repo/server-sdk`).
- What the screens know about the account (role and access, practice,
  access token expiry) are the **claims** the session routes answer
  (`AuthContext` `claims`, `useAccess`, `RequireAccess`, the practice
  notice). They decide which screens to offer; the APIs decide what is
  allowed.
- On startup the app calls `PUT /api/session`, which renews the session from
  the refresh cookie (a new role or practice shows here); the Loader is shown
  until that query finishes. `SESSION_DELETED` or `SESSION_UNAVAILABLE`: the
  login page.
- Login posts the email and the password as typed (over TLS) to the Next
  server's `POST /api/session`, which signs in at the auth API and answers
  the account and its claims, never a token. Logout calls
  `DELETE /api/session` (with the CSRF token), which ends the session at the
  auth API too.
- Renewal (`src/sdks`): before each API call, an access token that expired or
  has less than 10 seconds left (its expiry comes with the claims) is renewed
  through `PUT /api/session` (one
  renewal shared by every call waiting at the same time), so a dashboard left
  open keeps working. A call that still gets a 401 renews once and is retried
  once; if that does not help, the AuthProvider shows the login page ("Your
  session has ended"). A refused login's 401 is left alone. The dashboard
  never calls the auth API to renew: only `/api/session`, which holds the
  refresh cookie.
- A renewal's claims replace the screens' claims (a role granted meanwhile shows at once); the retried call reads the CSRF token again.

## Environment variables

The dashboard reads no variable of its own (`VITE_JWT_EXPIRES_IN` is gone
with the fallback cookies): the cookies follow the expiry times of the auth
API, set by the client's `/api/session`.

`NODE_ENV` also matters: outside production the dev server (`vite`, and
`vite preview`) serves HTTPS with the development certificate in
`../../nginx/cert/localhost3000.crt` and `.key`. That certificate is generated
per machine and not in git: run `pnpm certs` from the repository root (the
root `pnpm start` does it for you). When the files are missing, the dev server
stops with a message that says so. `build`, `test`, `typecheck` and `lint` never
read it and work on a checkout with no certificate.

## Scripts

| Script    | Command                | What it does                                  |
| --------- | ---------------------- | --------------------------------------------- |
| `start`   | `vite --host`          | Dev server on port `3002` (HTTPS outside production) |
| `build`   | `tsc -b && vite build` | Type-checks and builds into `build/`          |
| `lint`    | `eslint .`             | Lints with `@nizar-repo/eslint-config/vite`   |
| `typecheck` | `tsc --noEmit`       | Type-checks without building                  |
| `preview` | `vite preview`         | Serves the built output locally               |

## Configuration

A single `vite.config.ts` holds the build (Oxc minification with `console`
and `debugger` dropped in production, Rolldown `codeSplitting` groups, `build/`
output), tsconfig `paths` resolution, Tailwind CSS 4 through the
`@tailwindcss/vite` plugin and the HTTPS dev server. `src/index.css` imports the
shared `@nizar-repo/tailwindcss-config` stylesheet and adds `src` as a Tailwind
source; there is no PostCSS or Tailwind config file. ESLint uses
`eslint.config.mjs` with the shared `vite` preset. The bundle
reads no environment variable through `import.meta.env`; Vite inlines only the
`VITE_` variables the code references. Page titles and descriptions are rendered as React 19 `<title>`
and `<meta>` elements (`src/components/SEO`). `tsconfig.json` extends `@nizar-repo/typescript-config`.

## Internal packages

`@nizar-repo/auth-sdk`, `patients-sdk`, `medical-histories-sdk`, `practices-sdk`, `server-sdk`,
`toast` and `ui` (shared components and the `APP_NAME` brand constant), plus
`@nizar-repo/tailwindcss-config` for styling. See each package's README under
`../../packages`.
