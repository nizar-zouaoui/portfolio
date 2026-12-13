# Brand book

The rules of the Dentini look: voice, colour, type, space, states, icons, the layout of both apps, light and dark, accessibility. Token names below are the names in `tokens.json` (used in code as `var(--<name>)`).

Dentini is dental clinic management: patients, treatments, appointments and payments in one place. It has two faces that share one look:

- **The patient site** (served at `/`): anyone finds a dentist and sees the practice; a signed-in patient books online, sees "My appointments" and keeps a profile; a dentist applies to run a practice. Readers are patients, often nervous, often on a phone.
- **The dashboard** (served at `/dashboard`): dentists and administrators run the practice: patients, acts, online bookings, calendar, practice settings, and (administrators) all practices and applications. Readers are staff working a long day at a desk.

The look is "clinical calm": one teal-green carries every action; everything else is quiet: near-white grounds with a cool tint, thin lines, soft shadows used sparingly, rounded shapes and generous space. Status colours are softened and kept apart by lightness, dot shape and border, never by hue alone.

## Voice and wording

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

## Colour

Use tokens only. Light is the first theme; dark switches every token inside `[data-theme="dark"]`.

- **Grounds**: the page is `bg`. Cards, navbar, footer, sidebar, top bar, inputs and table bodies are `surface`. Menus, dialogs and toasts are `surface-raised`. Table headers, hovered rows, hovered nav items and quiet fills are `surface-muted`.
- **Lines**: decorative lines (card edges, dividers, row lines) are `border`. Anything you operate has a `border-control` edge (3:1), darkening to `border-control-hover` on hover.
- **Text, three levels**: `text` for main text and headings; `text-muted` for descriptions and secondary lines; `text-subtle` for help, captions, placeholders and counts. Each holds 4.5:1 on `bg`, `surface`, `surface-raised`, `surface-muted` and `primary-soft` in both themes. Disabled labels are `text-disabled` on `fill-disabled`.
- **Primary**: `primary` fills the main action, the switch when on, checked boxes, the selected chip edge and the brand tile; text on it is `on-primary` (white in light, near-black in dark). Hover `primary-hover`, pressed `primary-pressed`. Teal words (links, quiet buttons, the current nav item) are `primary-text`. The soft tint `primary-soft` marks current and selected things; `primary-soft-strong` is its pressed and halo step. Use teal for action and "current", never for decoration.
- **Feedback tones**: each of `success`, `warning`, `error`, `info` has a word colour (`success`...), a soft ground (`success-soft`...) and an edge (`success-border`...). A notice or badge is soft ground + edge + word in the tone colour; a notice's title is `text`, its body `text-muted`.
- **Destructive**: `danger` fills the destructive button (text `on-danger`, hover `danger-hover`), draws the destructive outline and quiet labels, and the border of an invalid field. Error messages are `error`.
- **The four appointment states**: Booked `status-booked` (blue, solid dot, info badge); Completed `status-completed` (darker green, solid dot, success badge); No-show `status-noshow` (lighter amber, solid dot, warning badge); Cancelled `status-cancelled` (hollow ring dot on a dashed neutral badge). Calendar blocks use the same colour as their left edge on the matching soft ground. The word is always shown.
- **Overlay**: dialogs and the phone drawer sit over `scrim`.

## Type

One family: **Nunito Sans** (a free font; its files are committed in the repo and served by the app itself, never loaded from Google Fonts or another third party at runtime), weights 400, 600 and 700. Regular and semibold do most of the work; bold is for headings, names, the current nav item and the wordmark. Use tabular figures (`font-variant-numeric: tabular-nums`) for times, prices and phone numbers in tables.

- Scale: `text-display` 48/56, `text-h1` 32/40, `text-h2` 24/32, `text-h3` 18/26 semibold, `text-body` 16/26, `text-small` 14/22, `text-label` 14/20 semibold, `text-caption` 13/18, `text-overline` 12/16 bold capitals.
- Layout sizes: landing hero `text-hero` (56/64; `text-hero-phone` 38/44) with `text-lead` under it; landing sections `text-section` (36/44; 28/36 on a phone) with `text-intro`; dashboard page headers `text-page-title` (28/36; 26/32 on a phone). Controls: `text-control` 15px semibold (md buttons, nav items, menu rows), 14px for sm, 16px for lg.
- Headings are bold with slight negative tracking (-1% to -2.5%, bigger means tighter). Body text is never bold for emphasis; use a heading or a label.
- Line length: keep reading text under about 72 characters (hero text max 520px, section intros max 640px).

## Space, shape and depth

