# MultiSelect

A multi-select lets the user pick several values from a list; the picked values show as small removable chips in the box.

## When to use

- Use it for choosing several of a known list of 4 to 20 options (for example statuses to filter by).
- For one value use Select. For free text that becomes tags use TagInput. For two or three yes/no choices use checkboxes.
- Not drawn on A's boards: designed here from the Input box, the tag chip of the tag input and the menu look.

## States

| State               | Live                            | Static class  | Look                                                                                             |
| ------------------- | ------------------------------- | ------------- | ------------------------------------------------------------------------------------------------ |
| Closed, empty       |                                 |               | Placeholder in `text-subtle` ("Select statuses"), chevron down                                   |
| Closed, with values |                                 |               | 24px chips (`primary-soft`, `primary-text`) with a remove button each; they wrap onto more lines |
| Hover               | `:hover`                        | `is-hover`    | Edge darkens                                                                                     |
| Focus               | `:focus-visible` on the trigger | `is-focus`    | Teal edge and halo                                                                               |
| Open                | `aria-expanded="true"`          | `is-open`     | Focus look, chevron turned over, list shown under the box                                        |
| Invalid             | `aria-invalid="true"`           | `is-invalid`  | `danger` edge, `error-soft` halo, message under it                                               |
| Disabled            | `disabled`                      | `is-disabled` | Flat grey; chips grey                                                                            |

The option list is `surface-raised`, radius 16, shadow level 3, padding 8, rows 44px high with radius 10. A hovered row is `surface-muted`; a picked row is `primary-soft` with a `primary-text` word and a check on the right; the keyboard row (`is-focus` with `dn-focus-inset`) gets the inset focus ring.

## Content

- Placeholder says what is picked: "Select statuses". Options are the product's words: Booked, Completed, Cancelled, No-show.
- The list stays open while picking; Escape or a click outside closes it. The chevron replaces the old "▲" and "▼" text characters.

## Accessibility

- The trigger is a `<button role="combobox" aria-haspopup="listbox" aria-expanded aria-controls>`; the list is `<ul role="listbox" aria-multiselectable="true">` of `<li role="option" aria-selected>`.
- Label it with `aria-labelledby` to the field label. Keyboard: Down / Up move the row, Space or Enter toggles it, Escape closes, Backspace in the closed box does not remove chips (use their buttons).
- Each chip's remove button has `aria-label="Remove Booked"`; the check and chevron are `aria-hidden`.
- Needs script to open and close (not part of this static system).

## Classes

| Class                                                                         | Purpose                                            |
| ----------------------------------------------------------------------------- | -------------------------------------------------- |
| `dn-multiselect`                                                              | Wrapper and position anchor                        |
| `dn-multiselect--lg`                                                          | 48px high (phones)                                 |
| `dn-multiselect__box`                                                         | The bordered box that holds chips                  |
| `dn-multiselect__tag`, `dn-multiselect__remove`                               | A picked chip and its remove button                |
| `dn-multiselect__trigger`                                                     | The button covering the box (placeholder, chevron) |
| `dn-multiselect__placeholder`, `dn-multiselect__chevron`                      | Placeholder words, chevron icon                    |
| `dn-multiselect__menu`, `dn-multiselect__option`, `dn-multiselect__check`     | The list, a row, the check                         |
| `is-hover`, `is-focus`, `is-open`, `is-invalid`, `is-disabled`, `is-selected` | Static states                                      |

## Tokens

`surface`, `surface-raised`, `surface-muted`, `border`, `border-control`, `border-control-hover`, `primary`, `primary-soft`, `primary-soft-strong`, `primary-text`, `danger`, `error-soft`, `fill-disabled`, `text`, `text-muted`, `text-subtle`, `text-disabled`, `shadow-3`, `control-md`, `control-lg`, `target-min`, `radius-10`, `radius-16`, `radius-full`, `space-2`, `space-4`, `space-6`, `space-8`, `space-12`, `space-40`, `icon-md`, `icon-xs`, `line`, `halo-width`, `font-sans`.
