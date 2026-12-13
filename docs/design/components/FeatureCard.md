# FeatureCard

A landing card that sells one thing in three lines: an icon tile, a title and a sentence; three of them sit in a row that falls to one column on a phone.

## When to use

- The "For patients" and "For dentists" sections of the landing page, three cards per row.
- Not for content that opens something: the card is not a link. Put the one action (a button such as "Find a dentist") under the row.

## Structure

| Class               | Purpose                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `dn-feature-row`    | Grid of columns at least 300px wide (three on a desktop, one on a phone); gap 24             |
| `dn-feature`        | The card: padding 28, radius 16, shadow 1 (24 and a 17/24 title when the row is under 600px) |
| `dn-feature__icon`  | 52px tile, radius 14, `primary-soft`, with a 26px icon from the set                          |
| `dn-feature__title` | 19/26 bold, an `<h3>`                                                                        |
| `dn-feature__text`  | 16/26, `text-muted`                                                                          |

## Content (sample copy of direction A)

- map-pin: "Find a dentist near you": "Search by city, by name or by speciality."
- user-circle: "See the profile": "Specialities, languages, a short bio, and the practice's address and phone."
- calendar-check: "Book online": "Pick a reason for the visit and a free time. Cancel online until the practice's deadline."

Keep to one icon, a title of three to five words and one or two sentences. Titles are sentences in sentence case without a full stop.

## Accessibility

- An `<article>` with an `<h3>` under the section's `<h2>`. The icon is decorative.
- Text is `text-muted` on `surface`, above 4.5:1 in both themes.

## Tokens

`surface`, `border`, `text`, `text-muted`, `primary-soft`, `primary-text`, `shadow-1`, `radius-14`, `radius-16`, `line`, `space-8`, `space-14`, `space-24`, `space-28`, `weight-bold`, `font-sans`.
