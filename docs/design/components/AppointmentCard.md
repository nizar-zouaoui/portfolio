# AppointmentCard

The patient's "My appointments" card: a date tile, the dentist and practice, the status, the details, and a foot line with the cancellation deadline and "Cancel appointment".

## When to use

- One card per appointment under "Upcoming" and "Past" on the patient's page.
- Not for the dashboard, where appointments are table rows or calendar blocks.

## Structure

Put it on `dn-card dn-card--round dn-appt` (an `<article>`).

| Class                                             | Purpose                                                                                       |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `dn-appt__main`                                   | Grid: the DateTile (a 72px square) and a column                                               |
| `dn-appt__head`, `__who`, `__title`, `__practice` | Dentist name (18/26 bold, an `<h3>`), practice and town, the status Badge on the right        |
| `dn-appt__details`, `__item`, `__term`, `__def`   | A `<dl>`: Time, Reason, Price, Your note, two columns                                         |
| `dn-appt__price`, `__amount`                      | "40 DT" bold with its payment Badge                                                           |
| `dn-appt__footer`, `__note`                       | Line on top; the deadline text (13px, `text-subtle`) and the cancel button                    |
| `dn-appt__cancel`                                 | Added to `dn-button--destructive-outline dn-button--sm`; full width and 44px on a narrow card |
| `dn-appt--past`                                   | Muted tile for past and cancelled cards                                                       |

## Variants and states

| Variant   | Content                                                                                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Upcoming  | Badge Booked (info); payment "To pay at the practice" (warning); footer "You can cancel it online until Mon 14 Dec 2026, 09:00." and "Cancel appointment"               |
| Completed | Badge Completed (success); "Paid" (success) or "Free" (neutral); no button; footer line "From your record at this practice." when the practice entered it               |
| Cancelled | Badge Cancelled with "by you" or "by the practice" under it; no button                                                                                                  |
| Phone     | Automatic: when the card is narrower than 440px the details go full width in one column under the tile row, the footer stacks and the cancel button is full width, 44px |

After the deadline the button and the deadline line go away. "Cancelling..." shows on the Button's loading state while the request runs; the confirm dialog is "Cancel this appointment?" with "Keep it".

## Content

Labels: Time, Reason, Price, "Your note". Time "Tue 15 Dec 2026, 09:00"; Reason "Check-up and cleaning (30 minutes)"; prices "40 DT". Dentist name or "Your dentist" when unknown.

## Accessibility

- `<article>` with an `<h3>`; the date tile is decorative (`aria-hidden`) because the Time line says the same.
- `<dl>` pairs term and value. The status is a word, not only a colour.
- The cancel button is a real button; on a phone it is 44px high.

## Tokens

`surface`, `border`, `text`, `text-muted`, `text-subtle`, `surface-muted`, `radius-16`, `shadow-1`, `line`, `target-min`, `space-2`, `space-4`, `space-10`, `space-12`, `space-16`, `space-20`, `space-24`, `space-64`, `weight-bold`, `weight-semibold`. It builds on Card, DateTile, Badge and Button.
