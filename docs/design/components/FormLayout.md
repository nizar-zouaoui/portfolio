# FormLayout

How a form is laid out: one card, stacked fields with the system's gap, optional two-column rows and sections, and an actions row under a line.

## When to use

- For every form with more than one field: "Add patient", "Edit patient", "Booking settings", the sign-in forms (AuthForm).
- Keep a form to one column; use a two-column row only for short related fields (birth date and phone number, booking horizon and minimum notice).
- A form longer than about eight fields gets sections with headings. A form with a lot of fields or steps gets its own page, not a dialog.

## Parts

| Part      | Class                                         | Look                                                                                          |
| --------- | --------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Card      | `dn-form`                                     | At most 576px (`--content-form`), padding 24, radius 14, `--shadow-1`, `--surface`            |
| No card   | `dn-form dn-form--plain`                      | Inside a dialog or a page that supplies its own frame                                         |
| Header    | `dn-form__header`, `__title`, `__description` | Title 24/32 bold, one sub-line 15/22 `--text-muted`                                           |
| Icon tile | `dn-form__icon`, header `--center`            | 48px `--primary-soft` tile with a 24px icon (sign-in)                                         |
| Sections  | `dn-form__body` > `dn-form__section`          | 32px apart; heading `dn-form__section-title` 18/26 semibold, optional `__section-description` |
| Fields    | `dn-fields` (Field)                           | 24px apart                                                                                    |
| Row       | `dn-form__row`                                | Two equal columns, 16px between; one column on phones                                         |
| Inline    | `dn-form__inline`                             | A control with its button beside it (patient search and "Search")                             |
| Tip box   | `dn-form__tip`, `__tip-title`, `__tip-list`   | Muted ground, 1px edge, radius 12; a short title and a list                                   |
| Actions   | `dn-form__actions`                            | A 1px line above, buttons on the right, main action last                                      |

## The phone form

The card is a size container. Under 480px of card width (every phone): rows become one column, inputs and selects are 48px, and the actions stack full width with the main action on top, buttons 48px.

## Content

- Real wording: title "Add patient" / "Edit patient"; labels "Full name", "Birth date", "Phone number", "Email address"; help "Enter the patient's complete legal name", "Optional: used for appointment notifications"; actions "Cancel" and "Save patient" (also "Save settings", "Save act", "Save appointment").
- Mark required fields with the star, or optional fields with "(optional)", never both in one form. Keep the main action's label specific; never "Submit".

## Accessibility

- A real `<form>` named by its title (`aria-labelledby`). Every control has a visible `<label>`; sections are `<section aria-labelledby>` or a `<fieldset>` with a legend for a group of choices.
- Tab order follows the visual order; the main action is last in the DOM, so it is last on desktop and first visually on phones only because of the reversed column, not a changed order.
- The tip box is `role="note"`. Errors follow Field (`role="alert"`); put focus on the first invalid field after a failed submit.

## Classes

`dn-form`, `dn-form--plain`, `dn-form__header`, `dn-form__header--center`, `dn-form__icon`, `dn-form__title`, `dn-form__description`, `dn-form__body`, `dn-form__section`, `dn-form__section-title`, `dn-form__section-description`, `dn-form__row`, `dn-form__inline`, `dn-form__tip`, `dn-form__tip-title`, `dn-form__tip-list`, `dn-form__actions`.

## Tokens

`surface`, `surface-muted`, `border`, `shadow-1`, `radius-12`, `radius-14`, `content-form`, `primary-soft`, `primary-text`, `text`, `text-muted`, `control-lg`, `icon-2xl`, `space-2`, `space-4`, `space-6`, `space-8`, `space-12`, `space-14`, `space-16`, `space-20`, `space-24`, `space-32`, `space-48`, `line`, `weight-bold`, `weight-semibold`, `font-sans`.
