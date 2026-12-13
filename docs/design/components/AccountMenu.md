# AccountMenu

The AccountMenu is the patient site's account trigger and the panel under it: who you are, where you can go, and Sign out.

## When to use

- Use it in the patient navbar once someone is signed in. Signed out, show "Sign in" instead.
- The dashboard uses the UserMenu, which shares these rows.

## Parts and rows

The trigger is a pill: 34px avatar, the name (15px semibold, cut with an ellipsis at 180px), a chevron. The panel is 304 wide on `surface-raised`, radius 16, `shadow-3`, padding 8: a header (44px avatar, name 16 bold, email 13 `text-subtle`), a divider, 44px rows (20px icon, 12 gap), a divider, Sign out.

| Row             | Icon                             | Goes to                     |
| --------------- | -------------------------------- | --------------------------- |
| Find a dentist  | search                           | the search                  |
| My appointments | calendar-check                   | the patient's appointments  |
| Profile         | user-circle                      | the profile                 |
| My application  | id-card                          | the application             |
| Dashboard       | home, outward arrow at the right | the dashboard (another app) |
| Sign out        | sign-out                         | a button, not a link        |

Who sees what (from the product's rules):

- A patient: Find a dentist, My appointments, Profile, Sign out.
- An applicant without dashboard access who has sent an application: the same plus **My application** (after Profile).
- A dentist or an administrator (any role that opens the dashboard): the first three plus **Dashboard**.

## States

| State                   | Live                   | Static class                                                                   |
| ----------------------- | ---------------------- | ------------------------------------------------------------------------------ |
| Row hover               | `:hover`               | `is-hover` (`surface-muted`)                                                   |
| Row focus               | `:focus-visible`       | `is-focus` with `dn-focus-inset` (2px ring inside the row)                     |
| Row pressed             | `:active`              | `is-pressed`                                                                   |
| Row current             | `aria-current="page"`  | `is-current` (soft teal pill, bold word, icon in teal, a 6px dot at the right) |
| Trigger hover / pressed | `:hover`, `:active`    | `is-hover`, `is-pressed` (`surface-muted`)                                     |
| Trigger focus           | `:focus-visible`       | `is-focus` (outer ring)                                                        |
| Trigger open            | `aria-expanded="true"` | `is-open` (muted fill, control edge, chevron up)                               |

## Content

- Real names and emails only: "Nadia Ferchichi", "nadia.ferchichi@example.test". The trigger shows "Account" until the name is known.
- Labels are fixed: Find a dentist, My appointments, Profile, My application, Dashboard, Sign out.

## Accessibility

- The trigger is a `<button>` with `aria-haspopup="true"` and `aria-expanded`. The panel is a disclosure: close it with Escape, on a click outside, and after a link is followed; return focus to the trigger.
- Rows are `<a href>` (navigation) or `<button>` (Sign out). Mark the current page with `aria-current="page"`; the dot and bold word repeat it, colour alone never does.
- The avatar is decorative; the name is the label.

## Classes

| Class                                                              | Purpose                                                                  |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `dn-account-trigger` (+ `__text`, `__name`, `__role`, `__chevron`) | The pill; `__role` is the second line used by UserMenu                   |
| `dn-account-anchor`, `dn-account-anchor__panel`                    | Positions the panel 16px under the trigger when the anchor has `is-open` |
| `dn-account-menu`                                                  | The panel                                                                |
| `dn-account-menu__header`, `__who`, `__name`, `__email`            | Header                                                                   |
| `dn-account-menu__list`, `__divider`                               | Row list and the rule                                                    |
| `dn-account-menu__row`, `__end`, `__dot`                           | A row, the outward arrow, the current dot                                |

## Tokens

`surface`, `surface-raised`, `surface-muted`, `outline-pressed`, `border`, `border-control`, `text`, `text-muted`, `text-subtle`, `primary`, `primary-soft`, `primary-text`, `shadow-3`, `menu-width`, `target-min`, `radius-10`, `radius-16`, `radius-full`, `icon-lg`, `icon-sm`, `space-*`.
