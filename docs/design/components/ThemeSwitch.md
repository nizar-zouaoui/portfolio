# ThemeSwitch

The theme switch is the visible three-way control for light, dark and system colours, shown in the patient bar, the dashboard top bar and the user menus.

## When to use

- Show it where the person can always reach it: the navigation bars and the account menu. It sets the theme directly (no hidden cycling button).
- Use the labelled row form inside a menu or the phone menu, where the word "Theme" explains the control.
- Use a SegmentedControl for ordinary modes with words.

## Forms

| Form         | Markup                                                                     | Where                                                                        |
| ------------ | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Bare control | `div.dn-segmented.dn-theme-switch`                                         | Patient bar (md, 32 in 40), dashboard top bar (`dn-segmented--sm`, 28 in 36) |
| Labelled row | `div.dn-theme-row` with `span.dn-theme-row__label` "Theme" and the control | Dashboard user menu, phone menu (`dn-segmented--lg`, 44 in 52)               |

The control is built on SegmentedControl: it needs the `dn-segmented`, `dn-segmented__option` classes and adds `dn-theme-switch`, which makes the options square (icon only).

## States

Same as SegmentedControl: selected (`aria-pressed="true"` / `is-selected`: raised segment), hover (`is-hover`), focus (`is-focus`, 2px ring), pressed (`is-pressed`), disabled.

## Content

- Three options in a fixed order: Light (sun), Dark (moon), System (monitor). The row label is "Theme".
- Each button has `aria-label` and `title` with the same word: "Light", "Dark", "System".

## Accessibility

- The group is `role="group"` with `aria-label="Colour theme"`, or `aria-labelledby` pointing to the "Theme" label in the row form.
- Buttons use `aria-pressed`; exactly one is pressed. Screen readers get the words, not the icons.
- On phones use `dn-segmented--lg` so each target is 44px.

## Classes

| Class                                                              | Purpose                                      |
| ------------------------------------------------------------------ | -------------------------------------------- |
| `dn-theme-switch`                                                  | Added to `dn-segmented`: square icon options |
| `dn-segmented`, `dn-segmented__option`, `dn-segmented--sm`, `--lg` | From SegmentedControl                        |
| `dn-theme-row`, `dn-theme-row__label`                              | The "Theme" row in a menu                    |

## Tokens

Those of SegmentedControl, plus `text-muted`, `space-4`, `space-12`, `space-14`, `weight-semibold`.
