# Calendar

The Calendar shows the practice's appointments on a time grid, a week or a day at a time, with working hours, closed time and the time now, so a dentist sees the day at a glance and starts a new appointment from a free time.

## When to use

- Use it on the dashboard's Calendar page (`/calendar`), inside the page under a PageHeader ("Calendar", "Times in Africa/Tunis", primary "New appointment").
- Do not use it for a list of one patient's appointments or for online bookings: those are DataTables. Do not use it on the patient site; patients pick a time from free time chips.

## Parts

| Part          | What it is                                                                                                                                                                                                                           |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Toolbar       | Secondary "Today", outline icon buttons "Previous week" / "Next week" (icons with tooltips), the range heading (h2), SegmentedControl "View" (Day \| Week), small Switch "Show cancelled". Wraps on a narrow card.                   |
| Legend        | "Open (your working hours)", "Closed", Booked, Completed, No-show, Cancelled, "Booked online".                                                                                                                                       |
| Band          | One message between the legend and the grid: loading line, error notice, the working-hours note, the empty-week line.                                                                                                                |
| Grid          | An hour column (24-hour clock, labels centred on their lines) and one column per day with its header (weekday over the day number). Hour lines solid, half-hour lines dashed, both `border` hairlines.                               |
| Closed time   | The page ground `bg` with a hairline hatch of `border`; a whole closed day also says "Closed" once. Working hours are plain `surface`.                                                                                               |
| Today and now | Today's number in a `primary` disc with the weekday bold in `primary-text`; the now line is a 2px `primary` line with a dot across today only, under the blocks, and the time ("11:20") sits in a `primary` pill in the hour column. |
| Block         | One appointment, a `<button>`: soft status ground, 4px status edge on the left, tone border around.                                                                                                                                  |
| Slot          | A free future half hour, a `<button>`: invisible at rest, a dashed `primary` box on `primary-soft` with + and the time on hover and focus.                                                                                           |
| Footer        | The helper sentence.                                                                                                                                                                                                                 |

## Views

| View  | Classes                                                                  | Content                                                                                                                                                                                             |
| ----- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Week  | `dn-calendar` with `--dn-cal-days: 7`                                    | Seven columns. Range heading "Mon 14 Dec to Sun 20 Dec".                                                                                                                                            |
| Day   | `dn-calendar` with `--dn-cal-days: 1`, blocks `dn-calendar__event--wide` | One wide column. Heading "Tuesday 15 December". Blocks show the time range, patient and act on one line and the status Badge; the slot says "New appointment at 12:00".                             |
| Phone | `dn-calendar dn-calendar--phone`                                         | Toolbar in two rows (Previous, range, Next; then Today and Day \| Week, 44px and more), a strip of the week's seven days, a 44px "Show cancelled" row, then the picked day as a list in time order. |

On a phone the picked day is a list, not a one-column grid: names and acts are read in full instead of cut to an ellipsis, two appointments at one time simply follow each other, the status is a word (Badge), and each free stretch is its own 44px row ("New appointment", "30 min") that a thumb can hit. The strip marks today with the teal disc and the picked day with `primary-soft` and a 1.5px `primary` edge; the figure under a day counts its appointments.

## Blocks

| Length                 | Content                                                       |
| ---------------------- | ------------------------------------------------------------- |
| 30 minutes (`--short`) | One line: start time and patient, the online mark at the end. |
| 60 and 90 minutes      | Time range (with the online mark), patient (bold), act.       |

| Status    | Class                                  | Ground, edge, border                                                                                                  |
| --------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Booked    | `dn-calendar__event--booked` (default) | `info-soft`, `status-booked`, `info-border`                                                                           |
| Completed | `--completed`                          | `success-soft`, `status-completed`, `success-border`                                                                  |
| No-show   | `--noshow`                             | `warning-soft`, `status-noshow`, `warning-border`                                                                     |
| Cancelled | `--cancelled`                          | `surface`, every edge dashed in `status-cancelled`, the name muted and semibold. Shown only with "Show cancelled" on. |

Two appointments at the same time share the column in lanes: `--dn-cal-lane` (0, 1, ...) and `--dn-cal-lanes` (how many).

## States

