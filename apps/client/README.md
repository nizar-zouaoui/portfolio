# @nizar-repo/client

The public face of the dental clinic management application. It serves the landing and about pages, the login and sign-up screens, and the `/api/session` endpoint that stores the session cookies shared with the dashboard app. The product name and description come from `APP_NAME` and `APP_DESCRIPTION` in `@nizar-repo/ui`.

Patients, acts (the treatment catalog), appointments and payment tracking live in the separate dashboard app (`apps/dashboard`, served at `/dashboard`). This app only gets staff signed in.

## Routes

| Route         | Group      | Purpose                                                       |
| ------------- | ---------- | ------------------------------------------------------------- |
| `/`           | `(public)` | Product overview: a section for patients (find a dentist, see the profile, book online; call to action to the doctor search) and one for dentists (patients, acts, appointments and payments, being found; call to action to sign up) |
| `/doctors`    | `(public)` | Public doctor search: a GET form (city; name or speciality) and a paginated result list, rendered on the server from the practices API's public route; the search lives in the address (`?city=&q=&page=`) |
| `/doctors/[slug]` | `(public)` | A listed doctor's public page (name with title, specialities, languages, bio as plain text, the practice's name, address and phone); metadata from the profile; a 404 page (`not-found.tsx`) for an unknown or hidden doctor; "Book an appointment" when the doctor's public booking information answers (`?act=&at=` pre-selects a choice) |
| `/book` | `(app)` | The confirmation step of a choice (`?doctor=<slug>&act=<act id>&at=<UTC instant>`, every part checked again); signed in only |
| `/profile` | `(app)` | The account's email and username, and its name, birth date and phone (editable); `?next=` returns to a booking after saving |
| `/appointments` | `(app)` | My appointments: upcoming then past, cancel until the practice's deadline |
| `/about-us`   | `(public)` | Short description of what the application manages             |
| `/login`      | `(app)`    | Sign in with credentials                                      |
| `/sign-up`    | `(app)`    | Create an account                                             |
| `/application` | `(app)`   | The account's doctor application: its status, and the form to (re)apply (signed in only) |
| `/api/session` | API       | Reads and writes the session cookies (see below)             |
| `/api/application` | API   | The account's applications (`GET`) and a new application (`POST`), sent to the practices API with the session's token (see below) |
| `/api/profile` | API | The account's profile (`GET`) and a change of name, birth date and phone (`PATCH`), through the auth API's `/users/me` with the session's token |
| `/api/bookings` | API | The account's appointments (`GET ?page=`) and a booking (`POST` with the choice only; the patient details are the account's profile, read on the server), through the medical-histories API with the session's token |
| `/api/bookings/[id]/cancel` | API | Cancels one of the account's bookings |

The `(public)` layout provides the navbar and dark-mode provider. The `(app)` layout adds the React Query, toast and auth providers. Both layouts include the shared `ThemeScript` (`src/Components/ThemeScript`), which applies the saved or system theme before first paint.

The dashboard is a different app behind the same gateway, so links to it use a plain `<a href="/dashboard">`, not a Next route.

## Session and cookie flow

Sessions live in the auth API (`apps/APIs/auth/README.md`, "Sessions"): a login gives a 15-minute access token and a refresh token that renews it for 30 days after the last use. This app keeps both in cookies; no script can read the refresh token.

1. The login and sign-up forms send the password **as typed** (over TLS; the browser no longer hashes it) to the auth API, receive the tokens, then `POST /api/session` with `{ token, refreshToken, accessTokenExpiresAt, refreshTokenExpiresAt }`. The answer is `{ success: true }`, never a token. The page keeps no reference to the refresh token afterwards.
2. The session cookies (all `Secure`, `SameSite=Lax`, `Path=/`; `src/helpers/session-management/cookies.ts`):

   | Cookie | Holds | Readable by scripts | Expires |
   | --- | --- | --- | --- |
   | `AUTH_SESSION` | the access token | no (`httpOnly`) | with the access token (15 minutes by default) |
   | `API_TOKEN` | the same access token | yes (the dashboard sends it as a Bearer header; the next package removes it) | with the access token |
   | `AUTH_STATUS` | `authenticated` | yes (UI state) | with the session (30 days after the last renewal) |
   | `AUTH_REFRESH` | the refresh token | no (`httpOnly`) | with the session |

