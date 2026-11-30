# @nizar-repo/e2e

End-to-end tests: [Playwright](https://playwright.dev) drives a real browser through the Nginx gateway against the whole stack (client, dashboard and the four APIs), on a disposable test database.

```bash
pnpm test:e2e                      # from the repo root: starts what is missing, runs everything, cleans up
pnpm test:e2e patients             # only the files whose name matches
pnpm test:e2e --headed --workers=1 # watch it
```

Needs Docker running and nothing else: no `.env` file, no running dev stack, no manual set-up.

## What one run does

Global set-up (`src/global-setup.ts`, `src/stack.ts`):

1. Cleans up an earlier run that was killed before its teardown (its state is in `.stack/run.json`), unless that run's Playwright process is still alive, in which case it stops: two runs cannot share the ports.
2. Fails fast, naming the process, when any of the ports 3001, 3002, 4001, 4005, 4006, 4007 is taken (for example by your own `pnpm start`). The suite never runs against a stack it did not start.
3. Makes sure the development TLS certificate exists (`node scripts/dev-cert.mjs`, the same as `pnpm certs`): the gateway mounts `nginx/cert` and the dashboard's Vite server reads it, and neither is in git. A valid certificate is left as it is; otherwise one is generated with openssl, or with openssl inside the gateway's Nginx image when openssl is not installed (needs Docker, which the suite needs anyway).
4. Starts the test database (`dental-clinic-test-database`, port 27018, from `dev-env/docker-compose.test.yml`) if it is not running.
5. Chooses the gateway (see below).
6. Starts the six apps, each with its own `start` script and a complete set of environment variables (`appEnvironment` in `src/stack.ts`): the run's own databases `e2e_<runId>_auth`, `e2e_<runId>_patients`, `e2e_<runId>_medical_histories` and `e2e_<runId>_practices` on the test server, the test-only JWT secret (`JWT_SECRET_KEY`, the same variable for the APIs and the client), the test administrator the auth API seeds at first boot, `CORS_ORIGINS` listing the gateway origins of the run (`https://localhost:3000` and, when it differs, the test gateway's), and the login and sign-up rate limits: the address-wide ones raised out of reach, because one run signs up and logs in many accounts from one address, and the per-email one at its default of 5 (`LOGIN_LIMIT_PER_EMAIL` in `src/config.ts`). Process environment wins over the apps' `.env` files, and every variable of the `.env.example` files is set, so nothing comes from a developer's `.env`. Logs go to `.stack/logs/`.
7. Runs the **isolation guard** (`src/guard.ts`): it creates an account, an act and a patient through the gateway, and (as the seeded administrator, who belongs to the first practice) writes a marker phone number on the first practice, and fails the run unless each one is found in that API's run database on 127.0.0.1:27018; it checks that the client accepts a token signed with the test secret. Then it deletes what it made and clears the marker.

Global teardown kills every process tree the run started (on Windows, also whatever still listens on the six ports, since Turbo-style children can outlive their parent), waits until the six ports are free, drops the run's databases (only names starting with `e2e_<runId>_`) and checks none is left, and removes the test containers this run started. Containers that were already running are left as they were.

Playwright's `webServer` option is not used: Playwright stops web servers only after global teardown, so the teardown could not check the ports or drop the databases after the apps stopped.

## The gateway

The apps call each other through `https://localhost:3000` (hard-coded in `packages/SDK/server-sdk`), so port 3000 must be an Nginx gateway.

- By default the run starts the test project's own gateway, `dental-clinic-test-gateway`, built from `dockerfiles/dockerfile.proxy-balancer` with the repo's current `nginx/` config and mounting the generated certificate folder `nginx/cert` read-only (the image contains no key; compose profile `gateway`; `pnpm test:db:up` does not start it). On port 3000 when that is free, as in CI. When port 3000 is taken by another Nginx gateway (locally, your `dev-env-web-1`), the test gateway listens on `E2E_GATEWAY_PORT` (default 3443): the browser and the tests use it, while the apps' own server-to-server calls still go through port 3000, which is used read-only (it holds no data).
- A test gateway that is already running (for example started by the CI workflow, which runs `pnpm certs` first) is used as it is.
- `E2E_GATEWAY=existing` uses whatever gateway is on port 3000, as it is. Use it to check your own gateway image; it must have been rebuilt from the current `nginx/` config.

The developer's containers (`dev-env-web-1`, `dev-env-database-1`) are never started, stopped or recreated, and the developer's database on 27017 is never contacted.

## Browser

