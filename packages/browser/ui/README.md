# @nizar-repo/ui

## Title & Description

The Dentini design system's shared React components (the `dn-` markup of `docs/design/previews`), its stylesheet (`src/styles`), the icon set and the theme provider/hook.

## Capabilities & Exports

- The entry point is `index.tsx`: `APP_NAME` / `APP_DESCRIPTION` (from `src/brand.ts`), every component (`Button`, `Input`, `RadioGroup`, `ControlledDataTable`, `NavBar`, `DashboardShell` and the rest), `Icon`, `DarkModeProvider`, `useDarkMode`, the status words and the `IBasicForm` type.
- The stylesheet is imported by path: `@nizar-repo/ui/src/styles/index.css` (see `docs/design/stylesheet.md`, section 13).

## Tech Stack

- React + TypeScript
- Peer dependencies, provided by the consuming app: `react` ^19, `react-hook-form` ^7 and `@tanstack/react-query` ^5 (used by `UncontrolledDataTable`). The same exact versions are dev dependencies here for type-checking; pnpm links one copy per version, so the apps get a single React.
- Tailwind CSS token consumption

## Internal Dependencies

- `@nizar-repo/eslint-config` -> [../../configs/eslint-config/README.md](../../configs/eslint-config/README.md)
- `@nizar-repo/typescript-config` -> [../../configs/typescript-config/README.md](../../configs/typescript-config/README.md)

## Documentation Links

- Browser packages index: [../README.md](../README.md)
- Consuming apps/packages: [../../../apps/client/README.md](../../../apps/client/README.md), [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md), [../Authenticator/README.md](../Authenticator/README.md), [../Toast/README.md](../Toast/README.md)
- Shared design token package: [../../configs/config/README.md](../../configs/config/README.md)

## Environment Variables

No direct runtime environment variables are referenced in package source.

## Available Scripts

| Script      | Command        | What it does                                 |
| ----------- | -------------- | -------------------------------------------- |
| `lint`      | `eslint .`     | lints with `@nizar-repo/eslint-config/react` |
| `typecheck` | `tsc --noEmit` | type-checks the package                      |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Internal workspace package consumed as TypeScript source; the Next app (`apps/client`) transpiles it through `transpilePackages`.
