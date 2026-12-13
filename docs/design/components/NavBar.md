# NavBar

The NavBar is the patient site's top navigation: the brand, the pages, the theme switch and the account, with a 64px phone form whose menu sheet drops down.

## When to use

- Use it on every page of the patient site, signed out or in. The optional warning bar (Notice, bar form) sits directly under it.
- The dashboard has its own bar (TopBar); do not use this one there.

## Forms

| Form                | Class                        | What it holds                                                                                         |
| ------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------- |
| Desktop, signed out | `dn-navbar`                  | Brand, Home, Find a dentist, About us, theme switch, "Sign in" (primary button)                       |
| Desktop, signed in  | `dn-navbar`                  | Brand, Home, About us (Find a dentist moves into the account menu), theme switch, the account trigger |
| Phone               | `dn-navbar dn-navbar--phone` | 64px bar: brand and a 44px menu button; `is-open` shows the sheet                                     |

Desktop: 72px high, content at most 1200 with 32px sides, `surface` with a bottom line. Links are 40 high, 0 14 padding, 4px apart.

## States

| State            | Live                   | Static class                                  |
| ---------------- | ---------------------- | --------------------------------------------- |
| Link hover       | `:hover`               | `is-hover` (pale grey pill)                   |
| Link focus       | `:focus-visible`       | `is-focus` (2px ring)                         |
| Link pressed     | `:active`              | `is-pressed`                                  |
| Link current     | `aria-current="page"`  | `is-current` (soft teal pill, bold teal word) |
| Menu button open | `aria-expanded="true"` | `is-open` on the button and on the bar        |
| Account trigger  | see AccountMenu        | `is-hover`, `is-focus`, `is-open`             |

## Phone sheet

The sheet is a panel under the bar, `surface`, `shadow-2`, 12px 16px 20px padding, rows 48 high (16px semibold, radius 12, 20px icon). Order, signed out: Home, Find a dentist, About us, a divider, the Theme row (lg switch), "Sign in" (lg full-width primary). Signed in: the account head (avatar, name, email), Find a dentist, My appointments, Profile, Dashboard (with the outward arrow), a divider, Home, About us, a divider, Theme, "Sign out" (lg full-width secondary with the sign-out icon). The signed-in sheet follows the account menu's rows, so the same role rules apply (see AccountMenu). A draws the sheet in board 04; the account block and the row sizes are read from A's markup.

## Content

- Words: Home, Find a dentist, About us, Sign in, Sign out. Sentence case, no icons in the desktop links.
- The brand link says "Dentini", never "Home".

## Accessibility

- `<header>` with `<nav aria-label="Main">`; links in a list; the current page has `aria-current="page"`.
- The menu button is a real `<button>` named "Open the menu" / "Close the menu" with `aria-expanded`, 44px.
- The theme switch is the ThemeSwitch group with its own labels.

## Classes

| Class                                                                                                                                        | Purpose                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `dn-navbar`, `dn-navbar__inner`                                                                                                              | The bar and its centred row                            |
| `dn-navbar__links`, `dn-navbar__link`                                                                                                        | The page list and a link                               |
| `dn-navbar__end`                                                                                                                             | Right side: theme switch and Sign in or account        |
| `dn-navbar--phone`                                                                                                                           | Phone bar                                              |
| `dn-navbar__toggle`                                                                                                                          | The 44px menu button                                   |
| `dn-navbar__sheet`                                                                                                                           | The dropping sheet (visible with `is-open` on the bar) |
| `dn-navbar__sheet-list`, `__sheet-link`, `__sheet-end`, `__sheet-divider`, `__sheet-account`, `__sheet-name`, `__sheet-email`, `__sheet-cta` | Sheet parts                                            |

Built on `dn-brand`, `dn-button`, `dn-segmented dn-theme-switch`, `dn-theme-row`, `dn-avatar`, and the trigger and menu of AccountMenu.

## Tokens

`surface`, `surface-muted`, `border`, `border-control`, `border-control-hover`, `outline-pressed`, `text`, `text-muted`, `text-subtle`, `primary-soft`, `primary-text`, `shadow-2`, `navbar-height`, `topbar-height`, `content-max`, `control-md`, `control-lg`, `target-min`, `radius-10`, `radius-12`, `space-*`.
