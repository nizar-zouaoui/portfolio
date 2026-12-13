# SegmentedControl

A segmented control switches between two or three exclusive modes of the same view, such as "Day" and "Week" in the calendar.

## When to use

- Use it for a mode that changes what the page shows at once, with two or three short words ("Day / Week").
- Use Chips for picking a time, a RadioGroup for a form answer, Tabs for separate pages of content. Do not use it for more than three choices.
- For the light, dark and system choice use ThemeSwitch (same look, icons only).

## Variants and sizes

One look: a `surface-muted` track with a raised, bold selected segment.

| Size | Class              | Track / segment | Use                        |
| ---- | ------------------ | --------------- | -------------------------- |
| sm   | `dn-segmented--sm` | 36 / 28         | Dense toolbars             |
| md   | (none)             | 40 / 32         | Calendar toolbar (default) |
| lg   | `dn-segmented--lg` | 52 / 44         | Phones                     |

`dn-segmented--full` stretches the track and shares the width equally.

## States

| State    | Live                  | Static class  | Look                                                                    |
| -------- | --------------------- | ------------- | ----------------------------------------------------------------------- |
| Selected | `aria-pressed="true"` | `is-selected` | Raised `surface-raised` segment, `border` edge, `shadow-1`, bold word   |
| Hover    | `:hover`              | `is-hover`    | Unselected segment gets `outline-pressed` fill and the main text colour |
| Focus    | `:focus-visible`      | `is-focus`    | 2px `focus` ring, 2px gap                                               |
| Pressed  | `:active`             | `is-pressed`  | `border` fill                                                           |
| Disabled | `disabled`            | `is-disabled` | `text-disabled` words; a selected one stays on `surface`                |

## Content

- One or two short words per segment, sentence case: "Day", "Week". The group is named with `aria-label`: "View".
- Order from the smaller to the larger unit; the current mode is selected at load.

## Accessibility

- `<div class="dn-segmented" role="group" aria-label="View">` holding `<button type="button" class="dn-segmented__option" aria-pressed>` elements; exactly one is pressed.
- Tab moves between segments, Space or Enter selects. A change of view is announced by the content's own live region (the calendar range heading).
- Words hold 4.5:1 on the track and on the selected segment in both themes.

## Classes

| Class                                                              | Purpose                |
| ------------------------------------------------------------------ | ---------------------- |
| `dn-segmented`                                                     | The track              |
| `dn-segmented__option`                                             | One segment (a button) |
| `dn-segmented--sm`, `--lg`, `--full`                               | Size, full width       |
| `is-hover`, `is-focus`, `is-pressed`, `is-selected`, `is-disabled` | Static states          |

## Tokens

`surface-muted`, `surface-raised`, `surface`, `border`, `outline-pressed`, `text`, `text-muted`, `text-disabled`, `shadow-1`, `control-md`, `control-sm`, `target-min`, `radius-8`, `space-2`, `space-6`, `space-12`, `space-16`, `space-20`, `icon-md`, `line`, `weight-semibold`, `weight-bold`, `font-sans`.
