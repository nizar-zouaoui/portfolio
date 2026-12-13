# UserMenu

The UserMenu is the dashboard's account trigger and panel: name, email, role, the link back to the patient site, the Theme row and Sign out.

## When to use

- Use it at the right end of the dashboard TopBar. The patient site uses the AccountMenu.

## Parts

- Trigger: `dn-account-trigger` with a second line `dn-account-trigger__role` ("Dentist", "Administrator"). 44 high, avatar 34.
- Panel: `dn-account-menu dn-user-menu` (the account panel at `--user-menu-width`, 320). Header: avatar, name, email and a role chip (`dn-user-menu__role`, 22 high, `primary-soft`). Then "Patient site" (home icon and the outward arrow: it leaves the dashboard), a Theme row with the three-way switch (`dn-theme-row`), a divider and "Sign out".
- The patient navbar's phone sheet and this panel both hold Theme because the bar itself has no room on a phone.

## States

Rows and trigger behave as in AccountMenu: `is-hover`, `is-focus` (with `dn-focus-inset` on rows), `is-pressed`, `is-open` / `aria-expanded="true"`.

## Content

Role words are the product's: Dentist, Administrator. Patient accounts do not see the dashboard. Labels: "Patient site", "Theme", "Sign out".

## Accessibility

`<button aria-haspopup="true" aria-expanded>` for the trigger; Escape and outside click close the panel and return focus to the trigger. "Patient site" is a link, "Sign out" a button. The theme switch keeps its group label "Colour theme".

## Classes

| Class                                            | Purpose                                       |
| ------------------------------------------------ | --------------------------------------------- |
| `dn-account-trigger`, `dn-account-trigger__role` | Trigger with the role line (from AccountMenu) |
| `dn-account-anchor`                              | Anchor with the panel (from AccountMenu)      |
| `dn-account-menu` + `dn-user-menu`               | The 320px panel                               |
| `dn-user-menu__role`                             | Role chip                                     |
| `dn-theme-row`                                   | The Theme row (from ThemeSwitch)              |

## Tokens

All of AccountMenu's, plus `user-menu-width`, `primary-soft`, `primary-text`.
