# IconButton

An icon button is a square button with an icon and no visible word, for actions the icon makes obvious: close, remove, open the menu, collapse the sidebar.

## When to use

- Use it where space is tight and the icon is a known symbol: "Close" in a dialog, "Remove Orthodontics" on a tag, "Open the menu" in the phone bar, "Collapse the sidebar" in the dashboard top bar.
- Use a normal Button when the action is new to the user or has no clear icon: "Save patient", "Add patient".
- Never use it for the only way to do something important without a tooltip: every icon button has an `aria-label` and a `title` with the same words.

## Variants

| Variant           | Class                               | Meaning                                            | Example                             |
| ----------------- | ----------------------------------- | -------------------------------------------------- | ----------------------------------- |
| Quiet             | `dn-icon-button--quiet`             | Calm tool in a bar, dialog or tag (default choice) | Close, Remove, Collapse the sidebar |
| Outline           | `dn-icon-button--outline`           | A tool that must read as a button on its own       | Open the menu, Edit                 |
| Primary           | `dn-icon-button--primary`           | The single add action of a tight spot              | Add patient                         |
| Destructive quiet | `dn-icon-button--destructive-quiet` | A destructive row action                           | Archive                             |

Sizes: `dn-icon-button--sm` (32, icon 16: dialog close, tag remove), md (40, icon 18, default), `dn-icon-button--lg` (44, icon 20: every icon button on a phone, so the target is never under 44px).

## States

| State    | Live             | Static class  | Look                                                                                                                                  |
| -------- | ---------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Hover    | `:hover`         | `is-hover`    | Quiet: `surface-muted` fill. Outline: `surface-muted` fill and darker edge. Primary: `primary-hover`. Destructive quiet: `error-soft` |
| Focus    | `:focus-visible` | `is-focus`    | 2px `focus` ring, 2px gap (shared rule)                                                                                               |
| Pressed  | `:active`        | `is-pressed`  | Sinks 1px, loses its shadow, deeper fill                                                                                              |
| Disabled | `disabled`       | `is-disabled` | Flat `fill-disabled` with `text-disabled`; quiet kinds stay transparent                                                               |

## Content

- The label names the action and its object when there is more than one on screen: "Close", "Open the menu", "Collapse the sidebar", "Remove Orthodontics", "Archive".
- Use the icons of the set: `x`, `menu`, `sidebar`, `edit`, `plus`, `archive`. The icon is decorative (`aria-hidden="true"`).

## Accessibility

- A real `<button type="button">`. The name comes from `aria-label`; `title` shows the tooltip on hover.
- Keyboard: Tab to reach, Enter or Space to run. Focus ring is always visible.
- Icon colours hold 3:1 against their grounds in both themes (non-text contrast).

## Classes

| Class                                                                    | Purpose                                       |
| ------------------------------------------------------------------------ | --------------------------------------------- |
| `dn-icon-button`                                                         | Base: md square, centred icon                 |
| `dn-icon-button--quiet`, `--outline`, `--primary`, `--destructive-quiet` | Variant                                       |
| `dn-icon-button--sm`, `dn-icon-button--lg`                               | Size                                          |
| `is-hover`, `is-focus`, `is-pressed`, `is-disabled`                      | Static states for previews, tests and designs |

## Tokens

`text-muted`, `text`, `surface`, `surface-muted`, `outline-pressed`, `border-control`, `border-control-hover`, `primary`, `primary-hover`, `primary-pressed`, `on-primary`, `danger`, `error`, `error-soft`, `error-border`, `fill-disabled`, `text-disabled`, `shadow-1`, `control-sm`, `control-md`, `target-min`, `radius-8`, `radius-10`, `icon-sm`, `icon-md`, `icon-lg`, `line`.