No browser is downloaded on a developer machine. Locally the tests use an installed browser channel: `msedge` on Windows. In CI (`CI` set) they use Playwright's own Chromium, which the workflow installs with `playwright install --with-deps chromium`. `E2E_BROWSER_CHANNEL` overrides the choice: `msedge`, `chrome`, ... or `chromium` for Playwright's managed Chromium (run `pnpm --filter @nizar-repo/e2e exec playwright install chromium` once first). On macOS and Linux without `CI`, the default is the managed Chromium, so set `E2E_BROWSER_CHANNEL=chrome` (or install Chromium).

`@playwright/test` has no install script; nothing is downloaded at `pnpm install`.

## Tests

| File | Covers |
| --- | --- |
| `empty-database.spec.ts` | Empty states of the patients and acts lists. Its own project, run alone before all others, because these lists are shared by every test. |
| `accounts.spec.ts` | Sign-up, the waiting page and the 403 for an account without a role, granting DOCTOR and "Check again", DOCTOR refused on user and role administration, a DOCTOR session through the gateway, duplicate email, wrong password and unknown email, sessions shared by both apps (logout, login), redirects. |
| `passwords.spec.ts` | A legacy SHA-256 password signs in and is upgraded to scrypt. |
| `patients.spec.ts` | Create with validation, search (apostrophe, literal `&`), sort, pagination, edit, archive with confirm (the exact question), found under "Show archived" with its appointments page saying "Archived patient", restore. |
| `acts.spec.ts` | Create with validation, search with `&`, edit, archive with confirm (the exact question) and restore under "Show archived", duplicate name error from the API. |
| `archive-and-snapshots.spec.ts` | A doctor enters an appointment with an act, renames and re-prices the act, then archives it: the appointment still shows the old name and price (page and API), the act is gone from the list and from a new appointment's choices, the edit page shows it as "(archived)" with the stored values; after a restore it is listed and offered again with its new name and price, and the appointment is unchanged. A patient is archived, leaves the list, is found under "Show archived" and restored. |
| `appointments.spec.ts` | Empty history, add with two procedures and the total cost rules, a start time, a duration and the status, edit (a new start keeps the duration), delete with the list refreshed in place. |
| `rate-limit.spec.ts` | Five wrong passwords for one account, then the client and the dashboard show "Too many attempts", and the API refuses even the right password (429). Uses its own account, so it cannot lock out another test. |
| `practices.spec.ts` | A doctor placed in the first practice by an administrator (admin route `PATCH /users/:id`, the token then carries `practiceId`) opens the Practice page, renames the practice and sees the new name after a reload; an administrator suspends (with confirm) and reactivates it on the All practices page. The Practice page labels the slug "Web name". Runs serially and restores the first practice's name and status at the end, since the whole run shares it. |
| `practice-isolation.spec.ts` | Two practices through the gateway: a second practice is written into the run's practices database (there is no create route yet) and gets its own doctor. That doctor's API calls list and count none of the first practice's patients and acts, answer 404 for its patient, act, medical history and appointment (read, change, delete), and nothing changes; it may reuse the same patient identity and act name in its own practice, its patient's medical history is created in its practice, and the first practice's act cannot be booked there (422). In the dashboard its lists show only its own. A doctor in no practice gets 403 "No practice" from the APIs and the No practice notice on the patients and acts pages, until an administrator places it in a practice. |
| `doctor-applications.spec.ts` | A dentist signs up through the client ("I am a dentist", with the practice details), lands on "under review", is a USER with no practice and gets "Waiting for access" in the dashboard; the client navbar links to "My application". The administrator opens the application on the dashboard's Applications page and approves it (with confirm); exactly one practice exists with the application's details and the application shows the role granted (the practices API asked the auth API through the gateway with its service token). The dentist clicks "Open the dashboard" (session refresh), its token carries DOCTOR and the new practice, the Practice page shows the new name, and the first practice's patient is not visible (API and list). A second dentist is rejected with a reason in the dashboard and sees the reason and the pre-filled form on its application page. |
| `doctor-profiles.spec.ts` | A dentist applies through the API and an administrator approves it, so the doctor has its own new practice. The doctor opens the dashboard's Public profile page, fills display name, title, a suggested speciality, a typed language and a bio, lists the profile and saves; the page shows its public address. A visitor without a session opens the home page, follows "Find a dentist" in the For patients section, searches by the practice's (unique) city, finds exactly this doctor, opens its page and sees the practice's name and phone; the public API answers exactly the public keys, `doctorId` (the doctor's account id) included. After the administrator suspends the practice through the API, the search shows "No dentist found" and the doctor page answers 404 ("Doctor not found"), in the browser and in the API. |
| `working-hours.spec.ts` | A dentist applies through the API and an administrator approves it, so the doctor has its own new practice (default time zone Africa/Tunis); the doctor creates an act through the API. In the dashboard the doctor adds a 09:00-12:00 range on every weekday on the Working hours page and saves, adds a closed day three days ahead with a reason, marks the act "Bookable online" on its edit page, and switches "Online booking" on on the Booking settings page (the public booking info answers 404 before that). Through the gateway without a token, the booking info lists exactly the act, and the slots of three days are the six morning times of the first and third day and none of the closed day. After the administrator suspends the practice through the API, both public routes answer 404 "Booking not available"; after reactivation they answer the same slots again. |
| `online-booking.spec.ts` | A dentist applies through the API and an administrator approves it; through the API the doctor sets 09:00-12:00 every day, makes an act bookable, switches online booking on and lists a public profile. A visitor without a session opens the doctor page, picks the reason and 09:00 two days ahead (shown in Africa/Tunis), follows "Create an account", signs up as a patient, is sent to complete the profile (the return path brings it back), confirms the booking with a note and finds it in My appointments with the doctor's name and the practice's phone. The public slots then lack that time; the doctor sees the booking under Online bookings in the dashboard with the patient's name, phone and note; the patient cancels; the time is offered again and the doctor's list (after a reload, and the API) shows it cancelled by the patient. |
| `link-accounts.spec.ts` | A dentist applies and is approved through the API, sets hours, a bookable check-up and online booking, and enters a patient record (name, birth date, phone) with a past filling that carries a private note. That person signs up and fills in the profile (API), signs in and books through the `/book` page; My appointments shows only that booking. The doctor opens Online bookings, sees "Not in a patient record yet", opens "Link to a patient", sees the record as a possible match on name, birth date and phone, links it and accepts the native confirmation, whose text names both sides; the row now names the record and links to its appointments page. The patient's My appointments then also shows the past filling "From your record at this practice", without the note (also checked in the API's answer). The patient books again; the doctor's list shows it already in the record (and the API answers `linked: true` with the record). The patient removes the connection after the confirmation; the past filling is gone and both own bookings stay. |
| `cross-cutting.spec.ts` | Theme toggle and reload, an explicit theme surviving a system theme change, the login form by keyboard, error toasts. |

