# WorkingHours

The weekly hours editor (one row per weekday with its time ranges, or "Closed") and the list of the practice's closed days, for the dashboard page "Working hours".

## When to use

- Only on `/working-hours`: the card "Working hours" with the week, and the card "Closed days" with the list and the form to add a period.
- Both cards are FormLayout cards (`dn-form`) widened to `--content-reading` (768px) with an inline `style="max-width: var(--content-reading)"`: header title and note from FormLayout, the save row from `dn-form__actions`.
- Not for showing hours to patients (they see free times, SlotPicker) or on the Calendar (its own open and closed grounds).

## Structure

| Part           | Class                                       | Content                                                                                                                                                                               |
| -------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Week           | `dn-hours`                                  | Seven `dn-hours__day` rows, Monday to Sunday, a line between                                                                                                                          |
| Day            | `dn-hours__day`, `dn-hours__name`           | The day's name ("Monday") as an `h3`                                                                                                                                                  |
| Ranges         | `dn-hours__ranges` > `dn-hours__range`      | Input "09:00" `dn-hours__time`, "to" (`dn-hours__to`), Input "13:00", a quiet IconButton `dn-hours__remove` (trash, `aria-label="Remove 09:00 to 13:00 on Monday"`, `title="Remove"`) |
| Closed day     | `dn-hours__closed`                          | The neutral Badge "Closed" in place of the ranges                                                                                                                                     |
| Add            | `dn-hours__add`                             | Quiet sm Button with the plus icon "Add range" (`aria-label="Add a range on Monday"`)                                                                                                 |
| Range error    | `dn-field__error` inside `dn-hours__ranges` | Under the range it concerns                                                                                                                                                           |
| Closed days    | `dn-hours-closed` > `dn-hours-closed__item` | Quiet calendar tile `__icon`, `__period` "Thu 24 Dec 2026" or "Thu 31 Dec 2026 to Sat 2 Jan 2027", `__reason` "Training day" (only when given), destructive quiet sm Button "Remove"  |
| No closed days | `dn-hours-closed__empty`                    | "No closed days." inside the box                                                                                                                                                      |

The form under the list ("First day", "Last day", "Reason (optional)", "Add closed period") is plain FormLayout: a `dn-form__section` with a `dn-form__row`.

## States

| State                              | How                                                                                                                                                                                                                                                                                                              |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open day                           | One or more ranges                                                                                                                                                                                                                                                                                               |
| Closed day                         | No range: the "Closed" badge; "Add range" stays                                                                                                                                                                                                                                                                  |
| Range error                        | The end (or both) Input `is-invalid` + `aria-invalid="true"`; the message under the range: "Choose a start and an end", "The end must be after the start", "Times must be on 5-minute clock times", "Ranges of one day must not overlap or touch; join them into one range". Saving is not sent while one exists |
| Saving                             | "Save working hours" as a Button `is-loading` "Saving..."; success is the Toast "Working hours saved"                                                                                                                                                                                                            |
| Read only (no right to write)      | Inputs disabled (`is-disabled`), no Remove, no "Add range", no save row                                                                                                                                                                                                                                          |
| Remove a closed period             | ConfirmDialog "Remove this closed period?" / "Remove the closed period {period}? This cannot be undone." / "Remove"; then the Toast "Closed period removed"                                                                                                                                                      |
| Load failure, no practice, loading | Not states of this component: PageMessage ("Your working hours could not be loaded.", "No practice") and the Loader                                                                                                                                                                                              |

## Phone

Each part is a size container. Under 560px of width: the day name and "Add range" share the first line, the ranges take the full width under it with the two time boxes sharing the space at 48px; the remove buttons and "Add range" are 44px; the closed-day "Remove" is 44px.

## Content

- Times on the 24-hour clock in 5-minute steps: "09:00", "14:30". The code uses a native time input set to 24 hours; a board draws it as an Input with the clock icon and the text "09:00".
- The note above the week: "Times are in the practice's time zone (Africa/Tunis). Saving replaces your whole week." Above the list: "No appointment can be offered on these days. The reason is for your practice only; patients never see it."

## Accessibility

- Each day is a `role="group"` named by its `h3`; each time box has an `aria-label` naming day, range and end ("Monday, range 1, start").
- Icon-only remove buttons carry `aria-label` and `title`. Errors are `role="alert"` and the invalid box is `aria-invalid="true"`.
- The closed days are a `<ul aria-label="Closed days">`; each Remove names its period in `aria-label`.

## Classes

`dn-hours`, `dn-hours__day`, `dn-hours__name`, `dn-hours__ranges`, `dn-hours__range`, `dn-hours__time`, `dn-hours__to`, `dn-hours__remove`, `dn-hours__closed`, `dn-hours__add`; `dn-hours-closed`, `dn-hours-closed__item`, `__icon`, `__text`, `__period`, `__reason`, `__empty`.

## Tokens

`surface`, `surface-muted`, `border`, `text`, `text-muted`, `line`, `control-md`, `control-lg`, `target-min`, `radius-10`, `radius-12`, `space-2`, `space-4`, `space-8`, `space-10`, `space-12`, `space-14`, `space-16`, `weight-semibold`, `font-sans`. It builds on Input, IconButton, Button, Badge, Field (error line) and FormLayout.
