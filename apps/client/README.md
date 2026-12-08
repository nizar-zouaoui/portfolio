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
| `/confirm-email` | `(app)`, public in the proxy | Opened from a confirmation link (`#token=...`): takes the token off the address bar at once and keeps it in memory, posts it only when the visitor presses "Confirm this email address", shows the result; without a token, "check your inbox" (right after sign-up, with `?next=` to go on). `Referrer-Policy: no-referrer` |
| `/forgot-password` | `(app)`, public in the proxy | One email field; always the same answer ("If an account uses this address, a link ... is on its way"); too many requests from the network are explained with the wait |
| `/reset-password` | `(app)`, public in the proxy | Opened from a reset link (`#token=...`): takes the token off the address bar at once and keeps it in memory, shows the new-password and repeat fields (the sign-up rules), posts only on submit; success says to sign in, the fixed failure offers a new link; without a token it links to `/forgot-password`. `Referrer-Policy: no-referrer` |
| `/application` | `(app)`   | The account's doctor application: its status, and the form to (re)apply (signed in only) |
| `/api/session` | API       | Login with credentials (`POST`), the claims (`GET`), renewal (`PUT`), logout (`DELETE`); sets and clears the session cookies (see below) |
| `/api/session/sign-up` | API | Sign-up with credentials (`POST`) |
| `/api/session/everywhere` | API | Sign out everywhere (`POST`) |
| `/api/application` | API   | The account's applications (`GET`) and a new application (`POST`), sent to the practices API with the session's token (see below) |
| `/api/profile` | API | The account's profile (`GET`) and a change of name, birth date and phone (`PATCH`), through the auth API's `/users/me` with the session's token |
| `/api/bookings` | API | The account's appointments (`GET ?page=`) and a booking (`POST` with the choice only; the patient details are the account's profile, read on the server), through the medical-histories API with the session's token |
| `/api/bookings/[id]/cancel` | API | Cancels one of the account's bookings |
| `/api/email/confirm` | API | Uses a confirmation link's token (`POST { token }`); no session needed, Origin checked as for login |
| `/api/email/resend` | API | Sends the account's link again (`POST { purpose? }`) |
| `/api/profile/email` | API | Asks for a new address with the current password (`POST`), cancels it (`DELETE`) |
| `/api/password/forgot` | API | Asks for a reset link (`POST { email }`); no session, Origin checked as for login |
| `/api/password/reset` | API | Sets a new password with a link's token (`POST { token, password }`); no session, Origin checked as for login; signs nobody in |

The `(public)` layout provides the navbar and dark-mode provider. The `(app)` layout adds the React Query, toast and auth providers. Both layouts include the shared `ThemeScript` (`src/Components/ThemeScript`), which applies the saved or system theme before first paint.

The dashboard is a different app behind the same gateway, so links to it use a plain `<a href="/dashboard">`, not a Next route.

## Session and cookie flow

Sessions live in the auth API (`apps/APIs/auth/README.md`, "Sessions"): a login gives a 15-minute access token and a refresh token that renews it for 30 days after the last use. **No token ever reaches page JavaScript** (P29): this app's server signs in at the auth API, keeps both tokens in httpOnly cookies, and the APIs read the access token from its cookie themselves.

1. The login form posts `{ email, password }` (the password as typed, over TLS) to `POST /api/session`, the sign-up form `{ email, username, password }` to `POST /api/session/sign-up`; the dashboard's login form posts to `POST /api/session` too. The Next server calls the auth API directly (`AUTH_API_URL`, not through the gateway), forwarding the browser's address (below), sets the cookies and answers `{ success, userData: { email, username }, claims }` (200, 201 for a sign-up), never a token. A refusal keeps the auth API's status and message (401, 400, 422, 429 with `Retry-After`; the submitted values are left out of field errors); 502 when the auth API could not be asked. The route no longer accepts tokens from the browser.
2. The session cookies (all `Secure`, `SameSite=Lax`, `Path=/`; `src/helpers/session-management/cookies.ts`):

   | Cookie | Holds | Readable by scripts | Expires |
   | --- | --- | --- | --- |
   | `__Host-AUTH_SESSION` | the access token | no (`httpOnly`) | with the access token (15 minutes by default) |
   | `__Host-AUTH_REFRESH` | the refresh token | no (`httpOnly`) | with the session (30 days after the last renewal, at most 90 days after the login) |
   | `__Host-CSRF_TOKEN` | the session's CSRF token (not a credential) | yes (pages copy it into `X-CSRF-Token`) | with the session |
   | `__Host-AUTH_STATUS` | `authenticated` | yes (UI hint) | with the session |

   The `__Host-` prefix (P29 round 2): browsers accept these cookies only Secure, with `Path=/`, without `Domain` and from this host over HTTPS, so a sibling subdomain or a plain-HTTP response cannot plant a session cookie. The names live in `@nizar-repo/auth-types/security/cookies`. The server reads them through `sessionCookie` / the proxy's session resolution, which treat two cookies of one name as no session (fail closed), as the APIs do.

   `AUTH_REFRESH` keeps `Path=/`: the proxy renews the session on every page and the server routes renew it too, so a narrower path would break server-side renewal. The cookies of earlier versions (`API_TOKEN`, and the unprefixed `AUTH_SESSION`, `AUTH_REFRESH`, `CSRF_TOKEN`, `AUTH_STATUS`) are never read or written again: every cookie write deletes them, and the proxy deletes them on any request that still sends them.
