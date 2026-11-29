# @nizar-repo/tailwindcss-config

## Title & Description

Shared Tailwind CSS preset and global stylesheet for the clinic frontends.

## Capabilities & Exports

- `tailwind/tailwind.config.js`: Tailwind preset extended by the app-level configs.
- `tailwind/styles/globals.css`: global styles and CSS variables.
- `tailwind/fonts/`: bundled Inter font.

## Tech Stack

- Tailwind CSS configuration
- CSS variable-driven theming

## Internal Dependencies

No internal monorepo dependencies.

## Documentation Links

- Config packages index: [../README.md](../README.md)
- UI package consumer: [../../browser/ui/README.md](../../browser/ui/README.md)
- App consumers: [../../../apps/client/README.md](../../../apps/client/README.md), [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md)

## Environment Variables

No runtime environment variables are required by this package.

## Available Scripts

No scripts are defined in this package `package.json`.

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Consumed by frontend apps (`@nizar-repo/tailwindcss-config/tailwind/styles/globals.css`) and extended in app-level Tailwind configs.
