# Loader

The loader tells the user that content is on its way: an inline spinner, a full-page loader that stays inside the shell, and skeleton blocks for tables and lists.

## When to use

- Inline line (`dn-loader-inline`): where one piece of content will appear: "Loading your appointments...", "Loading the free times...".
- Full-page loader (`dn-loader`): while a whole page or route loads. It fills only the content area; the navbar or the sidebar and top bar stay in place, so nothing jumps.
- Skeleton rows (`dn-skeleton-row`): while a table loads, under the header row, with a "Loading data..." line above them.
- A button that waits uses the Button's own loading state, not a loader.

## Variants

| Form        | Look                                                                                                     |
| ----------- | -------------------------------------------------------------------------------------------------------- |
| Spinner     | The `spinner` icon with `dn-icon--spin` and `dn-spinner` (teal), 16 to 24px                              |
| Inline line | 20px spinner, 10px gap, 14px words in `text-muted`                                                       |
| Full page   | 56px ring (soft teal with a turning teal arc) around the 30px brand mark, the word "Loading" below       |
| Skeleton    | Placeholders on `surface-muted`: text line, avatar disc, table row of avatar, two cells and a short cell |

## States

Spinner and ring turn; skeletons pulse gently. With reduced motion the spinner slows, the skeleton stands still.

## Content

- The full-page word is only "Loading". Inline words say what loads and end with "...": "Loading data...".

## Accessibility

- Put `role="status"` on the inline line and on the full-page loader (the word "Loading" is its text). It is not a heading: the page's h1 appears when the content does.
- Mark a loading container `aria-busy="true"`. Skeleton blocks and the spinner icon are decorative.

## Classes

| Class                                                     | Purpose                                                   |
| --------------------------------------------------------- | --------------------------------------------------------- |
| `dn-spinner`                                              | Teal colour for the spinner icon                          |
| `dn-loader-inline`                                        | Spinner + words                                           |
| `dn-loader`, `dn-loader__ring`, `dn-loader__mark`         | Full-page loader in the content area                      |
| `dn-skeleton`, `dn-skeleton--text`, `dn-skeleton--avatar` | Placeholder blocks                                        |
| `dn-skeleton-row`                                         | Table row of placeholders (avatar, two cells, short cell) |

## Tokens

`primary`, `primary-soft`, `on-primary`, `surface-muted`, `border`, `text-muted`, `line`, `radius-full`, `icon-lg`, `space-10`, `space-14`, `space-16`, `space-24`, `weight-semibold`, `font-sans`.
