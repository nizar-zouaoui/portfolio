# Toast

A toast is a short message that appears at the bottom right after an action and goes away by itself.

## When to use

- Confirm a quick action ("Appointment cancelled", "Application sent") or report an error from the server ("The free times could not be loaded.").
- Do not use it for anything the user must keep reading or act on: use a Notice. Keep errors that need a fix next to their field.

## Variants

Success, info, warning, error: `dn-toast--success`, `--info`, `--warning`, `--error`. The tone shows in the icon (inside a soft disc) and the timer line; the card itself is the raised surface, with no coloured side stripe. Width 380px; on a phone full width with 16px side margins.

## States

- The timer line along the bottom (`dn-toast__timer` with `dn-toast__bar`) is the time left: set its width from the timer, or add `dn-toast__bar--run` to shrink it over `--dn-toast-time`.
- The close button has hover (`is-hover`) and pressed states.
- A stack (`dn-toast-stack`) puts the newest at the bottom with 12px between. `dn-toast-stack--fixed` pins it bottom right, 32px from the edges.

## Content

- A title of a few words: "Appointment cancelled", "Application sent". Add one line of help only when there is a next step: "Too many requests." + "Wait a moment and try again."; "The free times could not be loaded." + "Try again later or call the practice."

## Accessibility

- `role="alert"` for error and warning, `role="status"` for success and info. The close button is a `<button>` with `aria-label="Close"`. Do not remove a toast faster than it can be read; give errors more time.

## Classes

| Class                                                      | Purpose                                              |
| ---------------------------------------------------------- | ---------------------------------------------------- |
| `dn-toast`                                                 | The card                                             |
| `dn-toast--success`, `--info`, `--warning`, `--error`      | Tone                                                 |
| `dn-toast__icon`, `__body`, `__title`, `__text`, `__close` | Parts; the close button is 32px, and 44px on a phone |
| `dn-toast__timer`, `dn-toast__bar`, `dn-toast__bar--run`   | Timer line                                           |
| `dn-toast-stack`, `dn-toast-stack--fixed`                  | Stack, and its pinned form                           |

## Tokens

`surface-raised`, `surface-muted`, `outline-pressed`, `border`, `shadow-3`, `radius-14`, `radius-8`, `radius-full`, `toast-width`, `control-sm`, `text`, `text-muted`, `success`, `success-soft`, `info`, `info-soft`, `warning`, `warning-soft`, `error`, `error-soft`, `space-12`, `space-14`, `space-16`, `space-32`, `weight-semibold`, `font-sans`.
