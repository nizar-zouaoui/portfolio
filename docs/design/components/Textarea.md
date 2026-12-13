# Textarea

A textarea is a multi-line text box for free text such as appointment notes, a procedure description or a bio.

## When to use

- Use it when the answer is more than a line: "Appointment notes", "Procedure description", "Bio", "Reason for rejection", "Note for the practice".
- For one line use Input.

## Variants and states

Four rows by default (112px minimum); set `rows` for more. Resizing by hand is off. States:

| State    | Live                                 | Static class  | Look                                                                 |
| -------- | ------------------------------------ | ------------- | -------------------------------------------------------------------- |
| Hover    | `:hover`                             | `is-hover`    | Edge darkens to `border-control-hover`                               |
| Focus    | `:focus-visible` on the control      | `is-focus`    | No outline: teal `primary` edge and a 3px `primary-soft-strong` halo |
| Invalid  | `aria-invalid="true"` on the control | `is-invalid`  | `danger` edge and a 3px `error-soft` halo; the message sits under it |
| Disabled | `disabled` on the control            | `is-disabled` | Flat `fill-disabled`, `border` edge, `text-disabled` text            |

Read-only (`readonly`, `is-readonly`) uses the quiet `surface-muted` fill.

## Character counter

Where the product has a maximum, set `maxlength` and put the counter on the help line (`dn-field__meta`): help on the left ("Only the practice reads it."), count on the right ("38 / 500 characters"). Link it with `aria-describedby`. Do not add a counter where there is no limit.

## Content

- Placeholder shows what to write ("Symptoms, history, treatment plan"); the help text says what it is for ("Describe the patient's condition, symptoms, or treatment plan").
- Errors tell the rule: "Write at least 10 characters".

## Accessibility

- A real `<textarea>` with a `<label for>`; the focus look is drawn on the box.
- `aria-describedby` links help, count and error; `aria-invalid="true"` marks the error.
- The count is plain text, not live-announced; do not use `aria-live` on it.

## Classes

| Class                                                              | Purpose                                                 |
| ------------------------------------------------------------------ | ------------------------------------------------------- |
| `dn-textarea`                                                      | The box (border, radius, padding 10 12, min height 112) |
| `dn-textarea__control`                                             | The native `<textarea>`                                 |
| `is-hover`, `is-focus`, `is-invalid`, `is-readonly`, `is-disabled` | Static states on the box                                |

## Tokens

`surface`, `surface-muted`, `border`, `border-control`, `border-control-hover`, `primary`, `primary-soft-strong`, `danger`, `error-soft`, `fill-disabled`, `text`, `text-subtle`, `text-disabled`, `radius-10`, `space-12`, `line`, `halo-width`, `font-sans`.