- **Spacing** is an 8px base: `space-4`, `space-8`, `space-12`, `space-16`, `space-24`, `space-32`, `space-48`, `space-64`, `space-96`. The in-between steps `space-2`, `space-6`, `space-10`, `space-14`, `space-20`, `space-28`, `space-40` exist because the chosen direction (A, Clinical calm) uses them in specific places (icon gaps, chip sides, card padding); do not invent others. Generous by default: cards pad 24 (dashboard) to 28 (landing), page gutters 32, sections 48 to 96 apart.
- **Radius**: controls get `radius-10` (sm `radius-8`, lg `radius-12`); things that hold content get `radius-14` (cards, tables, toasts), `radius-16` (menus, landing cards) and `radius-20` (dialogs); small status shapes are `radius-full` (badges, avatars, switches). Checkboxes `radius-6`.
- **Lines** are 1px (`line`) everywhere; 1.5px (`line-strong`) only for selection marks.
- **Elevation** has three levels and lines do most of the separating. Flat (border only): page sections, table rows. `shadow-1`: cards, buttons, navbar. `shadow-2`: hovered card, tooltip. `shadow-3`: menus, dialogs, toasts. Pressed buttons drop their shadow.

## Focus and states

- **Focus**: a 2px `focus` ring with a 2px gap that follows the corners, on every button, link, nav item and chip. Inputs instead take a `primary` border and a soft 3px `primary-soft-strong` halo (invalid: `danger` border, `error-soft` halo). Menu rows get the ring inside the row. Never remove a focus mark.
- **Hover** darkens a fill or adds a tint: `primary-hover`; `surface-muted` behind secondary buttons, rows and nav items; `primary-soft` behind quiet buttons; `error-soft` behind destructive outline and quiet buttons.
- **Pressed** sinks 1px, drops the shadow and deepens the fill.
- **Current** (the page you are on): `primary-soft` pill with a bold `primary-text` word and icon, plus `aria-current="page"`.
- **Selected** (chip, radio row): `primary-soft` with a 1.5px `primary` edge and a check mark.
- **Loading** keeps the control's look and label (or its "...ing" form) and shows the turning spinner icon; tables show skeleton rows; a page loader keeps the shell.
- **Disabled** goes flat: `fill-disabled` with `text-disabled`, no shadow. Prefer explaining over disabling.

## Iconography

- One set of 44 rounded line icons drawn for Dentini, used as inline SVG: a 24px grid, 1.5px stroke, round caps and joins, no fills. Icons take the colour of their text (`currentColor`).
- Sizes: 16 in sm buttons and table meta, 18 by default (md buttons, inputs, top bar), 20 in the sidebar, navbar, notices and toasts, 22 in the collapsed rail, 24 in page-header tiles and empty states, 28 in landing feature tiles.
- Icons repeat a word; they never replace one, except in icon-only buttons, which carry an `aria-label` and a tooltip. Decorative icons are `aria-hidden="true"`.
- Fixed meanings: `users` Patients, `clipboard-list` Acts, `calendar-check` Online bookings, `calendar` Calendar and appointments, `office-building` Practice, `user-circle` Profile and Public profile, `clock` Working hours, `sliders` Booking settings, `buildings` All practices, `id-card` Applications; tones `info`, `check-circle`, `alert`, `x-circle`.
- Tone icons sit in tiles or discs: `primary-soft` square tiles (radius 12 to 14) for features and page headers, round tone discs (`error-soft` etc.) in confirm dialogs.
- No dental clip-art, no tooth, no photos of teeth. The landing picture is the product itself (a booking preview built from real components).

## Layout: the patient site

