# EmptyState

An empty state says, in one sentence, that there is nothing to show, with at most one action to change that.

## When to use

- A page or list with no records yet ("You have no appointments yet."), a table with no rows ("No patients yet."), a search without results.
- Do not use it for a failed load (use a Notice with "Try again") or while loading (use the Loader).

## Variants

| Form             | Class               | Where                                                                                                                           |
| ---------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Page             | `dn-empty`          | A page or card by itself: 64px icon disc, 17px sentence                                                                         |
| Compact          | `dn-empty--compact` | Inside a card or under a table header: 48px disc, 15px sentence                                                                 |
| No search result | compact             | "Nothing matches "Hamza"." with the search icon; optional action "Clear the search" (added by this system, board 03 draws none) |

## Content

- One sentence, a full stop at the end, in the product's words: "You have no appointments yet.", "No patients yet.", "Nothing matches "Hamza"."
- The action is a Button (primary; sm in the compact form) that starts the first step: "Find a dentist", "Add patient". Leave it out when the user cannot fix it.

## Accessibility

- The icon is decorative (`aria-hidden="true"`). Put the sentence in a `<p>`. When search results empty out while the user types, announce the sentence with `role="status"` on its container.

## Classes

| Class               | Purpose                    |
| ------------------- | -------------------------- |
| `dn-empty`          | Centred column             |
| `dn-empty--compact` | Smaller form               |
| `dn-empty__icon`    | Soft disc holding the icon |
| `dn-empty__text`    | The sentence               |

## Tokens

`primary-soft`, `primary-text`, `text`, `radius-full`, `icon-2xl`, `icon-xl`, `space-12`, `space-16`, `space-24`, `space-48`, `space-64`, `weight-semibold`, `font-sans`.
