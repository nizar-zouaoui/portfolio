# Footer

The Footer closes every patient page: the brand and what Dentini is, then links to the main places.

## When to use

- At the bottom of every patient-site page (inside the PatientShell). The dashboard has none.

## Anatomy

`surface` with a top line; padding 56px 32px, content at most 1200. The brand and the tagline ("Dental clinic management: patients, treatments, appointments and payments in one place.") on the left; three columns with overline titles:

| Column       | Links                                     |
| ------------ | ----------------------------------------- |
| For patients | Find a dentist, My appointments           |
| For dentists | Sign up as a dentist, Go to the dashboard |
| Dentini      | About us, Sign in                         |

Links are 15px semibold in `text-muted`; hover darkens to `text` with an underline. An optional bottom line ("© 2026 Dentini", 13px `text-subtle`, under a rule) is available; A does not draw it.

## Phone form

Under 600px (or with `dn-footer--phone`): padding 40px 20px, the brand and tagline full width, the columns two by two, links 44px high. A does not draw this form; it is built from the desktop one.

## States

Link hover (`is-hover`), focus (`is-focus`, shared ring), current (`aria-current="page"` / `is-current`: teal, bold).

## Accessibility

`<footer>`; each column is a `<nav>` named by its title (`aria-labelledby`); the brand link is named "Dentini, home". Title colours hold contrast on `surface`.

## Classes

| Class                                                                         | Purpose              |
| ----------------------------------------------------------------------------- | -------------------- |
| `dn-footer`, `dn-footer__inner`, `dn-footer__top`                             | Frame and rows       |
| `dn-footer__about`, `dn-footer__tagline`                                      | Brand block          |
| `dn-footer__column`, `dn-footer__title`, `dn-footer__list`, `dn-footer__link` | Link columns         |
| `dn-footer__bottom`                                                           | Optional bottom line |
| `dn-footer--phone`                                                            | Phone form           |

## Tokens

`surface`, `border`, `text`, `text-muted`, `text-subtle`, `primary-text`, `content-max`, `target-min`, `radius-6`, `space-*`. Off-scale: vertical padding 56 (A).
