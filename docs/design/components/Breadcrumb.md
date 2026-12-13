# Breadcrumb

The Breadcrumb shows where you are in the dashboard, such as "Clinic > Patients", and links back up.

## When to use

- In the TopBar, from two levels down. One level is just the page title: no breadcrumb.
- Not for steps of a process.

## Anatomy

A `<nav aria-label="Breadcrumb">` with an ordered list. Parents are quiet (14px, `text-subtle`); a chevron separates the items; the last item is the current page: semibold, `text`, `aria-current="page"`. A level that has no page of its own (the group "Clinic") is plain text (`dn-breadcrumb__text`); other parents are links (`dn-breadcrumb__link`).

Examples: "Clinic > Patients", "Clinic > Patients > Leila Trabelsi", "Clinic > Patients > Leila Trabelsi > Appointments".

## States

Link: hover (`:hover` / `is-hover`, text colour and an underline), focus (the shared ring), nothing else. The current item has no states.

## Narrow widths

Every item is one line and ends in an ellipsis. The parents shrink first; the current page keeps its room until the box is smaller than it.

## Accessibility

Real list inside a labelled `<nav>`; separators are decorative; the current page has `aria-current="page"`.

## Classes

| Class                                                         | Purpose                            |
| ------------------------------------------------------------- | ---------------------------------- |
| `dn-breadcrumb`, `dn-breadcrumb__list`, `dn-breadcrumb__item` | Nav, list, item                    |
| `dn-breadcrumb__link`, `dn-breadcrumb__text`                  | A parent as link, or as plain text |
| `dn-breadcrumb__current`                                      | The current page                   |
| `dn-breadcrumb__sep`                                          | Chevron separator                  |

## Tokens

`text`, `text-subtle`, `radius-6`, `icon-xs`, `space-6`, `weight-semibold`.
