# Stylesheet rules

How the component stylesheet is written: one file per component (`00-base.css`, `10-Button.css`, ... `84-PickList.css`), classes prefixed `dn-`, every value from a token. Read this before you change or add a rule in the stylesheet. The guideline of each component is in `components/<Name>.md`.

A token is used as `var(--<name>)`; the names and values are in `tokens.json`. Never write a hex, `rgb()` or a named colour in component CSS; never re-declare a token.

## 1. Colour: for X use `--token`

| For                                                                                                       | Use                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page ground                                                                                               | `--bg`                                                                                                                                                                       |
| Card, navbar, sidebar, top bar, input, table body, outline-button fill                                    | `--surface`                                                                                                                                                                  |
| Menu, dialog, toast, popover (floats)                                                                     | `--surface-raised`                                                                                                                                                           |
| Table header row, hovered row, hovered menu row / nav item, quiet fills, theme-switch track               | `--surface-muted`                                                                                                                                                            |
| Decorative line (card edge, divider, row line)                                                            | `--border`                                                                                                                                                                   |
| Control edge (input, select, checkbox, radio, outline button, time chip, switch off)                      | `--border-control`; hover/pressed edge `--border-control-hover`                                                                                                              |
| Main text, headings                                                                                       | `--text`                                                                                                                                                                     |
| Secondary text, descriptions, notice body, close-icon colour                                              | `--text-muted`                                                                                                                                                               |
| Help text, captions, placeholders, counts, group overlines, breadcrumb parent                             | `--text-subtle`                                                                                                                                                              |
| Disabled label / fill (exempt from contrast)                                                              | `--text-disabled` / `--fill-disabled`                                                                                                                                        |
| Main action fill, switch on, checked box, radio dot, selected chip edge, count pill, focused-input border | `--primary` (+ `--primary-hover`, `--primary-pressed`); text on it `--on-primary`                                                                                            |
| Teal text: links, quiet labels, current nav word and icon, sort arrow, avatar initials                    | `--primary-text`                                                                                                                                                             |
| Teal tint: current nav pill, quiet hover, selected chip/row, avatar disc, icon tile, date tile            | `--primary-soft`; stronger (quiet pressed, input focus halo) `--primary-soft-strong`                                                                                         |
| Focus ring                                                                                                | `--focus`                                                                                                                                                                    |
| Destructive fill / outline edge / destructive label                                                       | `--danger` (+ `--danger-hover`); text on fill `--on-danger`                                                                                                                  |
| Error message, required star, error icon; pressed label of destructive outline/quiet                      | `--error`                                                                                                                                                                    |
| Invalid input                                                                                             | border `--danger`, 3px halo `--error-soft`                                                                                                                                   |
| Notices, toasts, badges per tone                                                                          | ground `--{tone}-soft`, edge `--{tone}-border`, word and icon `--{tone}`; title `--text`, body `--text-muted`. Tones: `success`, `warning`, `error`, `info`                  |
| Neutral badge (Free, Archived, Cancelled pill ground)                                                     | ground `--surface-muted`, edge `--badge-neutral-border`, word `--text-muted`                                                                                                 |
| Appointment state dot and calendar block edge                                                             | `--status-booked` (blue, solid dot), `--status-completed` (green, solid), `--status-noshow` (amber, solid), `--status-cancelled` (hollow 1.5px ring + dashed 1px badge edge) |
| Badge tone per status                                                                                     | Booked: info. Completed, Paid, Approved, Active: success. No-show, Pending, To pay at the practice: warning. Rejected, Suspended: error. Cancelled, Free, Archived: neutral  |
| Tooltip                                                                                                   | ground `--inverse`, words `--on-inverse`, radius 8, 6px 10px padding, `--shadow-2`                                                                                           |
| Dialog / drawer backdrop                                                                                  | `--scrim` (alpha already in the token)                                                                                                                                       |
| Switch knob                                                                                               | `--knob` with `--shadow-knob`                                                                                                                                                |

Every text colour is legible only on the grounds its token note names (contrast checked in both themes). Text on a soft tint: `--text`, `--text-muted` or the tone colour; never `--text-subtle` on a status tint.

