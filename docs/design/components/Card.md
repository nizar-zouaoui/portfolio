# Card

A card is the one container for a group of related content: white, 14px radius, a 1px line and the level 1 shadow.

## When to use

- A doctor result, a practice summary, an appointment, a form section, a table's frame.
- Do not nest cards in cards, and do not use a card only for spacing.

## Variants

| Class            | Meaning                                                                                       |
| ---------------- | --------------------------------------------------------------------------------------------- |
| `dn-card`        | Default, padding 24                                                                           |
| `dn-card--roomy` | Padding 28                                                                                    |
| `dn-card--flush` | No padding, for a card made of header, body and footer                                        |
| `dn-card--round` | Radius 16: the patient's appointment card and phone cards                                     |
| `dn-card--hover` | Level 2 shadow on hover (`is-hover` to show it); only when the whole card is a link or button |

Parts for a structured card: `dn-card__header` (title, an optional Badge, actions at the right, a line below), `dn-card__body` with `dn-card__row` (term and value), `dn-card__footer` (right-aligned buttons on a quiet ground, a line above). Headers and footers divide with lines; only the footer has a fill.

## Content

- Title is an h3 ("Clinique Dentaire du Lac"); actions are Buttons (sm in a header): "Edit". Footer: "Public profile", "Working hours".
- The appointment card is composed from Card, DateTile, Badge and Button: "Dr. Amira Ben Salah", "Booked", "To pay at the practice", "Cancel appointment".

## Accessibility

- Use `<article>` for a self-contained item, `<section>` with a labelled heading for a block. A hover card needs one real link or button inside; do not make a `div` clickable.

## Classes

| Class                                                                                       | Purpose                                                                                                                          |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `dn-card`, `--roomy`, `--flush`, `--round`, `--hover`                                       | Card and variants                                                                                                                |
| `dn-card--terms-wide`                                                                       | Label and value rows with a 180px label column, for long labels ("Applicant account"); on a phone the label sits above its value |
| `dn-card__header`, `__title`, `__actions`, `__body`, `__row`, `__term`, `__def`, `__footer` | Parts                                                                                                                            |

A value (`dn-card__def`) with no space in it, such as an email address, breaks anywhere (`overflow-wrap: anywhere`), so it never widens a phone's page.

## Tokens

`surface`, `surface-muted`, `border`, `text`, `text-subtle`, `shadow-1`, `shadow-2`, `radius-14`, `radius-16`, `line`, `space-8`, `space-10`, `space-12`, `space-14`, `space-16`, `space-24`, `space-28`, `weight-bold`, `weight-semibold`, `font-sans`.
