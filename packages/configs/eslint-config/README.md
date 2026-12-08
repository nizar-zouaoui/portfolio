# @nizar-repo/eslint-config

## Title & Description

Shared ESLint 10 flat-config presets for every workspace in the monorepo (ES modules).

## Presets

| Import                            | For                                                         | Contents                                                                                                                                                     |
| --------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@nizar-repo/eslint-config/base`  | any TypeScript package                                      | `@eslint/js` recommended, `typescript-eslint` recommended (not type-aware), import sorting, unused-import removal, Turbo env check, `eslint-config-prettier` |
| `@nizar-repo/eslint-config/node`  | the APIs, `packages/node/*`, `packages/SDK/*`, this package | `base` plus Node globals                                                                                                                                     |
| `@nizar-repo/eslint-config/react` | `packages/browser/*`                                        | `base` plus `eslint-plugin-react-hooks` recommended (including its React Compiler rules), `eslint-plugin-jsx-a11y` recommended and browser globals           |
| `@nizar-repo/eslint-config/vite`  | `apps/dashboard`                                            | `react` plus `eslint-plugin-react-refresh` (Vite)                                                                                                            |
| `@nizar-repo/eslint-config/next`  | `apps/client`                                               | `eslint-config-next` (`core-web-vitals` and `typescript`) plus the shared import, unused-import and Turbo rules                                              |

A workspace uses a preset from its own `eslint.config.mjs`:

```js
import config from "@nizar-repo/eslint-config/node";

export default config;
```

and declares `eslint` and `@nizar-repo/eslint-config` as dev dependencies. The plugins are dependencies of this package, so consumers do not declare them.

## Rule choices

- Import order (`simple-import-sort`) and unused imports/variables (`unused-imports`, `_`-prefixed names allowed) are errors; `eslint --fix` resolves them.
- Errors, each with a comment in `shared.js`: `@typescript-eslint/no-explicit-any` (no explicit `any` anywhere, no disable comment for it), `no-restricted-syntax` for the forced casts `as never` and `as unknown as T` (production and tests), and `@typescript-eslint/ban-ts-comment` (no `@ts-ignore`, `@ts-expect-error` or `@ts-nocheck`).
- Kept visible as warnings, each with a comment in `shared.js`: `turbo/no-undeclared-env-vars`, the React Compiler rules `react-hooks/set-state-in-effect`, `refs` and `static-components`, and the JSX a11y rules whose fix is a markup change (`label-has-associated-control`, `click-events-have-key-events`, `no-static-element-interactions`, `no-noninteractive-element-interactions`, `role-has-required-aria-props`).
- `@typescript-eslint/no-empty-object-type` allows an empty interface that extends one type (the model packages' `IXDocument` pattern).
- Build output, caches and `next-env.d.ts` are ignored.

`eslint-plugin-jsx-a11y`, `eslint-plugin-react` and `eslint-plugin-import` (the last two through `eslint-config-next`) do not list ESLint 10 in their peer ranges yet; pnpm reports this as a peer warning. Next.js documents `eslint-config-next` 16.4+ as compatible with ESLint 10.

## Tech Stack

- ESLint 10 (flat config only), `@eslint/js`, `typescript-eslint`
- `eslint-config-next`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `eslint-plugin-jsx-a11y`
- `eslint-plugin-simple-import-sort`, `eslint-plugin-unused-imports`, `eslint-plugin-turbo`, `eslint-config-prettier`, `globals`

## Internal Dependencies

No internal runtime dependencies.

## Documentation Links

- Config packages index: [../README.md](../README.md)
- TypeScript config companion: [../typescript-config/README.md](../typescript-config/README.md)
- Common consumers: [../../browser/ui/README.md](../../browser/ui/README.md), [../../browser/Toast/README.md](../../browser/Toast/README.md), [../../browser/Authenticator/README.md](../../browser/Authenticator/README.md)

## Environment Variables

No environment variables are required.

## Available Scripts

| Script | Command    | What it does                             |
| ------ | ---------- | ---------------------------------------- |
| `lint` | `eslint .` | lints the presets with the `node` preset |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Consumed by workspace packages/apps through the dev dependency `@nizar-repo/eslint-config`.
