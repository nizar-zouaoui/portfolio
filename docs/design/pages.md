# Page rules

The rules every page of both apps follows. Use them when you build a page, change one or add one. The look of each part comes from the brand book (`brand.md`) and the component guidelines (`components/`); what happens on each page, step by step, is in `flows.md`.

## Coverage

- Every route has a design on desktop (drawn at 1440 wide) and on a phone (drawn at 390 wide): the 14 routes of the patient site with its not-found page, and the 21 routes of the dashboard. Both widths are the rule; a page is not done until it works at both.
- The phone page is designed for the phone, never a squeezed desktop: the 64px bar with a sheet (patient site) or a drawer (dashboard), lg full-width buttons with the main action first, tables as card lists.
- Light is the first theme. Dark uses the same tokens and was drawn for sample pages to prove it: the landing page, a dentist's page with booking, My appointments, the patient sign-up form, Patients, the Calendar and Working hours. Every other page must work in dark too, through the tokens alone.
- Nothing is cut off or overlapping at either width; text contrast is at least 4.5:1; layouts work from 320px wide without a page-wide horizontal scrollbar.

## Built from the design system only

- Use the shared components (their markup and `dn-` classes) as their guidelines say. Never restyle a component on a page, never invent a variant, never write a `dn-` class that has no rule in the stylesheet.
- Page layout around the components (sections, grids, columns, spacing between blocks) uses tokens only: spacing, radius, shadow, colour and size tokens (`content-max`, `content-form`, `content-reading`, `dashboard-content-max`) and the type classes (`text-hero`, `text-section`, `text-page-title`, `text-card-title`, `text-body`, `text-small`, `text-caption`, `text-overline` and the rest). No hex, `rgb()` or named colour anywhere.
- A need the system does not cover (a pattern you would otherwise repeat or fake) is added to the system first: its guideline in `components/`, its rules in the stylesheet, its component in the ui package. Then the page uses it. Never improvise it on the page.
- Recipes that need no new component: label and value summaries are Card rows (`dn-card__row`, `__term`, `__def`; `dn-card--terms-wide` for long labels, which puts the label above its value on a phone); a pager under a list with no card is the TablePager, centred; form-level messages, a pending email change and a "Confirmed" mark are Notice and Badge; the reason for the visit is RadioGroup cards; phone lists other than patients are a Card per item with header, rows and footer.

## The two shells

**Patient site** (PatientShell): the navbar (or the phone bar and its sheet), the account menu, the theme switch, the "Please confirm your email address." warning bar where it applies, `<main>`, the footer. A page writes only what goes inside `<main>`.

- Content widths: page (1200, `content-max`), form (576, `content-form`), reading (768, `content-reading`), or full-bleed bands that alternate `bg` and `surface`.
- Signed in, the navbar links are Home and About us; Find a dentist is in the account menu. The account menu and the phone sheet mark the current page.
- The account menu follows the role: an applicant also has My application; a dentist or an administrator also has Dashboard, with the outward arrow.
- The footer follows the session: signed in, no "Sign in"; the dentist link becomes "Apply as a dentist" for a patient, "My application" for an applicant, "Go to the dashboard" for a dentist or an administrator; signed out, "My appointments" leads to sign in.
- The warning bar shows on the app pages (sign in, book, appointments, profile, application and the like), not on the landing page, About us or the dentists' pages.

**Dashboard** (DashboardShell): the sidebar (or the 76px rail, or the phone drawer), the top bar with the breadcrumb, the user menu, then `<main>`, which starts with the PageHeader.

- The sidebar shows Clinic and Practice to a dentist, and Administration too to an administrator. Online bookings carries a count pill.
- The breadcrumb is the group and the page ("Clinic > Patients"); deeper pages add their own level ("Clinic > Patients > Leila Trabelsi"), with the parent as a link.
- Without a sidebar (signed out, or signed in without clinic access) the desktop top bar starts with the small brand and its "Dashboard" tag instead of the collapse button, and the phone bar has no menu button.
- On a phone the user menu opens under the avatar button, right-aligned. The user menu's "Patient site" leads to the landing page; the brand in the sidebar leads to the dashboard home.
- Page titles: "{Page} - Dentini" on the patient site, "{Page} - Dashboard" in the dashboard.

## Every page has its states

A page is designed with every state it can be in, not only its full, happy form:

- **Loading** happens inside the shell: the shell stays in place and the page shows its Loader (a line, skeleton rows in a table, or the page loader). Never a blank screen or a loader that replaces the shell.
- **Empty**: an EmptyState that says what is missing and offers one way on. A failed load must never look like an empty list.
- **Validation**: the field errors of one form are shown together, each under its field, in the words of the brand book ("Enter a valid email address").
- **Failure**: the message in plain words where the user is looking, with a way on: "Try again", a link back, or what to do next. A page that is one message (not found, no access, waiting, a link that did not work, an ending that worked) is a PageMessage; never build those from EmptyState.
- **Every dialog** the page opens is part of the page's design.

## How a failure is shown

- Never a raw technical message (such as "Duplicate keys"); say what happened and what to do.
- Never a dead end: every failure offers a way on (a retry, a way back, the next thing to do).
- Never an error shown only as a short toast that disappears: put the message where the user is looking (under the field, in a notice on the form, in the dialog, or as the page). A toast may add to it; it never carries an error alone.
- Never an action without feedback: a working control shows its "...ing" label and spinner, and the result is shown.
- A failure that shows a different sentence in the same place of the same screen uses the same layout; `flows.md` lists every such sentence under "Same screen, other messages", and each must be shown with its exact words.
- Being signed out on the way (session lost, sent to sign in) and "the service could not be reached" were each designed once per flow, and apply to every step of it.