## 2. Type

Each type style is also a class of the same name. Put the class on an element, or copy its numbers into component CSS (font sizes in px are allowed in component CSS; weights use `--weight-regular` 400, `--weight-semibold` 600, `--weight-bold` 700; family `--font-sans`).

| Class                                 | Size / line / weight / tracking | Use                                |
| ------------------------------------- | ------------------------------- | ---------------------------------- |
| `text-display`                        | 48/56 bold -0.02em              | Display                            |
| `text-h1`                             | 32/40 bold -0.01em              | Patient page h1                    |
| `text-h2`                             | 24/32 bold -0.01em              | Section, card title                |
| `text-h3`                             | 18/26 semibold                  | Sub-section, name on a card        |
| `text-body`                           | 16/26 regular                   | Body                               |
| `text-small`                          | 14/22 regular                   | Table cells, secondary lines       |
| `text-label`                          | 14/20 semibold                  | Field labels                       |
| `text-caption`                        | 13/18 regular                   | Help, error (semibold), meta       |
| `text-overline`                       | 12/16 bold 0.06em, capitals     | Group labels                       |
| `text-hero` / `text-hero-phone`       | 56/64, 38/44 bold -0.025em      | Landing h1                         |
| `text-lead`                           | 21/32                           | Hero tagline                       |
| `text-section` / `text-section-phone` | 36/44, 28/36 bold -0.02em       | Landing section h2                 |
| `text-intro`                          | 18/28                           | Section intro                      |
| `text-card-title`                     | 19/26 bold (17/24 on a phone)   | Feature card title                 |
| `text-page-title` / `-phone`          | 28/36, 26/32 bold -0.01em       | Dashboard page header h1           |
| `text-ui`                             | 15/22 regular                   | Input values, counts, descriptions |
| `text-control` / `-sm` / `-lg`        | 15, 14, 16 / line 1 / semibold  | Button, nav item, menu row labels  |
| `text-badge`                          | 13 / 1 / semibold               | Badge words                        |

Also measured: dialog title 20/28 bold; table header 13px bold `--text` (sort button) on `--surface-muted`; table body 14px; avatar initials bold 0.02em (13px in 34px, 14px in 40px, 17px in 48px).

## 3. Spacing

`--space-4 8 12 16 24 32 48 64 96` is the 8px scale. The chosen direction (A) also uses `--space-2 6 10 14 20 28 40`; use those only where the guidelines do. Any other pixel value must be one the designs draw.

## 4. Radius and shadow by surface

| Surface                                                                                                                                    | Radius          | Shadow                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------ | --------------- | ------------------------------------------------------------------- |
| Checkbox                                                                                                                                   | `--radius-6`    | none                                                                |
| sm button, tooltip, segment inside a segmented control or theme switch                                                                     | `--radius-8`    | none (selected segment `--shadow-1`)                                |
| md button, input, select, chip, nav item, sidebar item, menu row                                                                           | `--radius-10`   | buttons `--shadow-1` (primary, secondary, destructive); others none |
| lg button, notice, sidebar practice block, 44px icon tile, segmented-control track (11 = 8 + 3 padding: use `calc(var(--radius-8) + 3px)`) | `--radius-12`   | none                                                                |
| Dashboard card, table card, toast, 48-52px icon tile                                                                                       | `--radius-14`   | card and table `--shadow-1`; toast `--shadow-3`                     |
| Menu, landing feature card, phone patient card                                                                                             | `--radius-16`   | menu `--shadow-3`; feature card `--shadow-1`                        |
| Dialog, hero preview card                                                                                                                  | `--radius-20`   | `--shadow-3`                                                        |
| Badge, avatar, switch, count pill, user-menu trigger, dot                                                                                  | `--radius-full` | none                                                                |

Lines: `--line` (1px) everywhere; `--line-strong` (1.5px) for checkbox and radio edges, the selected time chip and the cancelled hollow dot. Hovered card: `--shadow-2`.

## 5. Control heights

