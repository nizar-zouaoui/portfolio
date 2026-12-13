# Dialog

The one modal: a panel over a dimmed page that holds a short task (a form or a read-only record) and stops the page behind it until it is closed.

## When to use

- Use it for a short task that must finish before the user goes back to the page: "New appointment", "Appointment", "Link Nadia Ferchichi to a patient".
- For a question before an action ("Archive this patient?") use ConfirmDialog, which builds on this frame.
- Do not use it for long forms (give them a page, see FormLayout), for passing news (Toast, Notice) or for menus.
- Never open a dialog from a dialog, except a ConfirmDialog.

## Variants

| Variant           | Class                                  | Meaning                                                                      |
| ----------------- | -------------------------------------- | ---------------------------------------------------------------------------- |
| Medium (default)  | `dn-dialog` / `dn-dialog--md`          | 480px (`--dialog-md`): form and details dialogs                              |
| Small             | `dn-dialog--sm`                        | 448px (`--dialog-sm`): questions (ConfirmDialog)                             |
| Drawn in the page | `dn-dialog-scrim--inline` on the scrim | For documentation and mock-ups: the scrim is in the flow, rounded, not fixed |

Direction A draws only 448 and 480, and its "New appointment" (with the patient search) fits 480, so the wide 42rem form of today's product is not kept. Use a page for anything wider.

## Anatomy

Scrim (`--scrim`, fixed over the window, centres the panel) > panel (`--surface-raised`, 1px `--border`, radius 20, `--shadow-3`, padding 24) > header (title 20/28 bold, optional Close icon button) > body (starts 12px below, 15/24 `--text-muted`) > footer (24px below, buttons on the right, main action last).

- Body parts: `dn-dialog__meta` (a line with a small icon under the title, e.g. the date and time), fields from Field and `dn-fields`, `dn-form__row` for two fields side by side, `dn-dialog__terms` for read-only terms over values.
- Footer: `dn-dialog__aside` pushes one action to the left edge ("Delete").

## States

- Open is the only state; show it as a drawn state with `dn-dialog-scrim--inline`.
- Close icon button: the IconButton states (hover, focus, pressed).
- A busy main action is a Button `is-loading` with its "...ing" label ("Saving...").

## Phone

The scrim is a size container. Under 600px of width: padding 20, the Close button 44px, `dn-dialog__terms` one column, `dn-form__row` one column, inputs and selects 48px, and the footer is stacked and full width with the main action on top, every button 48px. A panel drawn in a narrow box shows the same.

## Content

- Title: the task in the product's words: "New appointment", "Appointment", "Edit appointment". Sentence case, no full stop.
- Buttons: "Cancel" (secondary) then the verb and noun of the task ("Save appointment"). Close is an icon button with `aria-label="Close"` and `title="Close"`; a details dialog may also end with a "Close" button.

## Accessibility

- The panel is `role="dialog"` with `aria-modal="true"` and `aria-labelledby` pointing at the title (an `h2`). A question uses `role="alertdialog"` (ConfirmDialog).
- Focus moves into the panel on open (first field, or the Close button of a details dialog), is trapped inside, and returns to the control that opened it on close. Escape closes it (except while a save is running).
- The page behind is inert. Scroll: the scrim scrolls when the panel is taller than the window; the panel itself never goes wider than the window.
- Close has a visible 36px target on desktop and 44px on phones.

## Classes

| Class                                                             | Purpose                                                    |
| ----------------------------------------------------------------- | ---------------------------------------------------------- |
| `dn-dialog-scrim` (+ `--inline`)                                  | The backdrop and size container                            |
| `dn-dialog` (+ `--md`, `--sm`)                                    | The panel                                                  |
| `dn-dialog__header`, `__title`                                    | Title row                                                  |
| `dn-dialog__close`                                                | Added to a quiet IconButton: 36px, icon 20px, at the right |
| `dn-dialog__body`, `__meta`                                       | Body and its context line                                  |
| `dn-dialog__terms`, `__item`, `__item--wide`, `__term`, `__value` | Read-only details                                          |
| `dn-dialog__footer`, `__aside`                                    | Actions row                                                |

## Tokens

`scrim`, `surface-raised`, `border`, `text`, `text-muted`, `text-subtle`, `shadow-3`, `radius-20`, `dialog-sm`, `dialog-md`, `space-4`, `space-8`, `space-12`, `space-16`, `space-20`, `space-24`, `space-32`, `control-lg`, `target-min`, `icon-lg`, `line`, `weight-bold`, `weight-semibold`, `font-sans`.
