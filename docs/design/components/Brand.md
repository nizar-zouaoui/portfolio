# Brand

The Brand is Dentini's mark and the word "Dentini" set together as one link to the home page.

## When to use

- Use it at the left of the patient navbar and in the footer (default size), in the sidebar header with the "Dashboard" tag, and in the phone bars (small size). The large form is for sheets and the cover.
- Do not use the word without the mark, do not redraw the mark, and do not add a tooth. There is no separate logotype.
- For pictures with fixed colours (emails, the cover) use the brand mark picture files `dentini-mark.svg` for light grounds and `dentini-mark-dark.svg` for dark grounds (kept with the designs, outside the repo; the email layout uses no picture at all, see `../pages.md`). In the interface use this component: its "d" is inline SVG drawn from tokens, so it follows the theme.

## Variants

| Variant  | Class                          | Mark / word                                    | Where                  |
| -------- | ------------------------------ | ---------------------------------------------- | ---------------------- |
| Default  | `dn-brand`                     | 32 tile, radius 10, 20px bold word, gap 10     | Patient navbar, footer |
| Small    | `dn-brand--sm`                 | 30 tile, radius 9, 19px word                   | Sidebar, phone bars    |
| Rail     | `dn-brand--rail`               | 34 tile, no word (omit `dn-brand__word`)       | Collapsed sidebar      |
| Large    | `dn-brand--lg`                 | 76 tile, radius 23, 60px word, gap 18          | Sheets, the cover      |
| With tag | `dn-brand__tag` after the word | "Dashboard", 12/16 semibold on `surface-muted` | Sidebar header         |

## States

A link, so it has `:hover` (no visual change), `:focus-visible` / `is-focus` (the 2px ring) and nothing else. It is never current or disabled.

## Content

- The word is always "Dentini". The only tag is "Dashboard", and only in the dashboard sidebar.
- The glyph is a lower-case "d": a circle (`cx 10.5 cy 14 r 5`) and a stem (`M15.5 4.5V19`) on a 24 grid, stroke 2.4, round caps, 62% of the tile. Reuse the Brand component's markup; never redraw the glyph.

## Accessibility

- The link is `<a href>` with `aria-label="Dentini, home"` and is at least 44px high (`min-height: var(--target-min)`; the rail and large forms drop it because they sit inside a larger target or are not links).
- The tile is decorative (`aria-hidden="true"`); the label names the link.
- Smallest mark: 20px. Do not set the word in another font or recolour the tile.

## Classes

| Class                            | Purpose                                            |
| -------------------------------- | -------------------------------------------------- |
| `dn-brand`                       | The link: layout, gap, 44px height                 |
| `dn-brand__mark`                 | The tile in `primary` with the `on-primary` letter |
| `dn-brand__glyph`                | The inline SVG "d"                                 |
| `dn-brand__word`                 | The word "Dentini"                                 |
| `dn-brand__tag`                  | The "Dashboard" tag                                |
| `dn-brand--sm`, `--rail`, `--lg` | Sizes                                              |
| `is-focus`                       | Static focus                                       |

## Tokens

`primary`, `on-primary`, `text`, `text-subtle`, `surface-muted`, `focus`, `target-min`, `radius-10`, `radius-full`, `space-8`, `space-10`, `weight-bold`, `weight-semibold`, `font-sans`. Off-scale pixel values from the logos README: tile 30/34/76, radius 9 and 23, tag padding 3px.