3. `GET /api/session` answers `{ authenticated }` (a refresh or access cookie exists), never a token. `PUT /api/session` renews the session with the refresh cookie (the auth API rotates the refresh token, re-reads the role and practice) and rewrites the cookies; it answers `{ sessionStatus: "SESSION_UPDATED", userData: { email, username } }`, `SESSION_DELETED` (no refresh cookie, or the auth API refused it: the cookies are cleared) or 503 `SESSION_UNAVAILABLE` (the auth API could not be asked: the cookies stay). `DELETE /api/session` ends the session at the auth API (`POST /auth/logout` with the refresh cookie) and clears all four cookies. `POST /api/session/everywhere` ("Sign out everywhere" on the profile page) calls `POST /auth/logout-all` with the session's access token (renewed first if needed) and clears the cookies: 200, 401 without a session, 502 when the auth API did not do it (the cookies stay). Other browsers are signed out at their next renewal, at the latest when their access token expires.
4. `AuthProvider` renews the session on load (`PUT`). `useAuthStatus` polls the `AUTH_STATUS` cookie every 5 seconds to drive the UI state.
5. `src/proxy.ts` (Next 16 proxy, formerly middleware; runs on the Node.js runtime) lets `/`, `/about-us`, `/doctors` and every path under `/doctors/`, `/api/session` and every path under `/api/session/`, `/api/application`, `/api/profile`, `/api/bookings` and every path under `/api/bookings/` through (these routes check and renew the session themselves and answer JSON). For every other path it verifies the `AUTH_SESSION` JWT with `JWT_SECRET_KEY` (read in `src/helpers/authStatus.server.ts`, which imports `server-only`, so no Client Component can bundle it). An access token that expired or has less than 10 seconds left is renewed from the `AUTH_REFRESH` cookie (`resolveProxySession`): the new cookies go on the response and on the request the page sees, so a page keeps working for as long as the session lasts. A refused refresh token clears the cookies; when the auth API cannot be asked, a still valid access token is kept. Unauthenticated users are sent to `/login` (with `?next=`), and authenticated users who open `/login` or `/sign-up` are sent on.
6. Server routes (`/api/profile`, `/api/bookings*`, `/api/application`) take the access token from `sessionToken()` (`src/helpers/session-management`), which renews it the same way; an API answer of 401 renews once more and retries once (`callApi`, `callPracticesApi`).
7. In the browser, calls to those routes go through `fetchWithSession` (`src/helpers/sessionFetch.ts`): a 401 renews once (`PUT /api/session`, shared by the calls waiting at the same time) and retries once; if that does not help, the visitor goes to `/login?next=<this page>`.
8. Several renewals at the same moment (the requests of one page load, two tabs) are safe: the auth API rotates the refresh token for one of them and answers the others with an access token only, and the browser's cookie jar keeps the rotated refresh token (`apps/APIs/auth/README.md`, "Parallel renewals").

## Booking (build step 5b)

