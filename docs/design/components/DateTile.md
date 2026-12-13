# DateTile

The date tile is a small square teal tile that shows the weekday, the day and the month of an appointment on the patient's card.

## When to use

- On the patient's appointment card in "My appointments", beside the doctor's name. Not for date pickers or calendars.

## Variants

One size: a 72px square, radius 14, `primary-soft` ground, `primary-text` words centred in three lines: weekday in capitals (12px bold, 0.06em), day (24px bold), month (13px semibold). Always square: never let it stretch with the card.

## Content

- "Tue", "15", "Dec": short weekday and month, no year. The full date and time ("Tue 15 Dec 2026, 09:00") is always written in the card.

## Accessibility

- Decorative: `aria-hidden="true"`, because the card repeats the date in words.

## Classes

| Class                                       | Purpose         |
| ------------------------------------------- | --------------- |
| `dn-date-tile`                              | The tile        |
| `dn-date-tile__weekday`, `__day`, `__month` | The three lines |

## Tokens

`primary-soft`, `primary-text`, `radius-14`, `weight-bold`, `weight-semibold`, `font-sans`. The 72px side is the tile's own measure.
