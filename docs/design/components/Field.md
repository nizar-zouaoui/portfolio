# Field

A field is the frame every form control sits in: a visible label, the control, a help line and an error message.

## When to use

- Wrap every input, select, textarea, multi-select and tag input in a field. The label is always visible; a placeholder is never the label.
- Do not use a field for a search box (it has no visible label, see SearchInput), nor for single checkboxes and switches (they carry their own label).

## Parts

| Part           | Look                                                                       | Example                                                  |
| -------------- | -------------------------------------------------------------------------- | -------------------------------------------------------- |
| Label          | 14/20 semibold `text`, 6px above the control                               | "Full name", "Phone number"                              |
| Required star  | `error` red `*`, 4px after the label, `aria-hidden="true"`                 | "Full name *"                                            |
| Optional words | "(optional)" in regular weight `text-subtle`, after the label              | "Note for the practice (optional)"                       |
| Help           | 13/18 `text-subtle`, 6px under the control                                 | "Tunisian number: the 8 digits, without the +216 prefix" |
| Error          | 13/18 semibold `error`, alert icon 16px, `role="alert"`; replaces the help | "Enter a valid email address"                            |
| Count          | Right of the help line, tabular figures, `dn-field__meta`                  | "38 / 500 characters"                                    |

Fields in a column (`dn-fields`) are 24px apart.

## Content

- Labels are nouns, sentence case, no colon: "Birth date", "Email address", "Procedure name".
- Say what is expected in help, not what the label already says: "Enter the patient's complete legal name".
- Errors say how to fix it: "Enter a valid email address", "Choose at least one status". Do not blame the user.
- Mark required fields with the star, or optional ones with "(optional)", whichever is the minority in the form. Never both on one field.

## Accessibility

- Use `<label for>` with the control's `id`. For a custom control (multi-select) label it with `aria-labelledby`.
- Link help and error with `aria-describedby` on the control. The error has `role="alert"` so it is read when it appears. Add `aria-invalid="true"` to the control and `aria-required="true"` where the star shows.
- The star is decoration; the control's `aria-required` carries the meaning.
- Help and error text hold 4.5:1 on the surface in both themes.

## Classes

| Class                               | Purpose                                         |
| ----------------------------------- | ----------------------------------------------- |
| `dn-field`                          | Column: label, control, help, error (gap 6)     |
| `dn-fields`                         | Column of fields (gap 24)                       |
| `dn-field__label`                   | The label                                       |
| `dn-field__required`                | The red star                                    |
| `dn-field__optional`                | The "(optional)" words                          |
| `dn-field__help`                    | Help text                                       |
| `dn-field__error`                   | Error line with icon (put `role="alert"` on it) |
| `dn-field__meta`, `dn-field__count` | Help left, count right                          |

## Tokens

`text`, `text-subtle`, `error`, `space-4`, `space-6`, `space-16`, `space-24`, `icon-sm`, `weight-semibold`, `weight-regular`.
