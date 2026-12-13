# TablePager

Previous, where you are, and Next under a table or a list that is split into pages.

## When to use

- Under every list that shows a page at a time: patients, acts, online bookings, practices.
- Hide it when everything fits on one page. Do not use it for steps of a task (a form with steps) or for sorting.

## Variants

| Variant                        | Class                                    | Meaning                                                                   |
| ------------------------------ | ---------------------------------------- | ------------------------------------------------------------------------- |
| In a table card (default look) | `dn-table-pager dn-table-pager--footer`  | A line above; the summary left, the controls right. Direction A's footer. |
| Centred                        | `dn-table-pager dn-table-pager--centred` | Controls only, in the middle, for a list with no card                     |
| Phone                          | automatic under 600px of width           | Summary centred above; Previous and Next share the width at 48px          |

## Content

- Summary: "Showing 8 of 11 patients": how many rows are on this page, the total, the noun ("patients", "acts"). With one result: "Showing 1 of 1 patient".
- Page: "Page 1 of 2" (not "1 / 2"; this wording is Direction A's proposal).
- Buttons: "Previous" with a left chevron, "Next" with a right chevron.

## States

| State                 | How                                                  |
| --------------------- | ---------------------------------------------------- |
| First page            | Previous is `disabled`                               |
| Last page             | Next is `disabled`                                   |
| Hover, focus, pressed | Button states (`is-hover`, `is-focus`, `is-pressed`) |
| Loading the next page | Keep the buttons; show the table's own loading state |

## Accessibility

- A `<nav aria-label="Pages">` holding real `<button type="button">`s. The page words are plain text; announce a change by moving focus to the table heading or by an `aria-live="polite"` region on the summary.
- Disabled buttons are exempt from contrast and are skipped by Tab; phone buttons are 48px high.

## Classes

| Class                                          | Purpose                                                                |
| ---------------------------------------------- | ---------------------------------------------------------------------- |
| `dn-table-pager`                               | The `nav`, a size container                                            |
| `dn-table-pager--footer`, `--centred`          | Form                                                                   |
| `dn-table-pager__bar`                          | The row                                                                |
| `dn-table-pager__summary`                      | "Showing 8 of 11 patients"                                             |
| `dn-table-pager__controls`                     | Previous, page, Next                                                   |
| `dn-table-pager__page`                         | "Page 1 of 2"; under 600px it takes its own line above the two buttons |
| `dn-button dn-button--secondary dn-button--sm` | The two buttons (Button)                                               |

## Tokens

`border`, `text-subtle`, `text-muted`, `control-lg`, `radius-12`, `space-12`, `space-16`, `line`, `weight-semibold`, `font-sans`.
