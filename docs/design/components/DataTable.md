# DataTable

The table card of every dashboard list: a toolbar with search and a switch, a sortable header, rows with two-line cells and quiet row actions, and a footer for the count and the pager.

## When to use

- Use it for a list of records that has columns, is sorted, searched or paged: Patients, Acts, Online bookings, one patient's Appointments.
- On a phone a list of patients is a stack of cards: use PatientCard. A table never reflows; below its natural width it scrolls sideways inside its own card.
- Use a plain Card with a description list for one record, not a one-row table.

## Parts and variants

| Part          | Class                                                      | Notes                                                                                                                                                                                                                                           |
| ------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Card          | `dn-table-card`                                            | Surface, 1px edge, radius 14, shadow 1; clips its children                                                                                                                                                                                      |
| Toolbar       | `dn-table-card__toolbar`                                   | Padding 16, bottom line; SearchInput (`dn-search--toolbar`, 320px) on the left, Switch "Show archived" on the right; wraps when narrow                                                                                                          |
| Scroll box    | `dn-table-card__scroll`                                    | Holds the table; give it `role="region"`, `aria-label` and `tabindex="0"` so the keyboard can scroll it                                                                                                                                         |
| Table         | `dn-table`                                                 | A real `<table>`, full width, never narrower than 720px                                                                                                                                                                                         |
| Header cell   | `dn-table__head`                                           | 44px high, `surface-muted`, 13px bold; `--name`, `--contact`, `--date`, `--actions-wide` set the column widths of the patients list; `--actions` right-aligns the actions column                                                                |
| Sort button   | `dn-table__sort` + `dn-table__sort-icon`                   | A `<button>` in the `<th>`; the arrow follows `aria-sort` on the `<th>`                                                                                                                                                                         |
| Row           | `dn-table__row`                                            | Hover tints the cells `surface-muted`; `dn-table__row--archived` mutes the avatar                                                                                                                                                               |
| Cell          | `dn-table__cell`                                           | Padding 14 / 16, line underneath, none under the last row; `--nowrap`, `--top`, `--actions`                                                                                                                                                     |
| Row actions   | `dn-table__actions`                                        | Quiet and destructive quiet small Buttons, right-aligned                                                                                                                                                                                        |
| Name          | `dn-table__name`                                           | Bold 15px link; wraps; goes inside `dn-avatar-row__text` next to an Avatar                                                                                                                                                                      |
| Contact cell  | `dn-table__stack`, `dn-table__line`, `dn-table__line--sub` | Phone (14px, tabular) over email or "No email" (13px, breaks anywhere); 16px icons                                                                                                                                                              |
| Two-line cell | `dn-table__primary` (`--bold`), `dn-table__secondary`      | Date over "Age: 35 years"; time over reason                                                                                                                                                                                                     |
| Note cell     | `dn-table__text`                                           | 160 to 280px wide, wraps                                                                                                                                                                                                                        |
| Footer        | `dn-table-card__footer`, `dn-table-card__count`            | The count alone ("Showing 8 of 11 patients"). With more than one page, TablePager in its footer form takes this place, straight in the card (it carries the count on its left); never put it inside `dn-table-card__footer`, where it collapses |

## States

| State                                      | How                                                                                                                                                                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sorted ascending / descending / not sorted | `aria-sort="ascending"`, `"descending"`, `"none"` on the `<th>`. Ascending: teal up arrow, header word in `text`. Descending: the same arrow turned over (use the `arrow-up` icon with `dn-icon--bold`). Not sorted: grey `arrows-up-down` |
| Row hover                                  | `:hover`, or `is-hover` on the `<tr>`                                                                                                                                                                                                      |
| Sort button hover, pressed, focus          | `:hover` / `is-hover`, `:active` / `is-pressed`, focus ring from the base file                                                                                                                                                             |
| Archived rows                              | `dn-table__row--archived`, the Archived badge (neutral Badge) under the name, only Appointments and Restore                                                                                                                                |
| Loading                                    | Keep toolbar and header; under them a `dn-table-card__loading` line with `dn-loader-inline role="status"` ("Loading data...") and three `dn-skeleton-row` rows (`dn-table-card__bone--long`, `--mid`, `--short` set the widths)            |
| Empty                                      | EmptyState compact under the header: "No patients yet." with "Add patient"; with archived on: "No archived patients."                                                                                                                      |
| No search result                           | EmptyState compact with the search icon: `Nothing matches "Hamza".` and no action                                                                                                                                                          |

## Content

- Column names are the product's: "Patient name", "Contact information", "Birth date"; "Time", "Reason", "Patient", "Note", "Status" for Online bookings. The last column has no visible title: give it `<span class="dn-sr-only">Actions</span>`.
- Row actions are words, no icons: Appointments, Edit, Archive (destructive quiet); on archived rows Appointments, Restore. In Online bookings: "Link to a patient", "Cancel".
- Dates are "9 Jan 1991", ages "Age: 35 years", prices "40 DT". Missing email: "No email". Missing note: "No note".
- Status uses Badge: Booked info, Completed success, Cancelled neutral dashed with "by the patient" or "by the practice" under it.

## Accessibility

- A real `<table>` with `<caption class="dn-sr-only">` ("Patients"), `<th scope="col">` for headers and `<th scope="row">` for the cell that names the row (the patient, the time).
- Sorting: a `<button>` inside the `<th>` and `aria-sort` on the `<th>`; the arrow icon is decorative. Only the sorted column carries a direction.
- The scroll box is focusable and labelled; the toolbar search has an `aria-label`; the switch is named by its text.
- Loading: the status line is a live region; the skeleton rows are `aria-hidden="true"`.
- Header words and body text hold 4.5:1 on their grounds in both themes; the arrows are not the only carrier of the sort (the word is bold and `aria-sort` is set).

## Tokens

`surface`, `surface-muted`, `border`, `text`, `text-muted`, `text-subtle`, `primary-text`, `primary-soft`, `primary-soft-strong`, `shadow-1`, `radius-14`, `radius-8`, `line`, `target-min`, `control-sm`, `space-2`, `space-4`, `space-6`, `space-8`, `space-12`, `space-14`, `space-16`, `icon-sm`, `weight-regular`, `weight-bold`, `font-sans`.
