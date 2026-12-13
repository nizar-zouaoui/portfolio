# Design reference

The approved design of Dentini, direction "Clinical calm". The designs (the design system and the page designs, drawn as flows) were made in a design tool outside this repository. This folder is the copy of record: where it and the code disagree, the code is changed to match it, unless the owner changes the design here first.

## What is here

| File                   | What it holds                                                                                                                                                                                                 | Use it when                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `brand.md`             | The brand book: voice and wording, colour, type, space, states, icons, the layout of the patient site and the dashboard, light and dark, accessibility                                                        | Always, before any UI work                                         |
| `tokens.json`          | Every design token (colours for light and dark, type, spacing, radius, shadow, sizes, line widths, weights), each with a note on where it is used. The source of the tokens                                   | You need a value: take its token, never the raw value              |
| `stylesheet.md`        | How the component stylesheet is written: which token for which surface, type classes, radius and shadow by surface, control heights, focus, state classes, icons, measured details                            | You change or add a rule in the stylesheet                         |
| `components/<Name>.md` | One guideline per component: when to use it, structure, variants, states, phone, content, accessibility, classes, tokens                                                                                      | You use, build or change a component                               |
| `previews/<Name>.html` | The approved markup of each component in every state, as drawn in the design: the exact elements, classes and attributes the shared component must render. Plain HTML that needs the stylesheet to look right | You build or change a component: its output must match this markup |
| `pages.md`             | The rules pages follow: coverage of both widths, the two shells, the states every page has, how a failure is shown, flows, booking, proposals, content, and the email layout                                  | You build or change a page or an email                             |
| `flows.md`             | Every flow (f00 to f15) and the emails: steps in order, branches, the other messages of the same screen, the proposals with what each needs in code                                                           | You work on any page: find every flow it is part of                |

Words used in the guidelines: "A" or "direction A" is the chosen direction, Clinical calm; "board" is one designed screen at one width (desktop 1440 or phone 390); "board 03" and similar numbers name the drawings of direction A that the system was measured from.

## Where the design lives in the code

- **Tokens**: `docs/design/tokens.json` is the source. The CSS variables (`var(--<name>)`, with the dark values under `[data-theme="dark"]`) are generated from it into the ui package's styles, under `packages/browser/ui/src/styles/`. Change a token in `tokens.json`, then regenerate; never edit the generated variables by hand.
- **Stylesheet**: the component stylesheet (the `dn-` classes, one file per component, as `stylesheet.md` describes) is under `packages/browser/ui/src/styles/`.
- **Components**: the shared React components that render that markup are in `packages/browser/ui` (and `packages/browser/Toast`, `packages/browser/Authenticator`), used by `apps/client` (the patient site) and `apps/dashboard`.
- **Page layout**: Tailwind, bound to the tokens (`packages/configs/config/tailwind`).
- **Font**: Nunito Sans, weights 400, 600 and 700, from the font files in `packages/browser/ui/src/fonts/`, served by the app itself.
- **Emails**: `apps/APIs/notifications/src/templates` (`layout.ts` holds the one layout; `pages.md` gives its rules).

## How to use it

1. Read `brand.md` once, and `pages.md` before any page work.
2. For a component, read its guideline in `components/`; use the shared component, never a local copy or restyle.
3. For a page, find its flows in `flows.md` and make every step, branch and message listed for it work.
4. If the design does not cover what you need, add it to the design first (here and in the stylesheet), then build it. See "Changing the design" in the root `AGENTS.md`.