- The doctor page asks the medical-histories API's public booking information on the server (`findBookingInfo`, no token). When it answers, "Book an appointment" lets anyone pick a reason and browse free times a week at a time within the horizon; the times are read by the browser straight from the gateway's public slots route (no token, per-visitor rate limit) and shown in the practice's time zone, named (`Intl` only).
- A signed-out visitor is sent to `/login?next=` or `/sign-up?next=` with the `/book` address of the choice; a signed-in account goes to `/book`. The proxy also adds `?next=` when it sends a signed-out visitor from a private page to `/login`, and sends a signed-in visitor on `/login?next=` there. A return path is followed only when `safeReturnPath` (`src/helpers/returnPath.ts`) accepts it: one leading `/` (never `//`), no backslash, no control character or space, the same origin once parsed, never `/login` or `/sign-up`.
- `/book` checks the profile first (an incomplete one goes to `/profile?next=<this /book address>`), then shows the doctor, practice, reason, time and price with an optional note, and books through `/api/bookings`. A 409 shows the message and the day's free times again.
- `/appointments` lists the account's appointments, names the doctor and practice from the practices API's public `GET /public/doctors-by-id` (read by the browser, no token) or "Your dentist" when the doctor is no longer public, and cancels after an inline confirmation.
- The session token never reaches the browser for these calls: `/api/profile` and `/api/bookings` read the httpOnly `AUTH_SESSION` cookie on the server, renewed from `AUTH_REFRESH` when it expired (`src/helpers/session-management`, `src/helpers/patientApi.server.ts`).
- The navbar links a signed-in account to "My appointments" and "Profile".
- Linked records (build step 6a): appointments the practice entered in its patient record of this account (shown because the practice linked the account to that record; `linkedRecord` in the answer) are marked "From your record at this practice", are never cancellable online, and offer "Remove my connection to this practice". After an inline confirmation that explains what disappears (those appointments, not the account's own bookings), the browser calls `POST /api/bookings/:id/unlink`, which reads the session cookie on the server and calls the medical-histories API's `POST /bookings/:id/unlink`; the list is then loaded again.

## Act names and prices (build step 6b)

My appointments shows, for each appointment, the acts with the name and price the API stored on the appointment when it was made (`acts` of `GET /bookings/mine`); no code path reads the practice's current acts for an appointment, so renaming, re-pricing or archiving an act never changes what the patient sees.

## Sign-up as patient or dentist, and the application page

- `/sign-up` starts with a choice: "I am a patient" or "I am a dentist". Both create the same account with the same sign-up call (username, email, the password as typed); the server never receives which one was chosen, and every new account is a `USER`.
- A patient lands on `/`, as before.
- A dentist's form also has the practice fields (practice name, city, street, postal code, country, phone, licence number), checked with the practices API's rules (`src/helpers/applications.ts`). Once the account exists and its session cookies are set, the browser posts the application to `/api/application` without any token; that route reads the httpOnly `AUTH_SESSION` cookie on the server, verifies it and calls the practices API (`POST /applications`) with it. The dentist then lands on `/application`. If that call fails, the values and the reason are kept in this tab's `sessionStorage` (`dentini.applicationDraft`, practice details only), and `/application` shows the form pre-filled with the message, to send again.
- `/application` (the proxy sends a signed-out visitor to `/login`) shows the latest application: none (the form, also for a patient who wants to apply later), PENDING ("under review" with the details), REJECTED (the reason and the form pre-filled to apply again), APPROVED with the role granted ("Open the dashboard": refreshes the session through `PUT /api/session`, then opens `/dashboard`), APPROVED without it yet ("being finalised", with Check again).
- The navbar links to `/application` ("My application") for a signed-in account that has an application and no dashboard access (`GET /api/application` answers `hasDashboardAccess` from the verified token with the dashboard's rule: GOD, or `READ_ALL` on `PATIENTS`).
- The doctor pages (`src/helpers/doctors.server.ts`, `server-only`) call `GET /public/doctors` and `GET /public/doctors/:slug` of the practices API from the server with a new SDK and **no token**, 10 results per page, a 10-second timeout. Every answer goes through `toPublicDoctor` (`src/helpers/doctors.ts`), which copies only the public fields (since build step 5a also `doctorId`, the doctor's account id, the key of its booking information and free slots), so nothing else could reach a page's props or HTML. The search page shows a message when the API cannot be reached; the doctor page shows the 404 page only for an API 404, and the error page for other failures. Both pages are `force-dynamic` (rendered per request, never at build time). The types and limits are restated from `@nizar-repo/practices-types` in `src/helpers/doctors.ts`.
- The navbar links to `/doctors` ("Find a dentist") for everyone.
- The practices API's address is chosen as `@nizar-repo/practices-sdk` chooses it (the gateway outside production, `http://practices:3000` in production), in `src/helpers/applications.server.ts`; this app does not depend on that SDK or its types.

## Environment variables

Copy `.env.example` to `.env`.

| Variable                     | Required | Purpose                                                         |
| ---------------------------- | -------- | --------------------------------------------------------------- |
| `JWT_SECRET_KEY`             | yes      | Secret used by the proxy to verify the `AUTH_SESSION` JWT; the same value as the APIs. Server code only. |

`NEXT_PUBLIC_JWT_EXPIRES_IN` is no longer read: the cookies follow the expiry times the auth API answers (the access token's, and the session's).

The secret used to be read from `NEXT_PUBLIC_JWT_SECRET_KEY`. Next inlines every `NEXT_PUBLIC_` variable that client code references into the browser bundles, so a secret must never carry that prefix. The old name is no longer read: if it is set and `JWT_SECRET_KEY` is not, the server logs one error asking you to rename it in `apps/client/.env`, and every visitor is treated as signed out until you do. When the app runs through `pnpm start` from the root, `JWT_SECRET_KEY` from the root `.env` also reaches it (Turbo passes it, see `turbo.json`). A test in `packages/configs/vitest-config` fails when any source file under `apps/` or `packages/` references a `NEXT_PUBLIC_` or `VITE_` variable whose name contains `SECRET`, `KEY`, `TOKEN` or `PASSWORD`.

## Scripts

| Script       | Command                     | What it does                           |
| ------------ | --------------------------- | -------------------------------------- |
| `start`      | `next dev --port 3001`      | Starts the dev server on port 3001     |
| `build`      | `next build`                | Creates a production build             |
| `start:prod` | `next start`                | Runs the production build              |
| `lint`       | `eslint .`                  | Lints with `@nizar-repo/eslint-config/next` (warnings allowed, errors fail) |
| `typecheck`  | `tsc --noEmit`              | Type-checks the app                    |

Run them from this folder with `pnpm <script>`, for example `pnpm start`.

## Stack

Next.js 16 (App Router, Turbopack), React 19, TypeScript, TanStack Query 5, react-hook-form, Tailwind CSS 4 (through `@tailwindcss/postcss` in `postcss.config.mjs`; `src/app/globals.css` imports the shared `@nizar-repo/tailwindcss-config` stylesheet and adds this app as a source) and the workspace packages `@nizar-repo/ui`, `@nizar-repo/toast`, `@nizar-repo/auth-sdk`, `@nizar-repo/authenticator` and `@nizar-repo/server-sdk`.

## Deployment

The app listens on port 3001 and is proxied at `/` by Nginx; see the repository-level docs for the gateway and Docker setup.
