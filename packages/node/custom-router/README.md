# @nizar-repo/custom-router

## Title & Description

Express router wrapper that wraps route handlers in async-safe try/catch handling, plus shared error helpers for the clinic APIs.

## Capabilities & Exports

- Exports `CustomRouter()` factory wrappers that automatically apply async-safe middleware around route handlers.
- Exports standardized error helpers/middleware patterns to reduce duplicated exception handling logic in API services.
- Enforces a consistent controller execution model across the auth, patients and medical-histories APIs.

## Tech Stack

- TypeScript
- Express Router
- CJS + ESM + declaration builds via TypeScript project configs

## Internal Dependencies

No internal monorepo package dependencies.

## Documentation Links

- Node packages index: [../README.md](../README.md)
- API consumers: [../../../apps/APIs/auth/README.md](../../../apps/APIs/auth/README.md), [../../../apps/APIs/patients/README.md](../../../apps/APIs/patients/README.md), [../../../apps/APIs/medical-histories/README.md](../../../apps/APIs/medical-histories/README.md)

## Environment Variables

| Variable   | Required | Purpose                                                     | Format / Example             |
| ---------- | -------- | ----------------------------------------------------------- | ---------------------------- |
| `NODE_ENV` | optional | used by secure error handling helpers for dev/prod behavior | `development` / `production` |

## Available Scripts

| Script        | Command                                                                              | What it does              |
| ------------- | ------------------------------------------------------------------------------------ | ------------------------- |
| `clean`       | `node -e "fs.rmSync('build', …)"`                                                                       | clears build artifacts    |
| `build`       | `pnpm run clean && pnpm run build:esm && pnpm run build:cjs && pnpm run build:types` | full multi-format build   |
| `build:esm`   | `tsc -p tsconfig.esm.json`                                                           | emits ESM bundle          |
| `build:cjs`   | `tsc -p tsconfig.cjs.json`                                                           | emits CommonJS bundle     |
| `build:types` | `tsc --p tsconfig.types.prod.json`                                                   | emits type declarations   |
| `ci`          | `pnpm run typecheck && pnpm run lint && pnpm run build`                                                    | CI-ready validate + build |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Consumed by API services to create wrapped routers (`CustomRouter()()`).
