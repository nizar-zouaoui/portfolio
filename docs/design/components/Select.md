# Select

A select is a native drop-down list for choosing one value from a short, fixed set, drawn like an input with the system's chevron.

## When to use

- Use it for one choice out of about 3 to 15: appointment duration, status, payment status, time zone, medical act.
- For two or three choices that should stay visible use radios or a segmented control (own components). For several values use MultiSelect. For free text use Input.

## Variants and states

md 40px (default) and `dn-select--lg` 48px for phones. States are the same as Input:

| State    | Live                                 | Static class  | Look                                                                 |
| -------- | ------------------------------------ | ------------- | -------------------------------------------------------------------- |
| Hover    | `:hover`                             | `is-hover`    | Edge darkens to `border-control-hover`                               |
| Focus    | `:focus-visible` on the control      | `is-focus`    | No outline: teal `primary` edge and a 3px `primary-soft-strong` halo |
| Invalid  | `aria-invalid="true"` on the control | `is-invalid`  | `danger` edge and a 3px `error-soft` halo; the message sits under it |
| Disabled | `disabled` on the control            | `is-disabled` | Flat `fill-disabled`, `border` edge, `text-disabled` text            |

A placeholder option (`<option value="" disabled selected>Select medical act</option>`) is shown in `text-subtle`, like an input's placeholder.

## Content

- Options in the order people think of them, in the user's words: "15 minutes", "30 minutes", "1 hour", "1 hour 30 minutes"; Booked, Completed, Cancelled, No-show; Paid, Pending, Free.
- Do not hide an action in an option. Use a placeholder option only where there is no sensible default ("Choose a status").

## Accessibility

- It is a real `<select>`: keyboard, typeahead and the phone's own picker come for free. Label it with `<label for>` inside a Field.
- The chevron is decorative (`aria-hidden`) and passes clicks through to the select.
- Focus is drawn on the box (teal edge and halo); `aria-invalid="true"` and `aria-describedby` link the error.
- The open list is the browser's; it takes the page colours from `color-scheme`.

## Classes

| Class                                               | Purpose                                                     |
| --------------------------------------------------- | ----------------------------------------------------------- |
| `dn-select`                                         | The box (position anchor, border, radius, height)           |
| `dn-select--lg`                                     | 48px high                                                   |
| `dn-select__control`                                | The native `<select>` (appearance none, 40px right padding) |
| `dn-select__chevron`                                | The `chevron-down` icon, 18px, 12px from the right          |
| `is-hover`, `is-focus`, `is-invalid`, `is-disabled` | Static states on the box                                    |

## Tokens

`surface`, `surface-raised`, `border`, `border-control`, `border-control-hover`, `primary`, `primary-soft-strong`, `primary-text`, `danger`, `error-soft`, `fill-disabled`, `text`, `text-muted`, `text-subtle`, `text-disabled`, `control-md`, `control-lg`, `radius-10`, `space-12`, `icon-md`, `line`, `halo-width`, `font-sans`.