`--control-sm` 32, `--control-md` 40 (default), `--control-lg` 48. Phone tap targets at least `--target-min` 44: on phones use lg controls, 44px menu rows, 44px icon buttons. Inputs: md 40 at desktop, 48 on a phone. Theme-switch segments 28 in a 36 track. Badge 24. Table header row 44; body cells `14px 16px` padding (~70px rows with two lines).

## 6. Focus

Shared rule in `00-base.css`: `:focus-visible` and `.is-focus` draw `outline: var(--focus-width) solid var(--focus); outline-offset: var(--focus-offset)` (2px ring, 2px gap, follows the corners). You get it for free on any focusable element. Override only where the design differs:

- Inputs, selects, textareas, search, tag input: no outline; border `--primary` plus `box-shadow: 0 0 0 var(--halo-width) var(--primary-soft-strong)`; invalid: border `--danger`, halo `--error-soft`.
- Rows inside menus and lists: add class `dn-focus-inset` (ring drawn 2px inside).
  Never remove focus without a replacement.

## 7. State classes

Every live state also exists as a class, in the SAME rule: `.dn-x:hover, .dn-x.is-hover {}`; `:focus-visible` / `.is-focus` (base); `:active` / `.is-pressed`; `.is-loading` (+ `aria-busy="true"`); `:disabled`, `[aria-disabled="true"]`, `.is-disabled`; `[aria-current="page"]` / `.is-current`; `[aria-pressed="true"]`, `[aria-selected="true"]` / `.is-selected`; `[aria-expanded="true"]` / `.is-open`; `[aria-invalid="true"]` / `.is-invalid`. Put disabled rules last in the file so they win.

Pressed buttons sink `translateY(1px)` and drop their shadow. Hover on rows and nav items is `--surface-muted`; current nav item is `--primary-soft` with `--primary-text` bold (700) word and icon.

## 8. Icons

Use the icon markup of the design system (44 icons). It is `<svg class="dn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" ... aria-hidden="true" focusable="false">`: it takes the text colour. Size with a modifier: `dn-icon--xs` 14, `--sm` 16, default 18, `--lg` 20, `--xl` 22, `--2xl` 24, `--3xl` 28; or set width/height from `--icon-*` in your component (Button does). `dn-icon--bold` = 2px stroke (sort arrow, chip x, role chip). The loading spinner is `spinner` + `dn-icon--spin`. Icon to label gap: 6 (sm, badges), 8 (md, lg buttons, inputs), 12 (nav items, menu rows). An icon-only control needs `aria-label` (and `title` for the tooltip).

## 9. Preview-only classes

The design system's previews use demo helpers (`dn-preview`, `dn-demo-*`). They lay out the previews only; never use them in the apps. `dn-sr-only` (visually hidden text) is a real helper and may be used.

## 10. Measured specifics that are easy to get wrong

- Button labels, nav items, menu rows: 15px semibold (600); the current item is bold (700). sm buttons 14px, lg 16px. Buttons: padding 0 12 / 0 16 / 0 20, radius 8 / 10 / 12. Destructive outline has NO shadow; secondary has `--shadow-1`.
- Field: label 14/20 semibold `--text` with 4px to the red `*` (`--error`); 6px from label to control; control 40px, padding 0 12, gap 8, 15px regular; help and error below at 13/18 (`--text-subtle`; error `--error` semibold with the `alert` icon 16px, `role="alert"`).
- Badge: 24px high, padding `0 10px 0 8px`, gap 6, 13px semibold, 1px edge, 7px dot (`--radius-full`). Cancelled: dashed 1px `--status-cancelled` edge on `--surface`, hollow dot 1.5px. Caption "by the patient" under the pill: 12/16 `--text-subtle`.
- Notice: radius 12, padding 14px 16px, gap 12, tone soft ground + tone border (no coloured left bar).
- Toast: 380 wide, `--surface-raised`, `--radius-14`, `--shadow-3`, padding `14px 12px 16px 14px`.
- Dialog: 448 (confirm) / 480 (form), padding 24, radius 20, title 20/28 bold; confirm dialog shows a 44px round tone disc with a 22px icon.
- Menu: 304 (patient) / 320 (dashboard) wide, padding 8, rows 44px high, padding 0 12, gap 12, radius 10; dividers 1px `--border` with 6px 4px margin.
- Sidebar: 264 wide, padding 16 16 20, group gap 20, overline padding `0 12px 6px`, items 40 high, padding 0 12, gap 12, icon 20, list gap 2; count pill 20 high, min 22 wide, 12px bold on `--primary`. Collapsed rail 76.
- Patient navbar 72 high, content max 1200, sides 32, links 40 high with 0 14 padding and gap 4. Dashboard top bar 64, padding `0 32px 0 20px`. Phone bars 64.
- Dashboard main: padding `32px 40px 48px`, max 1280, gap 28. Page header: 48px `--primary-soft` icon tile radius 14 with a 24px icon, h1 `text-page-title`, count 15/22 `--text-muted`.
- Table card: `--surface`, edge `--border`, radius 14, `--shadow-1`; toolbar padding 16 with a bottom line; last row has no bottom line.