| State                                     | Live                       | Static class                                                 | Look                                                                                  |
| ----------------------------------------- | -------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Hover (block)                             | `:hover`                   | `is-hover`                                                   | Lifts with `shadow-2`                                                                 |
| Focus (block, slot, strip day)            | `:focus-visible`           | `is-focus`                                                   | The 2px `focus` ring with a 2px gap                                                   |
| Pressed                                   | `:active`                  | `is-pressed`                                                 | Sinks 1px, no shadow                                                                  |
| Selected (its Appointment dialog is open) | `aria-expanded="true"`     | `is-selected`, `is-open`                                     | 1.5px `primary` ring tight to the block, `shadow-2`                                   |
| Slot hover and focus                      | `:hover`, `:focus-visible` | `is-hover`, `is-focus`                                       | Dashed `primary` box on `primary-soft`, "+ 10:30", tooltip "New appointment at 10:30" |
| Today                                     | `aria-current="date"`      | `is-current`                                                 | Teal disc on the number, bold teal weekday                                            |
| Past day                                  |                            | `dn-calendar__dayhead--past`, `dn-calendar__strip-day--past` | Number in `text-muted`                                                                |
| Picked day (phone)                        | `aria-pressed="true"`      | `is-selected`                                                | `primary-soft` with a 1.5px `primary` edge                                            |

States of the whole calendar (the toolbar always stays):

- **Loading**: in the band a Loader line "Loading the appointments..." (`role="status"`); skeleton blocks `dn-calendar__bone` in the grid.
- **Error**: an error Notice "The appointments could not be loaded." with secondary sm "Try again"; the grid stays with working hours and no blocks.
- **No working hours**: an info Notice "Working hours are not shown: your account cannot read them." with secondary sm "Working hours" (clock icon); the grid is plain, no closed time.
- **Empty week**: "No appointments this week." once in the band; the grid stays, free slots still work.

## Content

- Range heading: "Mon 14 Dec to Sun 20 Dec" (week), "Tuesday 15 December" (day). Times on the 24-hour clock, tabular figures, in the practice's time zone (the page header says "Times in Africa/Tunis").
- Block fallbacks: "Unknown patient", "No act".
- Helper: "Click an empty time in the future to start a new appointment there." (phone: "Tap a free time to start a new appointment there.")
- Every block has a full `aria-label` and `title`: "Tue 15 Dec, 09:00 to 09:30, Leila Trabelsi, Check-up and cleaning, Booked" (+ ", booked online").
- Slots: `aria-label` "New appointment, Thursday 17 December at 10:30".

## Do and don't

- Do let the blocks carry the colour; the grid stays quiet (hairlines in `border`, closed time a hatch on `bg`).
- Do keep the status word reachable: in the legend, the aria-label, the title and, where there is room (day view, phone), a Badge.
- Do let the grid scroll sideways inside the card (`dn-calendar__scroll`) when a day column would be narrower than 120px; the hour column stays put. The page itself never scrolls sideways.
- Don't offer a slot on past or closed time; don't draw a slot under a block.
- Don't tell statuses apart by hue alone, and don't fade a cancelled block with opacity: it would fall under 4.5:1.
- Don't put the now line on other days or above the blocks (it would strike through a name).

## Accessibility

What the implementation must do:

- Structure: each day column is a `role="group"` labelled with the long date ("Tuesday 15 December (today)"); inside it the blocks and slots are buttons in time order. A real grid pattern (`role="grid"` with rows of half hours) is the other valid choice; do not mix the two. The header row and the hour column are `aria-hidden="true"` because every button carries its own date and time.
- Keyboard: Tab enters the grid once (roving tabindex); arrow Up and Down move between blocks and free slots of a day, Left and Right to the same time on the next day, Home and End to the first and last item of the day, Page Up and Page Down to the previous and next week. Enter or Space opens the "Appointment" dialog (block) or the "New appointment" dialog (slot); closing the dialog returns focus to the block, which shows the selected ring while the dialog is open (`aria-expanded="true"`).
- The range heading is an `h2` with `aria-live="polite"`, so "Mon 21 Dec to Sun 27 Dec" is read after Next.
- Status never by colour alone: the word in the aria-label, the legend, the dashed cancelled block, Badges in day view and on the phone.
- The now line, the now pill, the hatch and the online mark are decorative (`aria-hidden="true"`); "booked online" is in the block's label.
- "Show cancelled" is a Switch (`role="switch"`). The scroll box is a focusable `role="region"` with a label.
- Targets: 40px controls at desktop; on a phone 44px rows and icon buttons, 48px Today, 52px Day \| Week track, 64px strip days.
- Reduced motion: the skeleton blocks stop pulsing.

What the consumer provides: appointments (start, end, status, patient name or none, act name or none, booked online or not, cancelled by whom), the working hours per weekday and closed periods, the practice's time zone, the current time, the first and last hour shown, the selected appointment, and handlers for Previous, Next, Today, the view, "Show cancelled", a block and a slot.

