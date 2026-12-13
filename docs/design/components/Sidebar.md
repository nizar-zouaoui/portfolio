# Sidebar

The Sidebar is the dashboard's main navigation: eleven items in three groups, in an expanded form, a collapsed rail and a phone drawer.

## When to use

- Use it for every dashboard page of an account with clinic access. An account without it (a patient, an applicant waiting for access) gets no sidebar.
- Not for the patient site.

## Groups and who sees them

| Group          | Items, in order                                           | Seen by                                                                                                                |
| -------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Clinic         | Home, Patients, Acts, Online bookings, Calendar           | Everyone with clinic access; Online bookings and Calendar need the right to read appointments (dentist, administrator) |
| Practice       | Practice, Public profile, Working hours, Booking settings | Dentist and administrator (own practice and availability)                                                              |
| Administration | All practices, Applications                               | Administrators only                                                                                                    |

Icons: Home `home`, Patients `users`, Acts `clipboard-list`, Online bookings `calendar-check`, Calendar `calendar`, Practice `office-building`, Public profile `user-circle`, Working hours `clock`, Booking settings `sliders`, All practices `buildings`, Applications `id-card`. A group with no visible item is left out with its title.

## Forms

| Form           | Class                         | Notes                                                                                                                                                                                    |
| -------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Expanded       | `dn-sidebar`                  | 264 wide, padding 16 16 20, group gap 20; brand with the "Dashboard" tag; practice block at the foot                                                                                     |
| Collapsed rail | `dn-sidebar dn-sidebar--rail` | 76 wide; 44px icon buttons (22px icon); thin rules between groups; names show in a Tooltip (`dn-tooltip dn-tooltip--right` in a `dn-tooltip-anchor`); the labels stay for screen readers |
| Phone drawer   | `dn-sidebar-drawer is-open`   | The expanded sidebar over `scrim` with a 44px close button beside it; sits in a positioned frame                                                                                         |

## States

| State   | Live                  | Static class                                           |
| ------- | --------------------- | ------------------------------------------------------ |
| Hover   | `:hover`              | `is-hover` (`surface-muted`)                           |
| Focus   | `:focus-visible`      | `is-focus` (2px ring)                                  |
| Pressed | `:active`             | `is-pressed`                                           |
| Current | `aria-current="page"` | `is-current` (soft teal pill, bold teal word and icon) |

The count pill (`dn-sidebar__count`) is 20 high, 12px bold, in `primary`; only Online bookings has one: the number of bookings that wait ("3"). Give it `aria-label="3 new"`.

## Content

Item words are exactly the product's. The practice block shows the practice name and "Tunis · Africa/Tunis" (city and time zone).

## Accessibility

- `<aside aria-label="Clinic menu">` with `<nav aria-label="Dashboard">`; each group is a list labelled by its title (`aria-labelledby`).
- The current page has `aria-current="page"`. In the rail every link keeps its word (hidden visually) so it has a name.
- The drawer closes on Escape and on a route change; its close button is "Close the menu".

## Classes

| Class                                                                                                         | Purpose                           |
| ------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `dn-sidebar`, `--rail`                                                                                        | The bar, expanded or rail         |
| `dn-sidebar__brand`, `__nav`, `__group`, `__group-title`, `__list`                                            | Structure                         |
| `dn-sidebar__item`, `__label`, `__count`                                                                      | An item, its word, the count pill |
| `dn-sidebar__rule`                                                                                            | Rail divider between groups       |
| `dn-sidebar__foot`, `__practice`, `__practice-icon`, `__practice-text`, `__practice-name`, `__practice-place` | Practice block                    |
| `dn-sidebar-drawer`, `__scrim`, `__panel`, `__close`                                                          | Phone drawer                      |

## Tokens

`surface`, `surface-muted`, `outline-pressed`, `border`, `text`, `text-muted`, `text-subtle`, `primary`, `on-primary`, `primary-soft`, `primary-text`, `scrim`, `shadow-3`, `sidebar-width`, `rail-width`, `control-md`, `target-min`, `radius-10`, `radius-12`, `icon-lg`, `icon-xl`, `space-*`. Off-scale values from board 04: practice icon 34, count pill 20 x 22 with 7px sides.
