# BookingCard

The booking piece: the dentist, a day, the free times as chips, a line saying what was picked, and "Continue to book".

## When to use

- In the landing hero (as the product's own preview, on a tinted panel) and in the booking section of a doctor's page, one card per day shown.
- Not for the confirm step ("Confirm your booking"), which is a Card with a form.

## Structure

`<section class="dn-booking" aria-label="Book an appointment with ...">`, max 440px wide, radius 20, shadow 3, padding 24, 18px between its blocks.

| Class                                              | Purpose                                                                                  |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `dn-booking__doctor`, `__name`, `__specialities`   | Avatar (`dn-avatar--xl`, 48px), "Dr. Amira Ben Salah", "General dentistry, Orthodontics" |
| `dn-booking__rule`                                 | The 1px divider (`role="presentation"`)                                                  |
| `dn-booking__day`                                  | "Tuesday 15 December", 14px bold                                                         |
| `dn-chip-grid` + `dn-chip`                         | Three columns of time chips (Chip)                                                       |
| `dn-booking__summary`                              | "You picked Tue 15 Dec 2026, 10:00 for Check-up and cleaning." (`aria-live="polite"`)    |
| `dn-button--primary dn-button--lg dn-button--full` | "Continue to book"                                                                       |
| `dn-booking__state`                                | The slot that takes the grid's place while loading or when empty                         |

## States

- **Free times**: chips `aria-pressed="false"`; a picked one `aria-pressed="true"` with the check icon; a taken time is `disabled` (flat grey, struck through).
- **Nothing picked**: summary "Pick a time to continue." (wording of this system, new) and the button `disabled`.
- **Loading**: `dn-loader-inline` with "Loading the free times..."; the button stays, disabled.
- **No free time**: EmptyState compact: "No free time this day. Pick another day, or call the practice." (this system's wording; the product's text is week-wide: "No free time this week. Try the next week, or call the practice."). Button disabled.
- Errors ("The free times could not be loaded. Try again later or call the practice.") use a Notice above the card, not a state of it.
- Signed out: replace the button with "Sign in to book" and a secondary "Create account".

## Accessibility

- The chips are toggle buttons in a `role="group"` named for the day; one pick at a time. A taken chip is disabled, not hidden, so the day looks complete.
- The summary is a polite live region so the pick is announced. Loading uses `role="status"`.
- The disabled button explains itself through the summary line above it.

## Tokens

`surface`, `border`, `text`, `text-muted`, `radius-20`, `shadow-3`, `line`, `space-8`, `space-14`, `space-24`, `weight-bold`, `font-sans`. It builds on Avatar, Chip, Button, Loader and EmptyState.
