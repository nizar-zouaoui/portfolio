# SlotPicker

The free times on a dentist's page: move between weeks, see which days of the week have a free time, pick a day to see its free times as chips, pick one, and go on to book.

## When to use

- In the booking Card of `/doctors/<slug>` ("Book an appointment"), under the RadioGroup cards "Reason for the visit" ("Check-up and cleaning (30 minutes, price 40 DT)"). The free times depend on the reason, so the reason comes first.
- On `/book` after "This time is no longer available": "Free times that day:" is one `dn-slots__times` row of chips on its own (no bar, no days), or "No other free time that day."
- Not for the landing hero (BookingCard: one day, a floating card) and not for the dashboard (Calendar).

## Structure

| Part                    | Class                                                        | Content                                                                                                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Week bar                | `dn-slots__bar`                                              | Secondary sm Buttons "Previous week" and "Next week" with chevrons, the range `h3` "Tue 15 Dec to Mon 21 Dec" in the middle (`aria-live="polite"`)                                                                                  |
| Time zone               | `dn-slots__zone`                                             | Clock icon and "Times are in the practice's time zone: Africa/Tunis."                                                                                                                                                               |
| Days                    | `dn-slots__days` > `dn-slots__day`                           | One square toggle button per day of the week that has a free time: `dn-slots__weekday` "Thu" ("Today" with `dn-slots__today` on today), `dn-slots__daynum` "17", `dn-slots__count` "10 free". A day without a free time is left out |
| Times of the picked day | `dn-slots__panel`                                            | `dn-slots__date` "Thu 17 Dec" with "10 free times" beside it, then `dn-slots__times` holding Chips. Before a day is picked: `dn-slots__hint` "Pick a day to see its free times."                                                    |
| State slot              | `dn-slots__state`                                            | Replaces the days and the panel while loading, when the week is empty, or on a failure                                                                                                                                              |
| Footer                  | `dn-slots__footer`, `dn-slots__summary`, `dn-slots__actions` | The pick in words, and the way on                                                                                                                                                                                                   |

## States

| State                             | How                                                                                                                                                                                                                                                             |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| On arrival                        | No day is open: the day buttons, the hint in the panel, summary "Pick a day, then a time."; "Continue to book" disabled                                                                                                                                         |
| A day picked                      | That day's button `aria-pressed="true"` (the Chip's selected look); the panel shows its date and times; summary "Pick a time to continue."; "Continue to book" disabled. One day is open at a time; picking another day swaps the times and drops a picked time |
| A time picked                     | The Chip `aria-pressed="true"` with the check icon; summary "You picked **Thu 17 Dec 2026, 10:00** for Check-up and cleaning."; link Button primary "Continue to book"                                                                                          |
| Signed out                        | Summary adds "Sign in or create an account to book this time. You come back to this choice afterwards."; actions secondary "Create an account" then primary "Sign in to book"                                                                                   |
| First week, last week             | "Previous week" or "Next week" `disabled`                                                                                                                                                                                                                       |
| Loading                           | `dn-slots__state` with the Loader line "Loading the free times..." (`role="status"`)                                                                                                                                                                            |
| No free time this week            | `dn-slots__state` with EmptyState compact (calendar icon) "No free time this week. Try the next week, or call the practice."                                                                                                                                    |
| Failure                           | `dn-slots__state` with an error Notice: "The free times could not be loaded. Try again later or call the practice." or, for 429, "Too many requests. Wait a moment and try again."                                                                              |
| Opened with a time (`?act=&at=`)  | The day of that time is open and the time is picked; a time that is no longer free is dropped, its day stays open                                                                                                                                               |
| Day button hover, focus           | `is-hover` (muted surface), `is-focus` (the focus ring)                                                                                                                                                                                                         |
| Chip hover, focus, pressed, taken | Chip's own states (`is-hover`, `is-focus`, `is-pressed`; a taken time is `disabled`, struck through)                                                                                                                                                            |

A dentist who takes no online booking has no SlotPicker at all: an info Notice takes the whole booking card's place.

## Phone

The block is a size container. Under 440px of width (every phone): the range sits on its own line and the week buttons share the width at 48px; the day buttons form a grid of four squares; the times form a grid of three at 48px (the Chip lg size, set by this block); the summary goes above the buttons, which are full width, 48px, main action on top.

## Content

- Range "Tue 15 Dec to Mon 21 Dec"; day button "Thu", "17", "10 free" ("1 free"); panel date "Thu 17 Dec" with "10 free times" ("1 free time"); times on the 24-hour clock "09:30". The picked time in the summary is the long form "Thu 17 Dec 2026, 10:00".
- Name the time zone once, in the zone line, never on every chip.

## Accessibility

- The block is a `<section aria-label="Free times">`; the days are a `role="group"` labelled "Days with a free time"; each day is a toggle `<button>` with `aria-pressed` and an `aria-label` in full ("Thu 17 Dec, 10 free times"; "Tue 15 Dec, today, 5 free times"), one pressed at a time; the panel is a `role="group"` named by its date heading and a polite live region, so the times of a picked day are announced; each time is a toggle `<button>` with `aria-pressed`, one pressed at a time.
- The range and the summary are polite live regions, so a week change and a pick are announced. Loading is `role="status"`; a failure Notice is `role="alert"`.
- "Continue to book" and "Sign in to book" are links (`<a href>`), since they open another page; a disabled one is a `<button disabled>` until a time is picked.

## Classes

`dn-slots`, `dn-slots__bar`, `dn-slots__range`, `dn-slots__zone`, `dn-slots__days`, `dn-slots__day`, `dn-slots__weekday`, `dn-slots__today`, `dn-slots__daynum`, `dn-slots__count`, `dn-slots__panel`, `dn-slots__hint`, `dn-slots__date`, `dn-slots__times`, `dn-slots__state`, `dn-slots__footer`, `dn-slots__summary`, `dn-slots__actions`; `is-hover`, `is-focus`, `is-pressed` on a day button.

## Tokens

`text`, `text-muted`, `text-subtle`, `primary`, `primary-hover`, `primary-text`, `primary-soft`, `primary-soft-strong`, `surface`, `surface-muted`, `outline-pressed`, `border`, `border-control`, `border-control-hover`, `line`, `line-strong`, `control-lg`, `radius-12`, `radius-14`, `icon-sm`, `space-4`, `space-6`, `space-8`, `space-12`, `space-16`, `space-24`, `weight-regular`, `weight-semibold`, `weight-bold`, `font-sans`. It builds on Button, Chip, Loader, EmptyState and Notice.
