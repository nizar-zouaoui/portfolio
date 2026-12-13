# TagInput

A tag input lets the user type words and add them as tags, with a row of suggestion pills to add in one press.

## When to use

- For a list of short free-form values with common answers: Specialities and Languages on the public profile.
- For picking from a fixed list use MultiSelect; for one value use Select.

## Parts

| Part        | Look                                                                                                                                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Box         | At least 44px, grows with its tags; 10px radius, edge `border-control`, padding 7 8                                                                                                                                            |
| Tag         | 28px pill, `primary-soft` ground, `primary-text` 14px semibold, with a remove button (22px, x icon)                                                                                                                            |
| Entry       | The input inside the same box, placeholder "Type and press Enter"                                                                                                                                                              |
| Suggestions | "Suggestions" in `text-subtle`, then dashed 32px pills with a plus: General dentistry, Orthodontics, Implants, Endodontics, Periodontics, Paediatric dentistry, Oral surgery, Cosmetic dentistry. An added tag leaves the list |

## States

Default, hover (darker edge), focus (teal edge and halo, `is-focus` on the root), invalid (`aria-invalid="true"` on the entry, red edge and halo, message under it), disabled (grey box, tags and suggestions inert).

## Content

- Enter or a comma adds the typed word; Backspace in an empty entry removes the last tag.
- Label it as the field: "Specialities", "Languages". Help for Languages: "The languages you speak with patients."
- Error: "Add at least one speciality".

## Accessibility

- A real `<input>` with `<label for>` in a Field; tags are plain text followed by a `<button type="button" aria-label="Remove Orthodontics">`.
- Suggestions are buttons in a `role="group" aria-label="Suggestions"`; announce additions and removals in a polite live region in the app.
- Focus draws on the box for the entry and the normal focus ring on the remove and suggestion buttons.

## Classes

| Class                                                                                   | Purpose                                                |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `dn-taginput`                                                                           | Root: box and suggestions (put the state classes here) |
| `dn-taginput__box`                                                                      | The bordered box                                       |
| `dn-taginput__tag`, `dn-taginput__remove`                                               | A tag and its remove button                            |
| `dn-taginput__control`                                                                  | The text entry                                         |
| `dn-taginput__suggestions`, `dn-taginput__suggestions-label`, `dn-taginput__suggestion` | The suggestions row                                    |
| `is-hover`, `is-focus`, `is-invalid`, `is-disabled`                                     | Static states                                          |

Tap areas are 44px: an invisible `::after` extends the 22px remove button and the 32px suggestion pills; in a phone form (FormLayout under 480px) the box is 48px and its typing field 44px.

## Tokens

`surface`, `surface-muted`, `border`, `border-control`, `border-control-hover`, `primary`, `primary-soft`, `primary-soft-strong`, `primary-text`, `danger`, `error-soft`, `fill-disabled`, `outline-pressed`, `text`, `text-muted`, `text-subtle`, `text-disabled`, `control-sm`, `radius-10`, `radius-full`, `space-2`, `space-4`, `space-8`, `icon-xs`, `icon-sm`, `line`, `halo-width`, `font-sans`.
