# TopBar

The TopBar is the dashboard's 64px bar: the sidebar toggle and the breadcrumb on the left, the theme switch and the user menu on the right.

## When to use

- At the top of the dashboard content area, beside the sidebar (it does not span over the sidebar). On a phone use the phone form.

## Forms

| Form    | Class                          | Holds                                                                                                                                                              |
| ------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Desktop | `dn-top-bar`                   | Toggle (IconButton quiet, `sidebar` icon, "Collapse the menu"), Breadcrumb, then the theme switch (sm), a 1px divider and the user menu trigger. Padding 0 32 0 20 |
| Phone   | `dn-top-bar dn-top-bar--phone` | Menu button (IconButton quiet lg, "Open the menu"), the small Brand, a 44px avatar button at the right. Padding 0 12                                               |

The theme switch and the breadcrumb are not in the phone bar; Theme is in the user menu.

## States

The toggle and the trigger keep their own states. The phone avatar button has `is-hover` and `is-open` (`surface-muted`).

## Accessibility

`<header>`; the toggle's name changes with its action ("Collapse the menu" / "Expand the menu"); the avatar button is named "Account: Amira Ben Salah" with `aria-haspopup` and `aria-expanded`; focus uses the shared ring.

## Classes

| Class                                            | Purpose                         |
| ------------------------------------------------ | ------------------------------- |
| `dn-top-bar`                                     | The bar                         |
| `dn-top-bar__crumbs`                             | Slot for the Breadcrumb         |
| `dn-top-bar__end`, `dn-top-bar__divider`         | Right side and the thin divider |
| `dn-top-bar--phone`, `dn-top-bar__avatar-button` | Phone form                      |

## Tokens

`surface`, `surface-muted`, `border`, `topbar-height`, `target-min`, `radius-full`, `space-8`, `space-12`, `space-20`, `space-24`, `space-32`, `line`.
