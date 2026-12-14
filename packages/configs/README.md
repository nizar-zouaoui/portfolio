# packages/configs

## Description

Shared tooling/configuration packages used across monorepo workspaces:

- `config`: the shared Tailwind CSS 4 setup (CSS-first): the theme bound to the design tokens and the one breakpoint
- `eslint-config`: ESLint 10 flat-config presets (`base`, `node`, `react`, `vite`, `next`)
- `typescript-config`: reusable tsconfig presets
- `vitest-config`: Vitest 5 presets (`node`, `browser`) for every workspace's tests

## Capabilities & Exports

- Styling: one shared Tailwind CSS 4 stylesheet that both apps import.
- Code-quality standardization exports: ESLint flat configs for Node packages, React packages, the Vite app and the Next.js app.
- Type-system standardization exports: shared TypeScript presets for server, React library, and Next.js build contexts.

## Documentation Links

- Packages index: [../README.md](../README.md)
- Tailwind config: [config/README.md](config/README.md)
- ESLint config: [eslint-config/README.md](eslint-config/README.md)
- TypeScript config: [typescript-config/README.md](typescript-config/README.md)
- Consuming app examples: [../../apps/client/README.md](../../apps/client/README.md), [../../apps/dashboard/README.md](../../apps/dashboard/README.md)

## Usage

Referenced as internal workspace dev dependencies by apps and packages.
