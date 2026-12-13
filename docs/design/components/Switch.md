# Switch

A switch turns one setting on or off and takes effect at once, such as "Show archived" above a list.

## When to use

- Use it for a setting or filter that applies immediately: "Show archived" above patients and acts, "Show cancelled" in the calendar, "Online booking", "Listed in the doctor search".
- Use a Checkbox for an option that is saved with a form's Save button.

## Variants

| Variant | Class           | Size                                  | Use                  |
| ------- | --------------- | ------------------------------------- | -------------------- |
| Default | `dn-switch`     | 44 x 24, knob 18 with a check when on | Settings and forms   |
| Small   | `dn-switch--sm` | 36 x 20, knob 14                      | Toolbars above lists |

## States

| State    | Live                   | Static class  | Look                                                                 |
| -------- | ---------------------- | ------------- | -------------------------------------------------------------------- |
| Off      | `aria-checked="false"` |               | `border-control` track, `knob` on the left                           |
| On       | `aria-checked="true"`  | `is-selected` | `primary` track, knob slides right, check on the knob (default size) |
| Hover    | `:hover`               | `is-hover`    | Darker track (off: `border-control-hover`; on: `primary-hover`)      |
| Focus    | `:focus-visible`       | `is-focus`    | 2px `focus` ring around the track                                    |
| Pressed  | `:active`              | `is-pressed`  | Deeper track                                                         |
| Disabled | `disabled`             | `is-disabled` | `fill-disabled` track, `text-disabled` label                         |

Add `is-disabled` to the `dn-switch` wrapper too, so the label dims.

## Content

- The label names what is switched on, not the action: "Show archived", "Online booking", "Listed in the doctor search".
- Help text under the label explains the effect: "Patients can find your public profile by name, city and speciality." The state is not written in the label.

## Accessibility

- A `<button type="button" role="switch" aria-checked aria-labelledby>`; the label element has the id. The page script toggles `aria-checked` and flips the state; the click target should include the label text.
- Space or Enter toggles. The state is announced as "on" or "off". The on state also shows a check, not colour alone.

## Classes

| Class                                                              | Purpose                         |
| ------------------------------------------------------------------ | ------------------------------- |
| `dn-switch` (+ `--sm`)                                             | Row of control and text         |
| `dn-switch__control`                                               | The button (track)              |
| `dn-switch__knob`                                                  | The knob (holds the check icon) |
| `dn-switch__text`, `dn-switch__help`                               | Label, help line                |
| `is-hover`, `is-focus`, `is-pressed`, `is-selected`, `is-disabled` | Static states                   |

The tap area is 44px high: an invisible `::after` on `dn-switch__control` reaches 10px above and below the 24px track, so the layout does not move.

## Tokens

`border-control`, `border-control-hover`, `text-muted`, `primary`, `primary-hover`, `primary-pressed`, `on-primary`, `knob`, `shadow-knob`, `fill-disabled`, `text`, `text-subtle`, `text-disabled`, `focus`, `radius-full`, `space-2`, `space-12`, `weight-semibold`, `weight-regular`.
