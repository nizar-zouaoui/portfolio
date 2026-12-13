# Avatar

An avatar is a round disc with a person's initials, used beside names in tables, lists and menus.

## When to use

- Use it next to a patient's or account holder's name: table rows, phone cards, the user button, the account menu header, a doctor result.
- Do not use it as a button on its own. In the user button it is part of the button.

## Variants

One tint (`primary-soft` with `primary-text` initials) for everyone; the initials carry the identity, not a colour.

| Size | Class            | Used for                              |
| ---- | ---------------- | ------------------------------------- |
| 34   | `dn-avatar--sm`  | User button in the navbar and top bar |
| 36   | `dn-avatar`      | Table rows, search results (default)  |
| 40   | `dn-avatar--md`  | Phone cards                           |
| 44   | `dn-avatar--lg`  | Account menu header                   |
| 48   | `dn-avatar--xl`  | Larger headers                        |
| 52   | `dn-avatar--2xl` | Doctor result card                    |

`dn-avatar-row` places an avatar beside a name (`__name`, bold 15px) and an optional second line (`__meta`, 13px).

## Content

- Initials are the first letter of the first name and of the last name: "Nadia Ferchichi" is NF, "Mohamed Amine Ben Abdelkader El Ouaer" is MA. They are set in capitals by the style.

## Accessibility

- Decorative: `aria-hidden="true"`; the name beside it is the label. If the avatar stands alone, give its container an `aria-label` with the name.

## Classes

| Class                                                                                | Purpose            |
| ------------------------------------------------------------------------------------ | ------------------ |
| `dn-avatar`                                                                          | The disc (36px)    |
| `dn-avatar--sm`, `--md`, `--lg`, `--xl`, `--2xl`                                     | Sizes              |
| `dn-avatar-row`, `dn-avatar-row__text`, `dn-avatar-row__name`, `dn-avatar-row__meta` | Avatar with a name |

## Tokens

`primary-soft`, `primary-text`, `text`, `text-muted`, `radius-full`, `space-12`, `weight-bold`, `font-sans`.