## Flows, not loose pages

Pages are designed and built as complete flows, from the first step to the last: the success path, every failure branch with its real message, other states and endings, and the navigation between pages (owner, 2026-12-13). Before you change a page, find every flow it appears in (`flows.md`): a page that appears in several flows is one page, shown in each flow at the state that flow needs, and a change must keep every one of those flows whole.

- What the user clicks to move on is a real link (`<a href>`) when it leads to another page, a `<button>` when it acts on the current one. A link may look like a button.
- Back links, the navbar, the sidebar and the footer lead to the entry pages of the flows.

## Booking: days first

On a dentist's page, on desktop and on a phone, the booking shows only the days of the week that have a free time, one button each; a day's free times show once that day is picked, one day open at a time. Picking another day swaps the times and drops a picked time. When the page is reopened with a time (`?act=&at=`), the day of that time is open and the time is picked; a time that is no longer free is dropped and its day stays open. This uses the same free-times data as before (owner, 2026-12-13). The SlotPicker guideline (`components/SlotPicker.md`) has every state.

## Proposals

New ideas (a feature or content the app did not have) were allowed in the design on one condition: the flow is complete without them. Each is marked as a proposal in `flows.md` with what it needs in code. The owner chose to build them all; one that needs new server work (a new endpoint, a new field) is not built, and is listed with what it would need. A new idea after this is designed the same way first (in `docs/design`, marked as a proposal) and built as designed.

## Content

- Wording is the app's real wording, following the voice rules of `brand.md`. New wording follows the same rules. No filler, no lorem ipsum, no invented statistics or testimonials, no emoji, no em dashes.
- Dates, times, money, durations and counts are written in the forms `brand.md` gives ("Thu 3 Dec 2026, 09:00", "40 DT"): the 24-hour clock, in the practice's time zone, named where a time is booked.

## Emails

All fourteen emails use one layout, in the Clinical calm look. It was designed with three samples (confirm your address, booking confirmed, appointment reminder), plus an Arial fallback and a dark mail client's rendering; the other eleven follow it.

Rules the layout keeps:

- Tables and inline styles only: no classes and no stylesheet, except one `<style>` block with one media query (at most 600px wide) that sets the phone values: card padding 24, title 24/30, button full width. The inline styles are the desktop values, so a mail client that drops the block still shows a correct, fluid email.
- Width: a 100% table with a maximum width of 600px, fluid below.
- No images, no background images, no web-font file, no script, no tracking pixel. The header's "d" tile is a table cell with a letter, not a picture.
- Colours are literal hex values taken from the light-theme tokens. Every cell sets its own colour and font, since clients do not inherit, and nothing is transparent, so a client that recolours the email in dark mode recolours all of it together.
- Type: Nunito Sans first in the font stack, then Arial, Helvetica, sans-serif. Arial is wider, so no line is set to fit exactly.

Anatomy, top to bottom:

1. **Ground**: a full-width table on `#f4f8f7` (`bg`); padding 32 above, 40 below; 16 at the sides on a phone.
2. **Header**: a 32px tile (table cell, `#11705f` `primary`, radius 8, the letter d in `#ffffff` 20/32 bold) and the word Dentini 20/32 bold `#172624` (`text`); 10px between, 20px below.
3. **Card**: a table on `#ffffff` (`surface`), 1px `#dce6e4` (`border`), radius 14, padding 32 (24 on a phone). Every part below is a row, 24px apart (title to text 12).
4. **Title**: 26/32 bold `#172624`, 24/30 on a phone. One short sentence, never a greeting.
5. **Body text**: 16/26 regular `#45574f` (`text-muted`), 12px between paragraphs. Plain words, no bold.
6. **Detail list**: the facts of the message, on `#eff5f4` (`surface-muted`), 1px `#dce6e4`, radius 12, padding 20. Label 14 semibold `#566966` (`text-subtle`) in a 72px column, value 16/24 semibold `#172624`. The date is the first row, 20/28 bold. Rows 12px apart with 1px `#dce6e4` rules.
7. **Button**: one per email. A table cell `#11705f` (`primary`), radius 10, holding a link: padding 14px 28px (48px high), 16 bold `#ffffff` (`on-primary`), no underline. Full width on a phone. The label starts with a verb or names the page.
8. **Link line**: 14/22 `#566966`: "If the button does not work, copy this link into your browser:" and the full address under it, `#0e6556` (`primary-text`), underlined, broken anywhere so it never overflows.
9. **Closing note**: below a 1px `#dce6e4` rule, 14/22 `#566966`, 8px apart: the reassurance (if you did not ask for this) and small print.
10. **Footer**: outside the card, on the ground: 13/18 `#566966`, "Dentini · site address" with the address as a link.

One optional part for the other eleven: a **callout** between the body text and the detail list or button, for what the reader should check before anything else. Warning tone: ground `#fcf1d6`, edge `#eed8a2`, title `#7a5100`; info tone: `#e6eff9`, `#bfd4ec`, `#285889`. Text in it stays `#172624`.

If a light-theme token value changes in `tokens.json`, change the same literal value in the email layout.
