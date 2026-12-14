# @nizar-repo/tailwindcss-config

## Title & Description

The shared Tailwind CSS 4 setup of both clinic frontends: Tailwind's theme bound to the design tokens and the system's one breakpoint. The look itself (fonts, tokens, type classes, the `dn-` component classes) is the design system's stylesheet in `@nizar-repo/ui` (`packages/browser/ui/src/styles`, see `docs/design/stylesheet.md`, section 13).

## Capabilities & Exports

- `tailwind/styles/globals.css`: the whole Tailwind setup, written CSS-first (there is no `tailwind.config.js`):
  - `@import "tailwindcss" source(none)` and `@source` entries for the shared browser packages (`packages/browser/ui`, `Toast`, `Authenticator`), so classes used there are generated in every app;
  - the theme: `packages/browser/ui/src/styles/tailwind-theme.css`, generated from `docs/design/tokens.json`, so utilities read the tokens (`bg-surface`, `text-text-muted`, `rounded-14`, `shadow-1`, `h-control-md`); Tailwind's default colours, sizes and fonts are cleared;
  - one breakpoint: `desktop:` from 600px, `max-desktop:` below it (the phone layout). The old `lg:` (1024px) is kept for one page only, the dashboard's appointment form (its guidelines sit beside the form from 1024px); never use it elsewhere;
  - `hover:` applies on every device, as the system's own `:hover` rules do.
- Themes switch with `data-theme="light"` or `"dark"` on `<html>` (set by each app's theme script); there is no `dark:` variant.
- The font is Nunito Sans, from the files in `packages/browser/ui/src/fonts/`, declared by the design system's stylesheet.

## Using it in an app

Each app has a small entry stylesheet that imports this file, then the design system's stylesheet, and registers the app's own sources:

```css
/* apps/dashboard/src/index.css */
@import "@nizar-repo/tailwindcss-config/tailwind/styles/globals.css";
@import "@nizar-repo/ui/src/styles/index.css";

@source "./**/*.{js,jsx,ts,tsx}";
```

- `apps/client` (Next.js) runs Tailwind through `@tailwindcss/postcss` (`postcss.config.mjs`) and imports `src/app/globals.css`.
- `apps/dashboard` (Vite) runs Tailwind through `@tailwindcss/vite` (`vite.config.ts`) and imports `src/index.css`.

No `autoprefixer`, `postcss-import` or Tailwind plugin is needed: Tailwind 4 handles imports and vendor prefixes, and container queries are built in.

Pages use Tailwind for layout only, with the token utilities. Spacing keeps Tailwind's numbering (one step is 4px: `p-4` is `--space-16`).

## Tech Stack

- Tailwind CSS 4 (CSS-first configuration)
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

No scripts are defined in this package `package.json` (it contains only CSS, so there is nothing to lint or type-check).

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Consumed by the frontend apps through their entry stylesheets (see above).
