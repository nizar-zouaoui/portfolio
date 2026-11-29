# @nizar-repo/custom-router

## Title & Description

Express router wrapper that wraps route handlers in async-safe try/catch handling, plus shared error helpers for the clinic APIs.

## Capabilities & Exports

- `CustomRouter({ onServerError? })()`: an Express router whose get/put/post/patch/delete wrap every middleware, so anything a handler throws is answered as JSON with its status.
- `errorHandler({ onServerError? })` and `notFoundHandler`: register both after the routers so errors passed to `next` (`protectRoute` 401/403, body parser 400 for malformed JSON, 413) and unknown routes (404) are JSON too.
- Every error body is `{ message, timestamp, fields? }`. 4xx keep their message (paths and secrets are scrubbed by `sanitizeErrorMessage`); 500 answers `Internal Server Error` and reports the error to `onServerError`; a deliberate 502/503/504 keeps its message. A Mongoose `ValidationError` that slipped past the validators is a 422, a `CastError` a 400.
- `validateRequest`: ends a chain of express-validator checks with a 422 whose `fields` name each failing field; a submitted `password` value is never echoed.
- `errors.ts`: `handleDuplicateFieldsError` maps a MongoDB duplicate key error (code 11000) to a 400 naming the duplicated fields (bulk writes get a generic message); `getDuplicateFieldsError` and `duplicateField` build the same shape.
- `pick(source, keys)`: copies only the allowed keys, used by every create and update so a body cannot write fields its route does not allow.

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