Every test also fails on an uncaught page error or a console error (`consoleErrors` fixture in `tests/support/fixtures.ts`). There is no global allow-list; a test that provokes a failing request on purpose (the browser logs a refused login's 401) allows exactly that message.

Tests drive the UI by role, label and visible text. The API (`tests/support/api.ts`) is used only for set-up that is not the subject of the test, such as an administrator granting a role, and to check server-side effects; the database (`src/db.ts`) only to store a legacy password and to read stored values.

### Isolation and parallelism

Each test creates the data it needs with unique names and searches for it, so tests do not depend on order and run in parallel, also within a file. The only exception is the empty-state project above. Each worker has its own DOCTOR account (`doctor` fixture), placed by the administrator in the first practice, the seeded administrator's, so it sees the clinical data the `admin` fixture creates. An account a test makes for clinical pages needs a practice too (`setPractice`), or the APIs answer 403 "No practice". The login rate limit counts failed logins per email and address (5 in 15 minutes): the suite types a wrong password for a worker's doctor at most three times in all (`accounts.spec.ts` twice, `cross-cutting.spec.ts` once), and `rate-limit.spec.ts` locks out only its own account. A new test that types wrong passwords should use its own account too.

Workers: 4 locally, 2 in CI (`E2E_WORKERS` overrides). The six development servers, which compile on request, are the bottleneck; with 16 workers page loads timed out.

Locally a failed test is retried once and reported as "flaky": on Windows, Docker Desktop occasionally drops the gateway's TCP connection to the Next dev server (Nginx logs "upstream timed out while connecting to upstream"; about 1 connection in 600 under load, and the same lines appear in the development gateway's logs). In CI there are no retries.

### Output

`test-results/` (traces and screenshots of failed tests only), `playwright-report/` (kept only when the run did not pass) and `.stack/` (app and gateway logs, run state) are ignored by git and ESLint. Open a trace with `pnpm --filter @nizar-repo/e2e exec playwright show-trace <path to trace.zip>`.

## Test-only values

`src/config.ts` holds the test administrator, the test JWT secret and the test database credentials. All are fake and protect nothing; never put a real secret there.