3. `GET /api/session` answers `{ authenticated, claims }` without any side effect (no renewal): `claims` (user id, email, role name and access resources, practice id, access token expiry; `username` and `sessionExpiresAt` are null there) come from a valid access cookie; when it expired but a refresh cookie exists, `authenticated` is true and `claims` null. `PUT /api/session` renews the session with the refresh cookie (the auth API rotates the refresh token, re-reads the role and practice) and rewrites the cookies; it answers `{ sessionStatus: "SESSION_UPDATED", userData, claims }`, `SESSION_DELETED` (no refresh cookie, or the auth API refused it: the cookies are cleared) or 503 `SESSION_UNAVAILABLE` (the auth API could not be asked: the cookies stay). `DELETE /api/session` ends the session at the auth API (`POST /auth/logout` with the refresh cookie) and clears the cookies. `POST /api/session/everywhere` ("Sign out everywhere" on the profile page) calls `POST /auth/logout-all` with the session's access token, renewed first from the refresh cookie when it expired; when that renewal is refused (a stale or revoked refresh token), it calls `POST /auth/logout` with the refresh cookie instead, which ends the session of any genuine token of it. Then it clears the cookies: 200; 401 without any session cookie; 502 when the auth API could not be asked (the cookies stay).
4. **CSRF**: every route handler for POST, PUT, PATCH or DELETE starts with `refuseCrossSite(req)` (`src/helpers/requestProtection.server.ts`; a test calls every such handler of every route file from another origin). `Origin` must be one of the site's origins (`CORS_ORIGINS`, else the origin of `BASE_URL`, the same list as the APIs'); a missing one is refused; `Sec-Fetch-Site`, when sent, must be `same-origin`. When the request carries session cookies, `X-CSRF-Token` must be the session's CSRF token (the session id is the `sid` of the access cookie, verified, also once expired, else the id the refresh cookie starts with; duplicated or contradicting cookies are refused). Login and sign-up get the `Origin` check only (there is no session yet), which also stops login CSRF. A refusal is 403 `{ "message": "Request refused: cross-site request check failed" }`. In the browser, `fetchWithSession` and the session handlers add the header from the `CSRF_TOKEN` cookie (`src/helpers/csrf.ts`), read again for every call.
5. `AuthProvider` renews the session on load (`PUT`). `useAuthStatus` polls the `AUTH_STATUS` cookie every 5 seconds to drive the UI state.
6. `src/proxy.ts` (Next 16 proxy, formerly middleware; runs on the Node.js runtime) lets `/`, `/about-us`, `/doctors` and every path under `/doctors/`, `/api/session` and every path under `/api/session/`, `/api/application`, `/api/profile`, `/api/bookings` and every path under `/api/bookings/` through (these routes check and renew the session themselves and answer JSON). For every other path it verifies the `AUTH_SESSION` JWT with `JWT_SECRET_KEY` (read in `src/helpers/authStatus.server.ts`, which imports `server-only`, so no Client Component can bundle it). An access token that expired or has less than 10 seconds left is renewed from the `AUTH_REFRESH` cookie (`resolveProxySession`): the new cookies go on the response and on the request the page sees. A refused refresh token clears the cookies; when the auth API cannot be asked, a still valid access token is kept. Unauthenticated users are sent to `/login` (with `?next=`), and authenticated users who open `/login` or `/sign-up` are sent on. Absolute redirect targets are built on the site's origin (`siteOrigin` in `src/helpers/authRedirection.ts`): the browser's host (the `Host` header the gateway passes on) only when it is the host of one of the configured origins (`CORS_ORIGINS`, else `BASE_URL`), with that origin's scheme, else the first configured one; only in development with nothing configured the request URL's origin (Next builds its request URL from its own address, `http://localhost:3001`, not from `Host`). A forged `Host` header therefore never becomes a `Location`.
7. Server routes (`/api/profile`, `/api/bookings*`, `/api/application`) take the access token from `sessionToken()` (`src/helpers/session-management`), which renews it the same way; an API answer of 401 renews once more and retries once (`callApi`, `callPracticesApi`). They call the APIs with `Authorization: Bearer` (server code), so the APIs' CSRF check does not apply to them.
8. In the browser, calls to those routes go through `fetchWithSession` (`src/helpers/sessionFetch.ts`): a 401 renews once (`PUT /api/session`, shared by the calls waiting at the same time) and retries once; if that does not help, the visitor goes to `/login?next=<this page>`.
9. Several renewals at the same moment (the requests of one page load, two tabs) are safe: the auth API rotates the refresh token for one of them and answers the others with an access token only, and the browser's cookie jar keeps the rotated refresh token (`apps/APIs/auth/README.md`, "Parallel renewals"). The CSRF token depends only on the session, so it is the same before and after a renewal.

