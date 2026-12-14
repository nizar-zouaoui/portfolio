# AGENTS.md

Dentini is a dental clinic app: a patient site (find a dentist, book online, my appointments, profile, apply as a dentist) and a dashboard for dentists and administrators (patients, acts, appointments, calendar, practice set-up, applications).
This file is the reference every AI agent (and every person) follows when working in this repo, above all the design rules. Read it first; it may be edited by the owner at any time, and the edited version is the rule.

## Map

A pnpm workspace with Turborepo; packages are named `@nizar-repo/*`. Details in the root `README.md` and each package's own README.

- `apps/client`: the patient site, Next.js (`@nizar-repo/client`). Read `apps/client/AGENTS.md` before Next.js work: this Next.js version differs from older ones.
- `apps/dashboard`: the practice dashboard, Vite, React and React Router, served at `/dashboard` (`@nizar-repo/dashboard`).
- `apps/APIs/*`: the APIs (auth, patients, medical-histories, practices, notifications). The 14 emails are in `apps/APIs/notifications/src/templates` (`layout.ts`, `registry.ts`, `render.ts`).
- `packages/browser/ui`, `packages/browser/Toast`, `packages/browser/Authenticator`: the shared React components (`@nizar-repo/ui`, `@nizar-repo/toast`, `@nizar-repo/authenticator`).
- `packages/configs`: shared Tailwind 4 setup (`config/tailwind`), ESLint, TypeScript and Vitest presets.
- `packages/node`, `packages/SDK`: server packages, API types and the typed API clients.
- `e2e`: the Playwright end-to-end suite (`@nizar-repo/e2e`).
- `docs/design`: the design reference (see below).

Tests live next to the code: `*.test.ts(x)` are unit tests (no database), `*.int.test.ts` are integration tests (need the test database). Vitest is the only unit and integration runner.

Commands (from the root; add `--filter <package-name>` to run one package, for example `pnpm --filter @nizar-repo/ui test:unit`):

```bash
pnpm typecheck      # tsc --noEmit in every TypeScript workspace
pnpm lint           # ESLint in every workspace
pnpm build
pnpm test:unit      # unit tests, no database needed
pnpm test:db:up     # start the disposable test database and test mail catcher, then:
pnpm test           # unit and integration tests
pnpm test:db:down
pnpm test:e2e       # end-to-end suite (see "Working in this repo")
pnpm seed:demo      # demo data for a running development stack (root README, "Demo data")
pnpm format         # prettier on *.ts, *.tsx, *.md
```

## Design rules

The whole look of both apps and the emails was redesigned and approved by the owner. The designs were made in a design tool outside this repo; `docs/design/` is the copy of record. Follow these rules; the details are in `docs/design/README.md` and the files it lists.

### Direction: Clinical calm

- One teal-green carries every action; everything else is quiet: near-white grounds with a cool tint, thin lines, soft shadows used sparingly, rounded shapes and generous space.
- Status colours are softened and kept apart by lightness, dot shape and border, never by hue alone.
- Use teal for action and "current", never for decoration. No dental clip-art, no tooth, no photos of teeth.
- Full reference: `docs/design/brand.md` (brand book), `docs/design/components/` (one guideline per component), `docs/design/pages.md` (page rules), `docs/design/flows.md` (every flow), `docs/design/stylesheet.md` (how the stylesheet is written).

### Tokens, themes, font

- Tokens only. Every colour, space, radius, shadow and size comes from a token (`var(--<name>)`); never write a hex, `rgb()` or named colour in the apps, and never a size off the scales. The source of the tokens is `docs/design/tokens.json`; the CSS variables are generated from it.
- Spacing is the 8px scale (`space-4` to `space-96`) plus the in-between steps the guidelines use (`space-2`, `6`, `10`, `14`, `20`, `28`, `40`); do not invent others. Type uses the type classes (`text-body`, `text-page-title` and the rest).
- Light and dark both, plus "system": every page supports them through the same tokens (`[data-theme="dark"]` switches every token). Do not invert by hand or write theme-specific colours.
- Put text only on the grounds its token's note names: those pairs are contrast-checked in both themes.
- The font is Nunito Sans, weights 400, 600 and 700, from font files committed in the repo and served by the app itself. Never load it (or any asset) from a third party at runtime.

