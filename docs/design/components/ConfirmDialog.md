# ConfirmDialog

A short question asked before an action that changes something, with a clear way out and a button named after the deed.

## When to use

- Before archiving, deleting, cancelling, suspending, unlinking, and before approving or linking: "Archive this patient?", "Cancel this appointment?", "Suspend this practice?", "Approve this application?".
- Not for choosing from several options or for entering data (Dialog), and not for harmless actions that can be undone at once (use a Toast with Restore).

## Variants

| Variant     | Class                                | Meaning                                                                           |
| ----------- | ------------------------------------ | --------------------------------------------------------------------------------- |
| Neutral     | `dn-confirm`                         | Teal tint disc, primary action. Focus starts on the action.                       |
| Destructive | `dn-confirm dn-confirm--destructive` | Red tint disc, destructive (red) action. Focus starts on Cancel, the safe answer. |

Both sit in the small panel: `dn-dialog dn-dialog--sm dn-confirm` (448px).

## Anatomy

A 44px round tone disc with a 22px icon, the title (20/28 bold, centred on the disc), the message (15/24 `--text-muted`, 12px below), and the footer of Dialog: the safe button then the action.

## States

The action can be loading (Button `is-loading`, `aria-busy="true"`, "Archiving...", "Cancelling..."). The focus ring is the shared one; draw it with `is-focus` on the button where focus starts.

## Content

- Title is the question with a question mark, naming the thing: "Archive this patient?", "Delete this appointment?", "Remove this closed period?", "Unlink the online account?".
- The message says what happens and what stays. "Archive this patient?" reads: "Leila Trabelsi leaves the patient list. Her medical history and appointments are kept. You can restore them later under "Show archived"." (The first sentence is written by Direction A.) "Suspend this practice?" uses the product's message: Suspend practice "Cabinet Dentaire Mejri"?
- The action repeats the deed: Archive, Delete, Remove, Approve, Link, Unlink, Suspend, "Cancel appointment", "Remove connection".
- The safe button is "Cancel", or when "Cancel" would be confusing, a label that says what it keeps: "Keep it" beside "Cancel appointment".
- Disc icons: archive for Archive, calendar for appointments, alert for Suspend, check-circle for Approve.

## Accessibility

- `role="alertdialog"`, `aria-modal="true"`, `aria-labelledby` the title and `aria-describedby` the message; the title is an `h2`.
- Destructive: focus starts on the safe button; neutral: on the action. Tab stays inside, Escape answers "no", focus returns to the trigger.
- The disc is decorative (`aria-hidden="true"`). On phones the footer stacks, main action on top, 48px full-width buttons (from Dialog).

## Classes

| Class                                      | Purpose                                        |
| ------------------------------------------ | ---------------------------------------------- |
| `dn-confirm` (+ `--destructive`)           | Tone of the disc, put on the `dn-dialog` panel |
| `dn-confirm__head`                         | Disc and title row                             |
| `dn-confirm__disc`                         | The round tone disc                            |
| `dn-confirm__title`, `dn-confirm__message` | Question and message                           |
| `dn-dialog__footer`                        | Actions (from Dialog)                          |

## Tokens

`primary-soft`, `primary-text`, `error-soft`, `error`, `text`, `text-muted`, `target-min`, `icon-xl`, `radius-full`, `space-8`, `space-12`, `space-16`, `weight-bold`, plus those of Dialog.