## Positioning

Blocks, closed time, slots and skeletons sit absolutely in their day column; the page sets numbers (no units) in inline custom properties, read by the stylesheet:

| Property                            | On                                                     | Meaning                                               |
| ----------------------------------- | ------------------------------------------------------ | ----------------------------------------------------- |
| `--dn-cal-hours`, `--dn-cal-days`   | `dn-calendar__grid`                                    | Hours shown, number of day columns                    |
| `--dn-cal-col-min`                  | `dn-calendar__grid` or `dn-calendar`                   | Narrowest day column before scrolling (default 120px) |
| `--dn-cal-start`, `--dn-cal-length` | block, closed, slot, bone                              | Half hours from the first hour; length in half hours  |
| `--dn-cal-lane`, `--dn-cal-lanes`   | block                                                  | Lane and lane count when times overlap                |
| `--dn-cal-at`                       | hour label (hours), now line and now pill (half hours) | Position from the first hour                          |

A half hour is 32px (`--dn-cal-slot`), an hour 64px.

## Classes

| Class                                                                                                                                                                                              | Purpose                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `dn-calendar` (+ `--phone`)                                                                                                                                                                        | The card                                                                                               |
| `dn-calendar__toolbar`, `__nav`, `__range`, `__controls`, `__toolbar-row`                                                                                                                          | Toolbar, its groups and the range heading                                                              |
| `dn-calendar__legend`, `__legend-item`, `__swatch` (+ `--closed`, `--booked`, `--completed`, `--noshow`, `--cancelled`)                                                                            | Legend                                                                                                 |
| `dn-calendar__band` (+ `--center`), `__empty`                                                                                                                                                      | Message band, empty-week line                                                                          |
| `dn-calendar__scroll`, `__grid`, `__head`, `__corner`, `__dayhead` (+ `--past`), `__weekday`, `__date`                                                                                             | Grid frame and day headers                                                                             |
| `dn-calendar__body`, `__hours`, `__hour`, `__day`                                                                                                                                                  | Hour column and day columns                                                                            |
| `dn-calendar__closed`, `__closed-label`                                                                                                                                                            | Closed time                                                                                            |
| `dn-calendar__event` (+ `--completed`, `--noshow`, `--cancelled`, `--short`, `--wide`, `--inline`), `__event-time`, `__event-clock`, `__event-main`, `__event-name`, `__event-act`, `__event-mark` | Appointment block                                                                                      |
| `dn-calendar__slot`                                                                                                                                                                                | Free future half hour                                                                                  |
| `dn-calendar__slot--end`                                                                                                                                                                           | On slots of the last column: their tooltip ends at the slot's right edge so the grid never cuts it off |
| `dn-calendar__now`, `__now-label`                                                                                                                                                                  | Now line and its time                                                                                  |
| `dn-calendar__bone`                                                                                                                                                                                | Skeleton block                                                                                         |
| `dn-calendar__footer`                                                                                                                                                                              | Helper sentence                                                                                        |
| `dn-calendar__strip`, `__strip-day` (+ `--past`), `__strip-weekday`, `__strip-date`, `__strip-count`                                                                                               | Phone day strip                                                                                        |
| `dn-calendar__switch-row`, `__agenda-head`, `__agenda-title`, `__agenda-meta`, `__agenda`, `__agenda-item`, `__agenda-time`, `__agenda-end`, `__free`, `__free-meta`, `__agenda-closed`            | Phone day list                                                                                         |

Built with Button, IconButton, SegmentedControl, Switch, Badge, Loader, Tooltip, Notice and PageHeader, used by their own classes.

## Tokens

`surface`, `bg`, `surface-muted`, `border`, `border-control`, `text`, `text-muted`, `text-subtle`, `primary`, `on-primary`, `primary-text`, `primary-soft`, `primary-soft-strong`, `outline-pressed`, `info-soft`, `info-border`, `success-soft`, `success-border`, `warning-soft`, `warning-border`, `status-booked`, `status-completed`, `status-noshow`, `status-cancelled`, `focus`, `shadow-1`, `shadow-2`, `radius-8`, `radius-12`, `radius-14`, `radius-full`, `line`, `line-strong`, `target-min`, `icon-xs`, `icon-sm`, `icon-md`, `icon-lg`, `space-2` to `space-64`, `weight-regular`, `weight-semibold`, `weight-bold`, `font-sans`.
