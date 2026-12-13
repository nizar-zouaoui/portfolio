# RadioGroup

A radio group asks for exactly one answer out of a short list, with a legend that names the question.

## When to use

- Use it when two to five options are all worth seeing at once: "Reason for the visit", "Payment", "Language".
- Use a Select for longer lists, a Checkbox for a single yes or no, a SegmentedControl for view modes.

## Variants

| Variant            | Class                                                        | Use                                                                                                   |
| ------------------ | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Vertical (default) | `dn-radio-group`                                             | Options on top of each other, gap 12                                                                  |
| Horizontal         | `dn-radio-group--horizontal`                                 | Two or three short words ("French", "Arabic", "English")                                              |
| Card rows          | `dn-radio-group--cards` with `dn-radio--card` on each option | Choices with a duration and price; the selected row gets the `primary-soft` tint and a `primary` edge |

## States (per option)

| State     | Live                  | Static class  | Look                                         |
| --------- | --------------------- | ------------- | -------------------------------------------- |
| Unchecked |                       |               | 20px round box, 1.5px `border-control` edge  |
| Checked   | `checked`             |               | `primary` edge and a 10px `primary` dot      |
| Hover     | `:hover`              | `is-hover`    | Darker edge; card rows get `surface-muted`   |
| Focus     | `:focus-visible`      | `is-focus`    | 2px `focus` ring around the circle           |
| Invalid   | `aria-invalid="true"` | `is-invalid`  | `danger` edge, `error-soft` halo             |
| Disabled  | `disabled`            | `is-disabled` | `fill-disabled` circle, `text-disabled` text |

## Content

- The legend is the question or topic: "Reason for the visit". Options are short and parallel: "Paid", "Pending", "To pay at the practice".
- Card rows can carry a detail in regular text after the name: "Check-up and cleaning (30 minutes, price 40 DT)", "Filling (60 minutes, price 70 DT)".
- Pre-select a sensible option if one is the norm; otherwise show an error if the person submits without one.

## Accessibility

- `<fieldset>` with a `<legend>`, and real `<input type="radio">` elements sharing one `name`. Arrow keys move between options of a group, Tab leaves it.
- The label wraps the input so the whole row is the target (at least 44px high on phones: card rows are 46px).
- Add `is-disabled` to the option label when its input is disabled so the text dims.

## Classes

| Class                                                              | Purpose                                   |
| ------------------------------------------------------------------ | ----------------------------------------- |
| `dn-radio-group` (+ `--horizontal`, `--cards`)                     | The fieldset                              |
| `dn-radio-group__legend`, `dn-radio-group__options`                | Legend, the option list                   |
| `dn-radio` (+ `--card`)                                            | One option (a label)                      |
| `dn-radio__control`, `dn-radio__input`, `dn-radio__dot`            | The 20px wrapper, the real input, the dot |
| `dn-radio__text`, `dn-radio__detail`, `dn-radio__help`             | Name, regular-weight detail, help line    |
| `is-hover`, `is-focus`, `is-invalid`, `is-selected`, `is-disabled` | Static states                             |

## Tokens

`surface`, `surface-muted`, `border-control`, `border-control-hover`, `border`, `primary`, `primary-hover`, `primary-soft`, `danger`, `error-soft`, `fill-disabled`, `text`, `text-muted`, `text-subtle`, `text-disabled`, `focus`, `radius-12`, `radius-full`, `line`, `line-strong`, `halo-width`, `space-2`, `space-8`, `space-12`, `space-14`, `space-24`, `weight-semibold`, `weight-regular`.
