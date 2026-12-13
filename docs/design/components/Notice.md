# Notice

A notice is a message that sits in the page: a tinted box for something about the content next to it, or a full-width bar under the navbar for something about the account.

## When to use

- Box: explain a state of a record or a page ("Archived patient", "Linked to an online account"), report a result that stays visible ("Your appointment is booked"), or a failed load with a retry.
- Bar: the email-not-confirmed message, in both apps.
- A short confirmation that fades by itself is a Toast. A field's own error stays under the field.

## Variants

| Tone    | Class                | Meaning                         |
| ------- | -------------------- | ------------------------------- |
| Info    | `dn-notice--info`    | Neutral fact                    |
| Success | `dn-notice--success` | It worked                       |
| Warning | `dn-notice--warning` | Something to know before acting |
| Error   | `dn-notice--error`   | It failed                       |

Forms: box (default) with a title, without a title, with an actions row, without an icon (leave out `dn-notice__icon`); and the bar (`dn-notice--bar` with `dn-notice__inner`), where the title and the text share one line and the action sits at the right.

## States

No interactive states. The actions inside are Buttons (sm, secondary).

## Content

- Title in a few words, bold: "Archived patient", "Your appointment is booked", "The online bookings could not be loaded."
- Body one or two sentences: "Archived patients keep their medical history, appointments and online account link."
- The bar: "Please confirm your email address." then the explanation, and the action "Send the link again".
- Name the way out: "Try again", "Restore", "My appointments", "Unlink".

## Accessibility

- `role="alert"` for error and warning, `role="status"` for info and success. Do not add either to a notice that is on the page from the start and not announced.
- The tone icon is decorative; the title says it. Tone words and icons hold 4.5:1 on their tints in both themes.

## Classes

| Class                                                         | Purpose                                                                    |
| ------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `dn-notice`                                                   | Base box (radius 12, padding 14 16)                                        |
| `dn-notice--info`, `--success`, `--warning`, `--error`        | Tone                                                                       |
| `dn-notice--bar`, `dn-notice__inner`                          | Full-width bar and its centred content; on a phone its button is 44px tall |
| `dn-notice__icon`, `__body`, `__title`, `__text`, `__actions` | Parts                                                                      |

## Tokens

`info`, `info-soft`, `info-border`, `success`, `success-soft`, `success-border`, `warning`, `warning-soft`, `warning-border`, `error`, `error-soft`, `error-border`, `text`, `text-muted`, `radius-12`, `icon-lg`, `content-max`, `line`, `space-8`, `space-12`, `space-14`, `space-16`, `space-32`, `weight-bold`, `font-sans`.
