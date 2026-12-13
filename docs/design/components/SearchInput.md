# SearchInput

A search input is a single box with a magnifier on the left for filtering a list or table by typing.

## When to use

- Above a table or list: "Search patients", "Search the patients". Not for forms that collect data (use Input) and not for finding a place in the product (that is navigation).
- It has no visible label; the placeholder repeats the accessible name.

## Variants

| Variant | Class                          | Use                                                                        |
| ------- | ------------------------------ | -------------------------------------------------------------------------- |
| Fluid   | `dn-search`                    | Inside a card or dialog                                                    |
| Toolbar | `dn-search dn-search--toolbar` | Table toolbar: 320px wide (`search-width`), never wider than its container |
| Phone   | `dn-search dn-search--lg`      | Full width and 48px high on a phone                                        |

## States

Default, hover, focus (teal edge, halo, and the magnifier turns teal), filled (with the clear button), disabled (`disabled`, `is-disabled`). The clear button `dn-search__clear` appears only while the box holds text, so it is simply not rendered when empty.

## Content

- Placeholder: "Search patients" (the thing searched, in plural). The accessible name is the same.
- Clear button: `aria-label="Clear search"`.

## Accessibility

- Put `role="search"` on the `dn-search` box, `type="search"` and an `aria-label` on the input (there is no `<label>`).
- Clear is a real `<button type="button">`, 32px square (44px in the 48px box: `dn-search--lg`, or inside a phone form) with `title`; after it is pressed return focus to the input.
- The browser's own cross is hidden so there is only one.
- Placeholder contrast 5.8:1 light, 6.4:1 dark.

## Classes

| Class                                 | Purpose                            |
| ------------------------------------- | ---------------------------------- |
| `dn-search`                           | The box                            |
| `dn-search--toolbar`, `dn-search--lg` | Width and size                     |
| `dn-search__icon`                     | The magnifier (`search` icon)      |
| `dn-search__control`                  | The native `<input type="search">` |
| `dn-search__clear`                    | The clear button                   |
| `is-hover`, `is-focus`, `is-disabled` | Static states                      |

## Tokens

`surface`, `surface-muted`, `border`, `border-control`, `border-control-hover`, `primary`, `primary-soft-strong`, `primary-text`, `fill-disabled`, `text`, `text-muted`, `text-subtle`, `text-disabled`, `outline-pressed`, `search-width`, `control-md`, `control-sm`, `control-lg`, `radius-8`, `radius-10`, `space-6`, `space-8`, `space-12`, `icon-md`, `line`, `halo-width`, `font-sans`.
