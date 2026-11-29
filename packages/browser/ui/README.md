# @nizar-repo/ui

## Title & Description

Shared React UI library for the clinic frontends: form controls, data tables, button/loader, icons and a dark-mode provider/hook.

## Capabilities & Exports

- The entry point is `index.tsx`: `APP_NAME` / `APP_DESCRIPTION` (from `src/brand.ts`), `Button`, `ControlledDataTable`, `UncontrolledDataTable`, `Input`, `MultiSelect`, `RadioInput`, `Select`, `Loader`, `DarkModeProvider`, `DarkMode`, `useDarkMode` and the `IBasicForm` type.
- Some modules are imported by deep path instead, for example `@nizar-repo/ui/src/components/Icons`.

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
