# Input

An input is a one-line text box for typed values: names, email, phone, numbers, dates and passwords.

## When to use

- Use it inside a Field. Use `type` to get the right keyboard and checks: `text`, `email`, `tel`, `number`, `date`, `password`.
- For a fixed list of choices use Select; for several lines use Textarea; for a search box use SearchInput.

## Variants

| Variant           | Class / markup                            | Use                                                                            |
| ----------------- | ----------------------------------------- | ------------------------------------------------------------------------------ |
| Plain             | `dn-input`                                | Most fields                                                                    |
| With a left icon  | `dn-input__icon` before the input         | Email (mail), phone (phone), password (lock): repeats the meaning of the label |
| With a right icon | `dn-input__icon` after the input          | Decorative hints only                                                          |
| Password          | `dn-input__toggle` button after the input | Show / hide the typed password                                                 |
| lg                | `dn-input--lg`                            | Every input on a phone (48px)                                                  |

md is 40px, radius 10, edge `border-control`, padding 0 12, gap 8, text 15px.

## States

| State                                                                                                                                                                                          | Live                                 | Static class  | Look                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------- | -------------------------------------------------------------------- |
| Hover                                                                                                                                                                                          | `:hover`                             | `is-hover`    | Edge darkens to `border-control-hover`                               |
| Focus                                                                                                                                                                                          | `:focus-visible` on the control      | `is-focus`    | No outline: teal `primary` edge and a 3px `primary-soft-strong` halo |
| Invalid                                                                                                                                                                                        | `aria-invalid="true"` on the control | `is-invalid`  | `danger` edge and a 3px `error-soft` halo; the message sits under it |
| Disabled                                                                                                                                                                                       | `disabled` on the control            | `is-disabled` | Flat `fill-disabled`, `border` edge, `text-disabled` text            |
| Read-only (`readonly` on the control, `is-readonly`) keeps full-strength text on a `surface-muted` fill with a quiet `border` edge: it cannot be edited, so it does not wear the control edge. |

## Content

- Placeholders show an example, never the label: "Tunis" for City, "Enter your email address", "DD/MM/YYYY". They are `text-subtle` and vanish when typing, so put anything the user must keep reading in help text.
- Password: the eye button says "Show password" and, once shown, "Hide password" (`aria-label` and `title` change with the state).

## Accessibility

- A real `<input>` inside the `dn-input` box, with a `<label for>` from the Field. Never rely on the placeholder.
- The eye is a `<button type="button">` 32px square (44px in the 48px box: `dn-input--lg`, or any input of a phone form) with an `aria-label`; icons inside the box are `aria-hidden="true"`.
- Focus is drawn on the whole box (teal edge and halo, 3:1 or more); the bare input draws no outline of its own.
- Use `autocomplete` (`name`, `email`, `current-password`) and `inputmode="tel"` where it fits. Phone boxes use the lg size so the target is 48px.
- Placeholder text 5.8:1 light, 6.4:1 dark; typed text on `surface` is 14:1 or more.

## Classes

| Class                                                              | Purpose                                                      |
| ------------------------------------------------------------------ | ------------------------------------------------------------ |
| `dn-input`                                                         | The box (border, radius, height)                             |
| `dn-input--lg`                                                     | 48px high                                                    |
| `dn-input__control`                                                | The native `<input>`                                         |
| `dn-input__icon`                                                   | Left or right icon (18px, `text-subtle`, teal while focused) |
| `dn-input__toggle`                                                 | The show / hide button of a password                         |
| `is-hover`, `is-focus`, `is-invalid`, `is-readonly`, `is-disabled` | Static states on the box                                     |

## Tokens

`surface`, `surface-muted`, `border`, `border-control`, `border-control-hover`, `primary`, `primary-soft-strong`, `primary-text`, `danger`, `error-soft`, `fill-disabled`, `text`, `text-muted`, `text-subtle`, `text-disabled`, `outline-pressed`, `control-md`, `control-sm`, `control-lg`, `radius-8`, `radius-10`, `space-6`, `space-8`, `space-12`, `icon-md`, `line`, `halo-width`, `font-sans`.
