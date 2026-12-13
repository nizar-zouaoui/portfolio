# Chip

A chip is a small pickable choice: a free booking time, or a suggested speciality to add.

## When to use

- Time chip: the free times of a day on the booking card ("09:00", "09:30", selected "10:00"). One can be selected at a time (the page keeps that rule).
- Suggestion chip: speciality suggestions under the tag input ("Implants", "Endodontics", "Orthodontics"). Pressing one adds it as a tag.
- Use a SegmentedControl for 2 or 3 modes of a view ("Day / Week"); use a RadioGroup for a form answer.

## Variants

| Variant         | Class                 | Meaning                                                | Example      |
| --------------- | --------------------- | ------------------------------------------------------ | ------------ |
| Time chip       | `dn-chip`             | A free time, 40px, square-ish corners, tabular numbers | 09:00        |
| Suggestion chip | `dn-chip--suggestion` | Small pill, dashed edge, plus icon                     | Orthodontics |
| Phone size      | `dn-chip--lg`         | 48px tall for phone booking                            | 10:00        |

Layout: `dn-chip-group` is a wrapping row (gap 8); `dn-chip-grid` is the three-column grid of the booking card (each chip fills its column).

## States

| State            | Live                  | Static class  | Look                                                                                                                              |
| ---------------- | --------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Hover            | `:hover`              | `is-hover`    | `surface-muted` fill, darker edge                                                                                                 |
| Focus            | `:focus-visible`      | `is-focus`    | 2px `focus` ring, 2px gap                                                                                                         |
| Pressed          | `:active`             | `is-pressed`  | Sinks 1px, `outline-pressed` fill                                                                                                 |
| Selected         | `aria-pressed="true"` | `is-selected` | `primary-soft` tint, 1.5px `primary` edge, `primary-text` word, check icon before the time (the check icon is part of the markup) |
| Disabled (taken) | `disabled`            | `is-disabled` | Flat `fill-disabled`, `text-disabled`, struck through                                                                             |

## Content

- Times are 24-hour, "09:00", in the practice's time zone; the day is named above the group ("Tuesday 15 December").
- Keep taken times in their place, disabled, so the columns do not jump.
- Suggestions are the speciality names as the practice would write them: General dentistry, Orthodontics, Implants, Endodontics, Periodontics, Paediatric dentistry, Oral surgery, Cosmetic dentistry.

## Accessibility

- A `<button type="button" aria-pressed="true|false">`; the group has `role="group"` and an `aria-label` ("Free times on Tuesday 15 December").
- Selection is not colour alone: the check and the heavier edge show it. A taken time is struck through as well as grey.
- Keyboard: Tab between chips, Space or Enter toggles.

## Classes

| Class                                                              | Purpose                         |
| ------------------------------------------------------------------ | ------------------------------- |
| `dn-chip`                                                          | Time chip                       |
| `dn-chip--suggestion`, `dn-chip--lg`                               | Suggestion form, phone size     |
| `dn-chip-group`, `dn-chip-grid`                                    | Wrapping row, three-column grid |
| `is-hover`, `is-focus`, `is-pressed`, `is-selected`, `is-disabled` | Static states                   |

## Tokens

`surface`, `surface-muted`, `outline-pressed`, `border-control`, `border-control-hover`, `border`, `text`, `text-muted`, `text-disabled`, `fill-disabled`, `primary`, `primary-hover`, `primary-pressed`, `primary-soft`, `primary-soft-strong`, `primary-text`, `control-sm`, `control-md`, `control-lg`, `radius-10`, `radius-12`, `radius-full`, `space-4`, `space-6`, `space-8`, `space-12`, `space-14`, `line`, `line-strong`, `icon-sm`, `weight-semibold`, `font-sans`.
