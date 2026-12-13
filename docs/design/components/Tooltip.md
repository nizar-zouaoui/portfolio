# Tooltip

A tooltip is a small dark bubble that names an icon-only control when the pointer rests on it or it has keyboard focus.

## When to use

- Name icon-only controls: "Archive", "Collapse the menu", and the collapsed sidebar items ("Calendar").
- Do not put anything the user must read or click in it, and do not use it for errors or help text (use field help or a Notice).

## Variants

Placement, 8px from the trigger, centred: `dn-tooltip--top`, `--bottom`, `--right`, `--left`. There is no arrow.

## States

Hidden by default. Shown on `:hover` and `:focus-within` of `dn-tooltip-anchor`, or statically with `is-open`.

## Content

- One to three words, sentence case, no full stop, the same word as the control's `aria-label`.

## Accessibility

- The bubble has `role="tooltip"` and an id; the trigger points to it with `aria-describedby`. The trigger keeps its own `aria-label`, so the name does not depend on the bubble.
- It shows on keyboard focus too, and has `pointer-events: none` so it never blocks the page.

## Classes

| Class                                              | Purpose                                                     |
| -------------------------------------------------- | ----------------------------------------------------------- |
| `dn-tooltip-anchor`                                | Wrapper of the trigger and its bubble (positioning context) |
| `dn-tooltip`                                       | The bubble                                                  |
| `dn-tooltip--top`, `--bottom`, `--right`, `--left` | Placement                                                   |
| `is-open`                                          | Show it statically                                          |

## Tokens

`inverse`, `on-inverse`, `shadow-2`, `radius-8`, `space-6`, `space-8`, `space-10`, `weight-semibold`, `font-sans`.
