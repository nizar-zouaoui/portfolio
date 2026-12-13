# PickList

A short list of rows to pick one from: the patients found by a search in a dialog, the possible matches for an online booking, or the two kinds of account at sign-up.

## When to use

- Calendar, dialog "New appointment": the patients found by "Search the practice's patients by name"; each row is a button "Choose {name}" that opens the appointment form.
- Online bookings, dialog "Link {name} to a patient": "Possible matches" and the search results, each with "Link to this patient".
- Sign-up, "Who are you?": "I am a patient" / "Create your account." and "I am a dentist" / "Create your account and apply for your practice; an administrator approves it." (roomy rows with an icon tile).
- Not for a list of records to manage (DataTable, PatientCard) or for a choice inside a form that is submitted later (RadioGroup).

## Variants

| Variant            | Markup                                                                              | Use                                                             |
| ------------------ | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Whole-row button   | `button.dn-picklist__row.dn-picklist__row--button` with `dn-picklist__go` (chevron) | One press picks and moves on                                    |
| Row with an action | `div.dn-picklist__row` with a Button `dn-picklist__action` (primary sm)             | The row shows details and its own verb ("Link to this patient") |
| Roomy              | `dn-picklist--roomy` + `dn-picklist__tile` (44px icon tile)                         | Two or three big choices of a kind                              |

Row content: Avatar (36) or tile, `dn-picklist__name` ("Nadia Ferchichi"), `dn-picklist__meta` ("Born 17 Apr 1990 · +216 52 123 456"), optional `dn-picklist__match` (check icon, "Matches: Name, Birth date, Phone"), optional `dn-picklist__note` (why a row cannot be picked).

## States

| State              | Live                  | Static class                              | Look                                                                                                   |
| ------------------ | --------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Hover (row button) | `:hover`              | `is-hover`                                | `surface-muted`, chevron turns `primary-text`                                                          |
| Focus              | `:focus-visible`      | `is-focus`                                | Ring drawn inside the row                                                                              |
| Pressed            | `:active`             | `is-pressed`                              | `outline-pressed`                                                                                      |
| Selected           | `aria-pressed="true"` | `is-selected`                             | `primary-soft`                                                                                         |
| Disabled           | `disabled`            | `is-disabled`                             | Name and chevron `text-disabled`                                                                       |
| Row action busy    |                       | Button `is-loading`                       | "Linking..."                                                                                           |
| Cannot be linked   |                       | Button `disabled` + `dn-picklist__note`   | "This patient record has no appointments file to link to."                                             |
| Loading            |                       | `dn-picklist__state` with the Loader line | "Looking for possible matches...", "Searching..."                                                      |
| Nothing found      |                       | `dn-picklist__state` (`role="status"`)    | "No patient found.", "No patient of the practice has the same birth date and name, or the same phone." |

A failure is an error Notice above the list ("The possible matches could not be loaded.", "The patients could not be searched."), not a state of it.

## Phone

The list is a size container. Under 400px of width a row with its own action puts the Button under the words, full width and 44px high; whole-row buttons are at least 64px high.

## Content

- Name as the record has it; meta "Born {birth date} · {phone}" and the email when it helps tell two records apart.
- "Matches: ..." lists what equals the booking, in the product's order: Name, Birth date, Phone, Email.

## Accessibility

- A `<ul>` with an `aria-label` ("Patients found", "Possible matches", "Who are you?"); each `<li>` holds one row.
- A whole-row button gets `aria-label="Choose {name}"` when the product names it so; the avatar, tile and chevron are decorative.
- A row with its own action is not itself focusable; only its Button is.

## Classes

`dn-picklist`, `dn-picklist--roomy`, `dn-picklist__item`, `dn-picklist__row`, `dn-picklist__row--button`, `dn-picklist__tile`, `dn-picklist__text`, `dn-picklist__name`, `dn-picklist__meta`, `dn-picklist__match`, `dn-picklist__note`, `dn-picklist__action`, `dn-picklist__go`, `dn-picklist__state`.

## Tokens

`surface`, `surface-muted`, `outline-pressed`, `primary-soft`, `primary-text`, `border`, `text`, `text-muted`, `text-subtle`, `text-disabled`, `focus-width`, `target-min`, `control-md`, `radius-12`, `icon-sm`, `icon-lg`, `line`, `space-2`, `space-6`, `space-12`, `space-14`, `space-16`, `space-20`, `weight-semibold`, `weight-bold`, `font-sans`. It builds on Avatar, Button and Loader.
