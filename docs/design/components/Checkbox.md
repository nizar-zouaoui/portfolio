# Checkbox

A checkbox is a single yes-or-no option with its label on the right, such as "Bookable online" on an act.

## When to use

- Use it for one independent option that is saved with a form: "Bookable online", "Remember me on this device".
- Use a Switch for a setting that takes effect immediately ("Show archived", "Listed in the doctor search" on its own screen) and a RadioGroup when exactly one of several applies.

## States

| State     | Live                  | Static class                 | Look                                                                                            |
| --------- | --------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------- |
| Unchecked |                       |                              | 20px box, 6px radius, 1.5px `border-control` edge on `surface`                                  |
| Checked   | `checked`             |                              | Solid `primary` box with a white check                                                          |
| Hover     | `:hover` on the label | `is-hover` (on the label)    | Darker edge (checked: `primary-hover`)                                                          |
| Focus     | `:focus-visible`      | `is-focus` (on the label)    | 2px `focus` ring around the box                                                                 |
| Invalid   | `aria-invalid="true"` | `is-invalid` (on the label)  | `danger` edge, 3px `error-soft` halo; message under the label                                   |
| Disabled  | `disabled`            | `is-disabled` (on the label) | `fill-disabled` box, `border` edge, `text-disabled` label and help; works checked and unchecked |

## Content

- The label is a short statement of the option, sentence case: "Bookable online", "Listed in the doctor search", "I accept the terms of use".
- Help text (13px, `text-subtle`) says what turns on: "Patients can choose this procedure when they book online."
- The error says what to do: "Accept the terms to create your account".

## Accessibility

- A real `<input type="checkbox">` inside a `<label>`; the whole label is the click target. The input keeps focus and responds to Space.
- Invalid: `aria-invalid="true"` and `aria-describedby` pointing to the message, which has `role="alert"`.
- When you disable the input, also add `is-disabled` to the label so the text dims (a label cannot read the input's state in every browser).
- The box edge holds 3:1 against its ground; label text 4.5:1.

## Classes

| Class                                                          | Purpose                                       |
| -------------------------------------------------------------- | --------------------------------------------- |
| `dn-checkbox`                                                  | The label: row of box and text                |
| `dn-checkbox__control`                                         | 20px wrapper of input and check               |
| `dn-checkbox__input`                                           | The real input, restyled                      |
| `dn-checkbox__mark`                                            | The check icon (inline SVG, `dn-icon` markup) |
| `dn-checkbox__text`, `dn-checkbox__help`, `dn-checkbox__error` | Label, help line, error line                  |
| `is-hover`, `is-focus`, `is-invalid`, `is-disabled`            | Static states, on the label                   |

## Tokens

`surface`, `border-control`, `border-control-hover`, `border`, `primary`, `primary-hover`, `on-primary`, `danger`, `on-danger`, `error`, `error-soft`, `fill-disabled`, `text`, `text-subtle`, `text-disabled`, `focus`, `radius-6`, `line-strong`, `halo-width`, `focus-width`, `focus-offset`, `space-2`, `space-4`, `space-6`, `space-12`, `icon-sm`, `weight-semibold`, `weight-regular`.