- **Desktop**: a `surface` navbar `navbar-height` (72px) high with a `border` bottom line; content centred at `content-max` (1200px) with 32px sides. Left: the brand link (32px mark + "Dentini" 20px bold). Then the links Home, Find a dentist, About us (40px pills, 0 14px padding, 4px apart; current = `primary-soft` pill, bold `primary-text`). Right: the three-way theme switch (light, dark, system), then "Sign in" (primary md) or the account button (avatar initials in a `primary-soft` disc, the name, a chevron).
- **Account menu**: a 304px `surface-raised` panel, radius 16, `shadow-3`; header with a 44px avatar, name and email; 44px rows with icons: Find a dentist, My appointments, Profile, Dashboard (with an arrow-up-right, it leads to the other app); the current page is a `primary-soft` pill; "Sign out" is a plain row with the `sign-out` icon under a divider.
- **Page**: the ground is `bg`; sections alternate `bg` and `surface` with a `border` line between. Landing hero padding 88px top, 96px bottom; sections 96px. A form (sign in, profile, booking details) sits in a card at most `content-form` (576px) wide; long reading text (About us, a dentist's bio) is at most `content-reading` (768px) wide.
- **Footer**: `surface` with a top line, padding 56px 32px. The brand and the tagline, then three columns with overline titles: For patients (Find a dentist, My appointments), For dentists (Sign up as a dentist, Go to the dashboard), Dentini (About us, Sign in). Links 15px semibold.
- **Phone**: a 64px bar with the brand on the left and a 44px menu button (bordered, radius 12) on the right that opens one drop-down sheet with the links, the account section, Theme, and Sign in or Sign out. Sections pad 32px 20px. Buttons go lg (48px) and full width, stacked, main action first. Cards pad 20.
- The "confirm your email" warning bar sits under the navbar, full width, in the warning tone.

## Layout: the dashboard

- **Desktop**: a sidebar of `sidebar-width` (264px) on `surface` with a right `border` line; next to it a 64px `surface` top bar with a bottom line; then the main area on `bg` with padding 32px 40px 48px, max `dashboard-content-max` (1280px).
- **Sidebar**: the brand (30px mark, "Dentini" 19px bold and a small "Dashboard" tag), then eleven items in three groups with overline titles, each group in the code's order: **Clinic** (Home, Patients, Acts, Online bookings, Calendar), **Practice** (Practice, Public profile, Working hours, Booking settings), **Administration** (All practices, Applications; administrators only). Items are 40px with a 20px icon; current = `primary-soft` pill with a bold `primary-text` word; hover = `surface-muted`. Online bookings shows a count pill in `primary`. At the foot, the practice block (name, "Tunis · Africa/Tunis") on `surface-muted`, radius 12.
- **Collapsed**: a 76px rail (`rail-width`) of icons; groups split by thin lines; the name shows in a tooltip (`inverse` ground).
- **Top bar**: left, the collapse button and a breadcrumb ("Clinic > Patients", parent `text-subtle`, current semibold `text`); right, the theme switch, a divider, and the user button (avatar, name, role "Dentist"). The user menu (320px) holds name, email and a role chip, then "Patient site", a Theme row and "Sign out".
- **Page header**: a 48px `primary-soft` icon tile (radius 14), the h1 in `text-page-title` with a count under it ("11 patients"), and the main action on the right ("Add patient").
- **Tables** sit in a `surface` card (radius 14, `shadow-1`) with a toolbar (search 320px, "Show archived" switch), a `surface-muted` 44px header row with sort buttons, rows with 14px 16px cells, quiet row actions (Appointments, Edit, and destructive quiet Archive), and a pager ("Showing 8 of 11 patients", "Previous", "Page 1 of 2", "Next").
- **Phone**: a 64px bar with the menu button, the brand and the avatar button; the sidebar becomes a drawer (264px) over `scrim`; main padding 20px 16px; the page title drops to `text-page-title-phone`; the main action becomes a full-width lg button; the table becomes a list of cards (avatar, name as the link, phone, email or "No email", birth date and age, and the three actions as a 48px row along the card's foot); search is 48px high; "Show archived" is a 44px switch row.

## Light and dark

- Every page supports light, dark and "system"; the switch is a visible three-way control (icons with screen-reader labels), in the navbar, the top bar and the dashboard user menu.
- Dark is blue-green charcoal in three steps: `bg`, `surface`, `surface-raised`. The primary turns light teal with dark text (`on-primary`); status tints go deep and their words go light. Do not invert by hand or write theme-specific colours: the same tokens carry both themes.
- Pictures with fixed colours (the brand mark files) come in a light and a dark file; choose by theme.

## Accessibility

- Contrast: body text 4.5:1 and large text 3:1 on the grounds each token's note names, in both themes; control edges, focus rings, status dots and meaningful icons 3:1. These pairs are checked; do not put a text colour on a ground its note does not name.
- Never use colour alone: statuses carry a word (and a dot shape), errors carry an icon and a sentence, the current page carries `aria-current` and a bold word.
- Targets: 40px controls at desktop; 44px minimum on a phone (`target-min`), 48px buttons and search there.
- Real elements: `<button>` for actions, `<a href>` for navigation (a link may look like a button), `<label>` for every field (visible, above the control), `<table>` with `<th scope>` and `aria-sort` for lists, `role="switch"` for toggles, `role="alert"` for field errors, `role="dialog"`/`alertdialog` with a focus trap for dialogs.
- Every icon-only control has an `aria-label`; decorative icons and the brand mark next to its name are hidden from screen readers.
- Respect reduced motion: the spinner slows, nothing slides.
- Layouts work from 320px wide without a page-wide horizontal scrollbar; wide tables scroll inside their card or turn into card lists on phones.