### Components

- Use the shared components (`packages/browser/ui` and the other browser packages) and their `dn-` classes, with the markup their guideline describes. Never restyle a component locally, never invent a variant, never write a `dn-` class that has no rule in the stylesheet.
- A need the system does not cover is added to the system first (its rule in the stylesheet, its guideline in `docs/design/components/`, its shared component), then used. Never improvise it on a page.
- Page layout around components uses Tailwind bound to the tokens (or token variables), never raw values.

### Pages

- Every page is designed for desktop and for a phone (390 wide); both must work. The phone form is designed for the phone (64px bar, sheet or drawer, lg full-width buttons with the main action first, tables as card lists), never a squeezed desktop. Nothing is cut off or overlapping; no page-wide horizontal scrollbar from 320px up.
- Two shells: the patient site's PatientShell (navbar or phone bar with its sheet, account menu, theme switch, warning bar, footer) and the dashboard's DashboardShell (sidebar, rail or phone drawer, top bar with breadcrumb and user menu, then the PageHeader). Pages fill the main area only.
- Every page has its states: loading inside the shell (the shell stays); empty (says what is missing, offers one way on; a failed load never looks like an empty list); validation (all field errors of a form shown together, under their fields); failure with a way on (retry, back, or what to do next); every dialog it opens.
- Never a raw technical message, never a dead end, never an error shown only as a short toast, never an action without feedback. A page that is one message (not found, no access, a link that did not work) is a PageMessage.
- Pages are complete flows: before changing a page, find every flow it is in (`docs/design/flows.md`) and keep each one whole, including the exact messages listed under "Same screen, other messages".

### Layout essentials (from the brand book)

- Patient site, desktop: a 72px `surface` navbar, content centred at `content-max` (1200px) with 32px sides; a form sits in a card at most `content-form` (576px) wide; long reading text at most `content-reading` (768px).
- Patient site, phone: a 64px bar with the brand and a 44px menu button that opens one drop-down sheet; sections pad 32px 20px; cards pad 20.
- Dashboard, desktop: a 264px sidebar, a 64px top bar, the main area on `bg` with padding 32px 40px 48px, at most `dashboard-content-max` (1280px).
- Dashboard sidebar: eleven items in three groups, in the code's order: Clinic (Home, Patients, Acts, Online bookings, Calendar), Practice (Practice, Public profile, Working hours, Booking settings), Administration (All practices, Applications; administrators only).
- Dashboard, phone: a 64px bar with the menu button, the brand and the avatar button; the sidebar becomes a drawer over `scrim`; main padding 20px 16px; the main action becomes a full-width lg button; tables become lists of cards.
- Grounds: the page is `bg`; cards, bars, inputs and table bodies are `surface`; menus, dialogs and toasts are `surface-raised`.
- States: current (the page you are on) is a `primary-soft` pill with a bold `primary-text` word and `aria-current="page"`; selected is `primary-soft` with a 1.5px `primary` edge and a check mark; loading keeps the control's look and label (or its "...ing" form) with the spinner; disabled goes flat. Prefer explaining over disabling.
- Icons: one set of 44 rounded line icons, inline SVG in `currentColor`; fixed meanings (`users` Patients, `clipboard-list` Acts, `calendar-check` Online bookings, `calendar` Calendar and appointments, and the rest in `brand.md`).
- The four appointment states: Booked (blue), Completed (green), No-show (amber), Cancelled (hollow ring, dashed neutral badge); the word is always shown.

### Phone tap sizes

