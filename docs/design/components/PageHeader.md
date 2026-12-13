# PageHeader

The page header is the top of every dashboard page: an icon tile, the page's h1, a count or short line, and the page's actions on the right.

## When to use

- Every dashboard page: "Patients" with "11 patients" and "Add patient". The patient site does not use it.
- One h1 per page. Do not put more than two actions in it; the main one is primary, last.

## Variants

- One action, two actions (secondary first, primary last), or none.
- Phone: under 600px wide, or with `dn-page-header--phone`, the icon tile is 44, the title 26/32, and the actions go full width below, one under the other. Use `dn-button--lg dn-button--full` for them, main action first.

## Content

- Title is the page name: "Patients", "Appointments", "Online bookings". The line under it is a count ("11 patients", "1 patient", "3 bookings") or a name.
- Action labels are verbs: "Add patient", "New appointment".

## Accessibility

- The title is the only `<h1>`; wrap the block in `<header>`. The icon is decorative (`aria-hidden="true"`). Actions are real Buttons or links.

## Classes

| Class                                        | Purpose                         |
| -------------------------------------------- | ------------------------------- |
| `dn-page-header`                             | Row that wraps                  |
| `dn-page-header--phone`                      | The phone layout at any width   |
| `dn-page-header__icon`                       | 48px soft tile with a 24px icon |
| `dn-page-header__main`, `__title`, `__count` | Title block                     |
| `dn-page-header__actions`                    | Buttons on the right            |

## Tokens

`primary-soft`, `primary-text`, `text`, `text-muted`, `radius-14`, `radius-12`, `icon-2xl`, `icon-xl`, `space-12`, `space-14`, `space-16`, `space-48`, `weight-bold`, `font-sans`.
