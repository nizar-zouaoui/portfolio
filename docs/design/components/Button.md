# Button

A button runs one action on the page; the same classes on an `<a href>` make a link that looks like a button.

## When to use

- Use a button for an action that happens here: save, confirm, archive, cancel. Use the link form (`<a class="dn-button ...">`) when the action opens another page: "Find a dentist", "Choose another time", "Add patient" in a page header.
- Use a plain text link inside sentences. Use the icon-only button (its own component) when there is no room for a word.
- One primary button per view or per card. Everything else is secondary or quiet.

## Variants

| Variant             | Class                            | Meaning                                                               | Example                                                  |
| ------------------- | -------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------- |
| Primary             | `dn-button--primary`             | The main action of the view                                           | Save patient, Confirm booking, Continue to book, Sign in |
| Secondary (outline) | `dn-button--secondary`           | A second action beside the primary, or the safe way out               | Cancel, Keep it, Choose another time, I am a dentist     |
| Quiet               | `dn-button--quiet`               | Light actions repeated many times: table row actions, card actions    | Appointments, Edit, Open, Restore                        |
| Destructive         | `dn-button--destructive`         | Confirms something that cannot be taken back, inside a confirm dialog | Archive, Delete, Cancel appointment (in the dialog)      |
| Destructive outline | `dn-button--destructive-outline` | A single destructive action that starts a confirmation                | Cancel appointment, Suspend, Remove connection           |
| Destructive quiet   | `dn-button--destructive-quiet`   | The destructive action among quiet row actions                        | Archive, Unlink, Reject                                  |

Sizes: `dn-button--sm` (32px: row actions, pagers, small card actions), md (40px, default: forms, page headers), `dn-button--lg` (48px: landing calls to action, every full-width phone button). `dn-button--full` stretches the button to its container (phone forms, the booking card).

## States

| State    | Live                                                        | Static class                      | Look                                                                                                                                                                                                                 |
| -------- | ----------------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hover    | `:hover`                                                    | `is-hover`                        | Fill darkens (primary, destructive) or a tint appears (secondary `surface-muted` with a darker edge, quiet `primary-soft`, destructive outline and quiet `error-soft`)                                               |
| Focus    | `:focus-visible`                                            | `is-focus`                        | 2px `focus` ring, 2px gap, from the shared focus rule in the stylesheet's base file (`00-base.css`)                                                                                                                  |
| Pressed  | `:active`                                                   | `is-pressed`                      | Sinks 1px, loses its shadow, deeper fill (`primary-pressed`, `outline-pressed`, `primary-soft-strong`, `error-border`)                                                                                               |
| Loading  |                                                             | `is-loading` + `aria-busy="true"` | Keeps its colours; the spinner icon (with `dn-icon--spin`) takes the left icon's place; the label stays or becomes its "...ing" form (Saving..., Archiving..., Suspending..., Booking..., Cancelling..., Sending...) |
| Disabled | `disabled` (on `<a>`: `aria-disabled="true"` and no `href`) | `is-disabled`                     | Flat `fill-disabled` with `text-disabled`, no shadow; quiet kinds stay transparent                                                                                                                                   |

## Content

- Start with a verb and name the thing: "Save patient", "Add act", "Send application", "Cancel appointment", "Sign out everywhere". Sentence case, no full stop, no "Click here".
- Keep the product's words: Archive (patients, acts), Delete (appointments), Suspend / Reactivate (practices), Approve / Reject (applications).
- The safe answer in a confirm dialog says what it keeps: "Keep it", not "No".
- A left icon is optional and repeats the meaning of the word (plus for Add, calendar for Appointments, edit for Edit, search for Find a dentist, archive for Archive). No right icons except the chevron of a menu trigger.

## Accessibility

- Use `<button type="button">` (or `type="submit"` in a form) for actions and `<a href>` for navigation; never a `div`.
- The icon inside is decorative (`aria-hidden="true"`); the word is the name. A loading button keeps its name and gets `aria-busy="true"`; keep it focusable.
- A disabled `<button>` uses `disabled`; prefer to keep a submit enabled and explain the error next to the field instead.
- Labels hold 4.5:1 on their fills in both themes (on-primary on primary 6.0:1 light, 8.0:1 dark; danger on surface 6.1:1 light, 6.2:1 dark). Phone buttons are lg (48px) so the target is never under 44px; sm buttons are only for pointer-heavy dashboard tables.

## Classes

| Class                                                                                                           | Purpose                                                        |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `dn-button`                                                                                                     | Base: md size, layout, type                                    |
| `dn-button--primary`, `--secondary`, `--quiet`, `--destructive`, `--destructive-outline`, `--destructive-quiet` | Variant (one is required)                                      |
| `dn-button--sm`, `dn-button--lg`                                                                                | Size (md has no modifier)                                      |
| `dn-button--full`                                                                                               | Full width                                                     |
| `dn-button__label`                                                                                              | The words, when an icon sits beside them                       |
| `dn-icon` (+ `dn-icon--spin` on the spinner)                                                                    | Left icon; sized by the button (16px in sm, 18px in md and lg) |
| `is-hover`, `is-focus`, `is-pressed`, `is-loading`, `is-disabled`                                               | Static states for previews, tests and designs                  |

## Tokens

`primary`, `primary-hover`, `primary-pressed`, `on-primary`, `primary-text`, `primary-soft`, `primary-soft-strong`, `surface`, `surface-muted`, `outline-pressed`, `border-control`, `border-control-hover`, `text`, `danger`, `danger-hover`, `on-danger`, `error`, `error-soft`, `error-border`, `fill-disabled`, `text-disabled`, `focus`, `shadow-1`, `control-sm`, `control-md`, `control-lg`, `radius-8`, `radius-10`, `radius-12`, `space-6`, `space-8`, `space-12`, `space-16`, `space-20`, `icon-sm`, `icon-md`, `line`, `focus-width`, `focus-offset`, `weight-semibold`, `font-sans`.