## 11. Decisions to keep

- Focus is drawn with `outline` + `outline-offset`, not with the stacked box-shadow of the direction's drawings (same look, works on every ground, keeps the element's own shadow).
- Destructive outline and destructive quiet use `--error` for the label when pressed: the direction's drawing uses `--danger` there, which is 3.9:1 on `--error-border`.
- `00-base.css` holds one theme rule: `[data-theme="dark"] { color-scheme: dark }` (native controls). Component files need none.
- Plain links (`<a>` without a class) are teal; a link with a `dn-` class is styled only by its component.
- Class names: `dn-<component>`, `dn-<component>__<part>`, `dn-<component>--<variant>`; type classes are `text-*` and never clash.

## 12. Widths taken from the product

- Widths the direction does not draw, taken from the product as it is today: a form card or single-column form page is at most `--content-form` (576px); long reading text (About us, a bio) at most `--content-reading` (768px).

## 13. The stylesheet in the code

- Everything is in `packages/browser/ui/src/styles/`. `index.css` is the entry file; both apps import it right after the shared Tailwind stylesheet (`packages/configs/config/tailwind/styles/globals.css`), which holds only Tailwind's theme bound to the tokens and the breakpoint (see the last point). The previous look's classes, scales and base styles are gone: there is no other stylesheet.
- `tokens.css` and `tailwind-theme.css` are generated from `docs/design/tokens.json`: change the json, then run `pnpm tokens` in `packages/browser/ui`. A unit test fails when they are out of date. Never edit them by hand.
- `css/NN-Name.css` holds one file per component, as approved. A change to a component's look is made there and in its guideline and preview, together.
- `fonts.css` declares Nunito Sans from the files in `packages/browser/ui/src/fonts/` (with their licence). Nothing is loaded from another host.
- Themes: `data-theme="light"` or `"dark"` on `<html>`, set by each app's theme script from the stored or system choice (`localStorage.theme`: `light`, `dark` or `system`). No class is set on `<html>` and there is no `dark:` variant. Never write theme-specific colours.
- Layers: the tokens and the `dn-` classes are in Tailwind's `components` layer, above Preflight and below the utilities, so a layout utility on a component applies (`dn-card mt-6`).
- Browser defaults: the stylesheet was written against the browser's own defaults, not Tailwind's Preflight. `browser-defaults.css` therefore rolls every element that carries a `dn-` class, or sits inside one, back to the browser default before the system's rules apply. Inside a component or a shell, an element with no class looks as the browser draws it (a heading has its margins, a list its bullets) unless a `dn-` rule or a utility says otherwise.
- Tailwind utilities read the tokens: colours by token name (`bg-surface`, `text-text-muted`, `border-border-control`), radius by number (`rounded-14`), shadows (`shadow-1`), named sizes (`h-control-md`, `max-w-content-max`, `min-h-target-min`). Spacing keeps Tailwind's numbering, one step is 4px: `p-4` is `--space-16`, `gap-6` is `--space-24`.
- One breakpoint: `desktop:` applies from 600px, `max-desktop:` below it (the phone layout). The old `lg:` (1024px) is still defined for one page, the dashboard's appointment form (its guidelines sit beside the form from 1024px), until the owner decides; never use it elsewhere.
