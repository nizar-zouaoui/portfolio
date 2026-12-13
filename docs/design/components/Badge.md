# Badge

A badge is the small pill that shows the status of a record (an appointment, a payment, a practice, an application, an act) as a word with a coloured dot.

## When to use

- Use it for a status the product defines, in tables, cards, calendar details and the patient's "My appointments".
- Do not use it for a count (use the count pill of the sidebar), a filter, or a label the user can click. A badge is never a button.

## Variants

The word and the tone of every status are fixed; do not choose them per screen.

| Group       | Word                                                                             | Tone class                |
| ----------- | -------------------------------------------------------------------------------- | ------------------------- |
| Appointment | Booked                                                                           | `dn-badge--info`          |
| Appointment | Completed                                                                        | `dn-badge--success`       |
| Appointment | No-show                                                                          | `dn-badge--warning`       |
| Appointment | Cancelled (+ caption "by the patient", "by the practice"; patient site "by you") | `dn-badge--cancelled`     |
| Payment     | Paid                                                                             | `dn-badge--success`       |
| Payment     | Pending (patient site: "To pay at the practice")                                 | `dn-badge--warning`       |
| Payment     | Free                                                                             | `dn-badge--neutral`       |
| Application | Pending / Approved / Rejected                                                    | warning / success / error |
| Practice    | Active / Suspended                                                               | success / error           |
| Act         | Archived (with the archive icon in place of the dot)                             | `dn-badge--neutral`       |

Each tone has its own dot colour: Booked blue, Completed (also Paid, Approved, Active) green, No-show (also Pending) amber, Rejected and Suspended red, Free and Archived grey. Cancelled has a dashed edge on the surface and a hollow ring instead of a dot.

## States

A badge has no interactive states. The caption under a Cancelled pill sits in `dn-badge-group`.

## Content

- One or two words, sentence case, no full stop: "Booked", "No-show", "To pay at the practice".
- The word always says the status; the colour only helps the eye. Never show a dot without the word.

## Accessibility

- A `<span>` with the word as text; the dot is `aria-hidden="true"`. The caption is plain text next to the pill, so it is read with it.
- Tone colours hold 4.5:1 on their tints in both themes.

## Classes

| Class                                                                             | Purpose                                    |
| --------------------------------------------------------------------------------- | ------------------------------------------ |
| `dn-badge`                                                                        | Base pill: 24px high, 13px semibold        |
| `dn-badge--info`, `--success`, `--warning`, `--error`, `--neutral`, `--cancelled` | Tone (one required)                        |
| `dn-badge__dot`                                                                   | The 7px dot (hollow ring in `--cancelled`) |
| `dn-badge-group`, `dn-badge__caption`                                             | Pill with a caption below it               |

## Tokens

`info`, `info-soft`, `info-border`, `success`, `success-soft`, `success-border`, `warning`, `warning-soft`, `warning-border`, `error`, `error-soft`, `error-border`, `surface`, `surface-muted`, `badge-neutral-border`, `text-muted`, `text-subtle`, `status-booked`, `status-completed`, `status-noshow`, `status-cancelled`, `line`, `line-strong`, `radius-full`, `space-6`, `space-8`, `space-10`, `icon-xs`, `weight-semibold`, `font-sans`.