- On a phone every control is at least 44px tall or has a 44px tap area (`target-min`); buttons and search are 48px (lg). Desktop controls are 40px. sm buttons are only for pointer-heavy dashboard tables.

### Wording and voice (from the brand book)

Write plain, short English, as a calm receptionist would say it. The product speaks to "you"; it never says "we" except in system messages ("We sent a link to ..."). Sentence case everywhere, including buttons and headings. No exclamation marks, no emoji, no jargon.

- **Buttons start with a verb and name the thing**: "Save patient", "Add act", "New appointment", "Confirm booking", "Send application", "Set new password", "Sign out everywhere". Use the product's verbs: Archive (patients, acts), Delete (appointments), Suspend / Reactivate (practices), Approve / Reject (applications), Restore, Unlink.
- **While working, say what is happening with "...ing"**: "Saving...", "Booking...", "Cancelling...", "Sending...", "Signing out...", "Loading your appointments...", "Loading the free times...".
- **Confirmations ask a question and the safe answer keeps things**: title "Cancel this appointment?", buttons "Cancel appointment" (destructive) and "Keep it"; "Remove the connection?" with "Remove connection".
- **Status words are fixed**: Booked, Completed, No-show, Cancelled ("by the patient", "by the practice"; on the patient site "by you"); Paid, Pending ("To pay at the practice" on the patient site), Free; Pending, Approved, Rejected; Active, Suspended; Archived.
- **Dates and times**: "Thu 3 Dec 2026, 09:00", "3 Dec 2026", birth date "17 Apr 1990", long day "Thursday 3 December", week range "Thu 3 Dec to Wed 9 Dec". 24-hour clock, the practice's time zone (Africa/Tunis) named where a time is booked.
- **Money**: the amount, then "DT": "40 DT", "40.500 DT". Durations "30 minutes", "1 hour 30 minutes" in forms, "1 h 30 min" in tables. Counts "1 patient", "11 patients".
- **Errors say what happened and what to do**: "Enter a valid email address", "The free times could not be loaded. Try again later or call the practice.", "Too many requests. Wait a moment and try again."
- **Empty states say what is missing and offer one way on**: "You have no appointments yet." + "Find a dentist"; "No dentist matches this search. Try another city, a shorter name or another speciality." + "Show all dentists"; in a table with a search: `Nothing matches "<term>".`
- **Help text explains why**: "The practice calls this number about your appointments.", "Tunisian number: the 8 digits, without the +216 prefix".
- Page titles: "{Page} - Dentini" on the patient site, "{Page} - Dashboard" in the dashboard.

Use the wording of the designs (`docs/design/flows.md` and the component guidelines) exactly. No em dashes in any text, copy, comments or docs.

### Emails

- One layout for all fourteen emails (`layout.ts`), described in `docs/design/pages.md`.
- Tables and inline styles only (plus one `<style>` block with one media query for the phone values); no images, no background images, no web-font file, no script, no tracking pixel.
- At most 600px wide (a 100% table with a 600px maximum), fluid below.
- Colours are literal hex values from the light-theme tokens, set on every cell; nothing transparent.
- One button per email; Nunito Sans first in the font stack, then Arial, Helvetica, sans-serif.

### Accessibility (recurring in the guidelines)

- Real elements: `<button>` for actions, `<a href>` for navigation (a link may look like a button), a visible `<label>` above every field, `<table>` with `<th scope>` and `aria-sort` for lists, `role="switch"` for toggles.
- Field errors: `role="alert"`, linked with `aria-describedby`, the control `aria-invalid="true"`; required fields `aria-required="true"`.
- Dialogs: `role="dialog"` (or `alertdialog` for a question) with `aria-modal` and a title; focus moves in, is trapped, returns to the trigger on close; Escape closes. In a destructive confirmation, focus starts on the safe button.
- Live messages: errors and warnings `role="alert"`, info, success and loading `role="status"`; a loading container is `aria-busy="true"`. Do not add a live role to a message that is on the page from the start.
- Every icon-only control has an `aria-label` (and a tooltip); decorative icons are `aria-hidden="true"`. Icons repeat a word, never replace one.
- Never colour alone: statuses carry a word and a dot shape, errors an icon and a sentence, the current page `aria-current="page"` and a bold word.
- Focus: never remove a focus mark (2px ring with a 2px gap; inputs a `primary` border and halo).
- Contrast: body text 4.5:1, large text 3:1, control edges, focus rings and meaningful icons 3:1, in both themes.
- Respect reduced motion: the spinner slows, nothing slides.

