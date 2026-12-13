# PatientCard

The phone form of a patients row: one card per patient with the contact lines, the birth date and the three actions along its foot, under a bar with "Show archived" and the sort button.

## When to use

- Use it for the patients list on a phone, where the DataTable would scroll sideways. Other lists on a phone can follow the same pattern.
- Not for the desktop list (DataTable) and not for the patient's own page.

## Parts

| Class                                  | Purpose                                                                                |
| -------------------------------------- | -------------------------------------------------------------------------------------- |
| `dn-patient-list`                      | The `<ul aria-label="Patients">`, cards 12px apart                                     |
| `dn-patient-list__bar`                 | Row above the list, 44px high: Switch "Show archived" left, sort button right          |
| `dn-patient-sort`                      | The sort button "Name, A to Z" with a chevron; teal, bold, 44px target                 |
| `dn-patient-card`                      | The card (`<li>`): radius 16, shadow 1                                                 |
| `dn-patient-card__body`, `__text`      | Avatar (`dn-avatar--md`, 40px) and the text column                                     |
| `dn-patient-card__name`                | Bold 16px link; its tap area is 44px high without moving the layout                    |
| `dn-patient-card__line`, `__line--sub` | Phone (14px) and email or "No email" (13px, breaks anywhere), 15px icons               |
| `dn-patient-card__born`                | "Born 9 Jan 1991 · Age: 35 years"                                                      |
| `dn-patient-card__actions` (`--two`)   | Grid of three buttons (1.4 : 1 : 1), or two for an archived card                       |
| `dn-patient-card__action`              | Added to a quiet or destructive quiet `dn-button--lg`: squared, 48px, divided by lines |
| `dn-patient-card--archived`            | Muted avatar; add the Archived badge under the name                                    |

## States

- Default, archived. The actions use the Button states (hover tint, pressed, focus ring); the sort button has `is-hover`, `is-pressed`.
- The long-name case grows the card: name and email wrap.
- Loading and empty states are the DataTable's skeleton and EmptyState, placed where the list would be.

## Content

Actions: "Appointments", "Edit", "Archive"; archived: "Appointments", "Restore". Sort button: "Name, A to Z" (and "Name, Z to A"). Switch: "Show archived". Missing email: "No email". The pager "Showing 8 of 11 patients" and "Page 1 of 2" follows the list.

## Accessibility

- A `<ul>` of `<li>` cards. The name is a link to the patient; the actions are `<button>`s with words.
- Every target is at least 44px: the actions are 48px high, the name link and the sort button 44px, the switch row 44px.
- The sort button needs a menu or a toggle of its own in the product; here it is drawn closed.

## Tokens

`surface`, `border`, `text`, `text-muted`, `text-subtle`, `primary-text`, `primary-soft`, `primary-soft-strong`, `shadow-1`, `radius-16`, `radius-10`, `target-min`, `control-lg`, `line`, `icon-sm`, `icon-lg`, `space-2`, `space-4`, `space-6`, `space-8`, `space-10`, `space-12`, `space-16`, `weight-bold`, `font-sans`.
