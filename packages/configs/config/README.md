# @nizar-repo/tailwindcss-config

## Title & Description

Shared Tailwind CSS 4 theme, base styles and `unified-*` component classes for the clinic frontends. This package is the single source of truth for styling; the apps only import it.

## Capabilities & Exports

- `tailwind/styles/globals.css`: the whole Tailwind setup, written CSS-first (there is no `tailwind.config.js`):
  - `@import "tailwindcss" source(none)` and `@source` entries for the shared browser packages (`packages/browser/ui`, `Toast`, `Authenticator`), so classes used there are generated in every app;
  - `@custom-variant dark (&:is(.dark *))`: dark mode is driven by a `dark` class on `<html>`, as before;
  - `@theme inline` / `@theme`: the colour scales (`primary`, `secondary`, `error`, `warning`, `success`, `info`, `gray`) read the `--tw-color-*` channel variables defined in `:root`, plus `dark`, the `font-primary` family and a few v3 defaults kept on purpose (see below);
  - base styles (typography, scrollbars, the Inter `@font-face`);
  - the `unified-*` classes (`unified-card`, `unified-button-primary`, `unified-input`, `unified-navbar`, `unified-form-container`, …).
- `tailwind/fonts/`: bundled Inter font.

## Using it in an app

Each app has a small entry stylesheet that imports this file and registers the app's own sources:

```css
/* apps/dashboard/src/index.css */
@import "@nizar-repo/tailwindcss-config/tailwind/styles/globals.css";

@source "./**/*.{js,jsx,ts,tsx}";
```

- `apps/client` (Next.js) runs Tailwind through `@tailwindcss/postcss` (`postcss.config.mjs`) and imports `src/app/globals.css`.
- `apps/dashboard` (Vite) runs Tailwind through `@tailwindcss/vite` (`vite.config.ts`) and imports `src/index.css`.

No `autoprefixer`, `postcss-import` or Tailwind plugin is needed: Tailwind 4 handles imports and vendor prefixes, and container queries are built in.

## Tailwind 3 compatibility kept on purpose

The apps were designed on Tailwind 3. `globals.css` keeps its rendering where v4 changed a default; each block has a comment. In short:

- v3 palette values for the default colours the apps use (`neutral`, `slate`, `zinc`, `blue`, `white`, `black`, `gray-950`), v3's sans font stack and absolute font-size line heights;
- v3 Preflight details: `gray-200` default border colour, `gray-400` placeholders, pointer cursor on buttons, browser-default radius and background on form controls and date inputs, ring default 3px blue-500/50;
- `hover:` applies on touch devices too;
- `space-x-*` / `space-y-*` keep v3's selector for the values in use (`@source not inline(...)` stops v4 generating its own). Add a value to both lists before using a new one;
- the `unified-*` and other custom classes are plain CSS in the native `utilities` layer, after Tailwind's utilities, as in v3.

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

No scripts are defined in this package `package.json` (it contains only CSS and a font, so there is nothing to lint or type-check).

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Consumed by the frontend apps through their entry stylesheets (see above).