### Decision log (the owner's decisions)

- 2026-12-13: Direction A, Clinical calm, is the chosen look, with all of its new ideas (patient footer, visible light, dark and system switch, sidebar in three groups with a bookings count, a practice block and a breadcrumb, avatars, date tile, phone patient cards, quiet row actions, loaders inside the shell).
- 2026-12-13: The date tile is a square, not a rectangle.
- 2026-12-13: The calendar is a component of the design system (Calendar).
- 2026-12-13: Every page is designed on desktop and on a phone; the emails get one new layout.
- 2026-12-13: Pages are designed as complete flows, from start to finish: success, failure, navigation.
- 2026-12-13: Booking, on desktop and phone: a dentist's page shows only the days of the week with a free time first; a day's times show once the day is clicked.
- 2026-12-13: New ideas are built as the proposals were drawn: all proposals are built, except one that needs new server work (a new endpoint, a new field), which is listed with what it would need.
- 2026-12-13: The Nunito Sans font files are committed in the repo; no new package for them.
- 2026-12-14: These stay as built where they differ from the drawings: the calendar offers free times on closed time, with a warning; the first reason is picked by default on a dentist's page; required fields show a red star; date and date-time fields are the browser's own; Add patient starts with today's date as the birth date; acts and patients list newest first; a duration reads "1 hour", not "60 minutes".

## Changing the design

- The owner may edit this file and `docs/design/` at any time; from then on the edited version is the rule.
- A design change is made in `docs/design/` and in the stylesheet first (the guideline, the token in `tokens.json`, the stylesheet rule), then in the code. Never let the code drift from `docs/design/`.
- Add a dated line for every owner decision to the decision log above.

## Working in this repo

- Commits are made in the owner's name only: no AI attribution, no `Co-Authored-By` lines, no "generated with" lines.
- Work is delivered as stacked pull requests, one per phase or sub-phase, each building and verified.
- No new dependency without need. Never weaken the pnpm supply-chain settings in `pnpm-workspace.yaml`: a 7-day minimum release age that fails rather than falls back (`minimumReleaseAge: 10080`, `minimumReleaseAgeStrict: true`, unknown publish times refused), dependency install scripts blocked unless reviewed (`strictDepBuilds: true`, `allowBuilds`, `dangerouslyAllowAllBuilds: false`), no git or tarball sub-dependencies (`blockExoticSubdeps: true`), no provenance downgrades (`trustPolicy: no-downgrade`), the lockfile re-checked on install (`trustLockfile: false`), no automatic peer installs (`autoInstallPeers: false`), internal packages only through `workspace:*`. Read "Dependency safety" in the root `README.md` before adding one.
- Lint forbids explicit `any`, the forced casts `as never` and `as unknown as T`, and comments that silence the compiler (`@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`), in production code and tests.
- Every change keeps typecheck, lint, build and the tests passing. Update tests to new markup and wording; delete a test only when what it tested is gone.
- Never run the end-to-end suite against a developer's own stack or database: `pnpm test:e2e` starts its own apps on a disposable test database (port 27018) and test mail catcher, refuses to run while a developer's `pnpm start` holds the ports, and never touches the development containers or the database on 27017. Never run compose commands on `dev-env/docker-compose.yml` for tests. Details in `e2e/README.md`.
- Never read, print or commit `.env` files, keys or tokens.