### The browser's address and the auth API's rate limits

The gateway also limits this app's own sign-in, sign-up, password and email routes (`POST`/`DELETE` on `/api/session`, `/api/session/sign-up`, `/api/session/everywhere`, `/api/password/forgot|reset`, `/api/email/confirm|resend`, `/api/profile/email`; about 2 per second per address, bursts of 100) before they reach this server. Its refusal is a `429` with `{ "message": "Too many attempts. Try again in a minute." }` and `Retry-After: 60`, the same shape as the auth API's, so the forms show it with no client code of their own (the password forms turn `Retry-After` into "in 1 minute"). `GET /api/session` and `PUT /api/session` (renewal; a 429 there leaves the cookies alone, like a 503) are not in that limit. See [../../nginx/README.md](../../nginx/README.md#rate-limit-on-the-sign-in-sign-up-password-and-email-routes); rebuild the development gateway image (`dev-env-web-1`) after pulling a change to it.

The auth API limits logins, sign-ups and failed renewals per client address. Since this server makes those calls, it forwards the address the gateway saw: Nginx sends `X-Forwarded-For: <whatever the browser sent>, <address Nginx saw>`; `src/helpers/clientAddress.ts` takes only that last entry (an IP address, else nothing) and sends it as the single `X-Forwarded-For` entry of its direct call to the auth API, which trusts exactly one hop from `TRUSTED_PROXIES` (loopback and 172.16.0.0/12 by default). A browser's own `X-Forwarded-For` entries are dropped here, so it cannot choose its address, and two browsers no longer share the Next server's allowance. This holds as long as browsers reach this server only through the gateway (in production the client container publishes no port; in development a process that calls port 3001 directly can choose its address, as it could on an API's own port).

## Booking (build step 5b)

- The doctor page asks the medical-histories API's public booking information on the server (`findBookingInfo`, no token). When it answers, "Book an appointment" lets anyone pick a reason and browse free times a week at a time within the horizon; the times are read by the browser straight from the gateway's public slots route (no token, per-visitor rate limit) and shown in the practice's time zone, named (`Intl` only). The times follow the chosen act: its duration is the length of the booking and the step between the times offered (a day may show 09:00, 09:45, 10:30); there is no practice-wide slot length.
- A signed-out visitor is sent to `/login?next=` or `/sign-up?next=` with the `/book` address of the choice; a signed-in account goes to `/book`. The proxy also adds `?next=` when it sends a signed-out visitor from a private page to `/login`, and sends a signed-in visitor on `/login?next=` there. A return path is followed only when `safeReturnPath` (`src/helpers/returnPath.ts`) accepts it: one leading `/` (never `//`), no backslash, no control character or space, the same origin once parsed, never `/login` or `/sign-up`.
- `/book` checks the profile first (an incomplete one goes to `/profile?next=<this /book address>`), then shows the doctor, practice, reason, time and price with an optional note, and books through `/api/bookings`. A 409 shows the message and the day's free times again.
- `/appointments` lists the account's appointments, names the doctor and practice from the practices API's public `GET /public/doctors-by-id` (read by the browser, no token) or "Your dentist" when the doctor is no longer public, and cancels after an inline confirmation.
- The session token never reaches the browser for these calls: `/api/profile` and `/api/bookings` read the httpOnly `AUTH_SESSION` cookie on the server, renewed from `AUTH_REFRESH` when it expired (`src/helpers/session-management`, `src/helpers/patientApi.server.ts`).
- The navbar links a signed-in account to "My appointments" and "Profile".
- Linked records (build step 6a): appointments the practice entered in its patient record of this account (shown because the practice linked the account to that record; `linkedRecord` in the answer) are marked "From your record at this practice", are never cancellable online, and offer "Remove my connection to this practice". After an inline confirmation that explains what disappears (those appointments, not the account's own bookings), the browser calls `POST /api/bookings/:id/unlink`, which reads the session cookie on the server and calls the medical-histories API's `POST /bookings/:id/unlink`; the list is then loaded again.

## Act names and prices (build step 6b)

My appointments shows, for each appointment, the acts with the name and price the API stored on the appointment when it was made (`acts` of `GET /bookings/mine`); no code path reads the practice's current acts for an appointment, so renaming, re-pricing or archiving an act never changes what the patient sees.

## Email confirmation (email step 2)

- After sign-up a patient lands on `/confirm-email` ("check your inbox", the return path kept as `?next=`). While the account's address is not confirmed, every page of the `(app)` group shows a notice that cannot be dismissed, with "Send the link again" and its result (`src/Components/EmailConfirmation`).
- The link opens `/confirm-email#token=...`. The page takes the token out of the address bar (`history.replaceState`) as soon as its code loads and keeps it in memory. It confirms nothing by itself: it says what the link does, that the visitor should confirm only if they created the account (or asked for the change of address), and posts the token in the body of `POST /api/email/confirm` (no Referer) only when "Confirm this email address" is pressed. So a mail scanner that opens links and runs the page, or a click out of habit, confirms nothing. Then it shows success or the one fixed failure with a way to get a new link (or to sign in for one). The token never goes into a query string, a log or analytics; the page is sent with `Referrer-Policy: no-referrer` (`next.config.js`, and the page's metadata). `/api/email/confirm` needs no session (the link may be opened in another browser): only the Origin is checked, as for login (`refuseCrossSite(req, { session: "ignore" })`); it calls the auth API directly with the browser's address (its rate limit). The gateway closes the auth API's own route, so this is the only way in for a browser.
- **One place keeps the claim current** (`src/helpers/sessionFetch.ts`): when one of the account's calls meets the 403 of an unconfirmed address, `fetchWithSession` renews the session once (`PUT /api/session`) and, if the new token says the address is confirmed now (confirmed in another tab or browser), sends the call once more. Every renewal is announced to the page (`SESSION_RENEWED_EVENT`), which updates the claims; each page load renews the session anyway, and the notice renews it when the tab comes back into view (at most every 30 seconds). `GET /api/session` answers `emailConfirmed` with the other claims.
- The booking step and the application form show what to do and "Send the link again" instead of a raw 403 (`ConfirmEmailPrompt`); the application page says it up front for an unconfirmed account. A dentist who signs up unconfirmed lands on `/application` with the application kept, filled in (the draft), to send once confirmed.
- The profile (`EmailSettings`) shows whether the address is confirmed, a pending new address with "Send again" and "Cancel the change", and the form to ask for a new address with the current password; it explains that the change takes effect once the link sent to the new address is used. Its routes call the auth API directly with the session's token and the browser's address (a wrong password counts like a failed login).

## Password reset (email step 3)

- The sign-in form (`@nizar-repo/authenticator` `LoginForm`, in this app and in the dashboard) links to `/forgot-password` with a plain link, so it works from the dashboard too.
- `/forgot-password` posts `{ email }` to `/api/password/forgot` and shows the one message whatever the answer (the auth API answers the same whether an account uses the address or not); a 429 (too many from this network) is said in plain words with the wait.
- The email's link opens `/reset-password#token=...`. The page takes the token out of the address bar as soon as its code loads (`src/helpers/linkToken.ts`, shared with `/confirm-email`) and keeps it in memory. It shows `NewPasswordForm` (`@nizar-repo/authenticator`: the sign-up form's password rules and messages, `passwordRules.ts`) and posts the token and the new password in the body of `POST /api/password/reset` (no Referer) only when the form is submitted. A password the API refuses keeps the form and the token (the link is not used by it); success says every device was signed out and links to the sign-in page; the one fixed failure offers a new link. Without a token the page explains and links to `/forgot-password`. The page is sent with `Referrer-Policy: no-referrer`.
- Both routes need no session: only the Origin is checked, as for login, and they call the auth API directly with the browser's address (its rate limits). The gateway closes the auth API's own routes. Neither sets a cookie: the reset signs nobody in.

## Sign-up as patient or dentist, and the application page

- `/sign-up` starts with a choice: "I am a patient" or "I am a dentist". Both create the same account with the same sign-up call (username, email, the password as typed); the server never receives which one was chosen, and every new account is a `USER`.
- A patient lands on `/confirm-email` ("check your inbox"), with the return path kept.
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
| `JWT_SECRET_KEY`             | yes      | Secret used by the proxy to verify the `AUTH_SESSION` JWT and to derive the CSRF token; the same value as the APIs. Server code only. |
| `AUTH_API_URL`               | no       | Where this server calls the auth API directly (login, sign-up, renewals, logout), up to `/api`: default `http://localhost:4001/api`, `http://auth:3000/api` in production. Never the gateway: the auth API must see this server as the trusted hop. |
| `CORS_ORIGINS`, `BASE_URL`   | no       | The site's origins for the CSRF origin check (the same list as the APIs'): `CORS_ORIGINS`, else the origin of `BASE_URL`, else `https://localhost:3000`. `pnpm start` passes them from the root `.env`. |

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
