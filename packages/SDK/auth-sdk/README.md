# @nizar-repo/auth-sdk

## Title & Description

Typed SDK wrapper around auth API endpoints. Provides login, sign-up, session renewal (`refresh` with a refresh token), `logout` and `logoutAll` plus role/user endpoints on top of the shared `ApiSDK` transport. `refresh` and `logout` take a refresh token and are for server code only (the Next client's session routes): no browser code holds a refresh token. `refreshAccessToken` (renewal from an access token alone) is gone with its route.

## Capabilities & Exports

- Exports typed methods for login, sign-up, refresh, logout and logout-all, and for email confirmation: `confirmEmail` (server code only; the gateway closes that route), `resendEmailLink` and `cancelPendingEmail`.
- Exports typed user and role client operations that align with auth service RBAC workflows.
- Wraps auth endpoints behind a stable client API to simplify frontend integration and reduce transport duplication.

## Tech Stack

- TypeScript
- Axios transport via `@nizar-repo/server-sdk`
- Auth route types from `@nizar-repo/auth-types`

## Internal Dependencies

- `@nizar-repo/auth-types` -> [../../node/api-types/auth-types/README.md](../../node/api-types/auth-types/README.md)
- `@nizar-repo/server-sdk` -> [../server-sdk/README.md](../server-sdk/README.md)

## Documentation Links

- SDK packages index: [../README.md](../README.md)
- API provider: [../../../apps/APIs/auth/README.md](../../../apps/APIs/auth/README.md)
- App consumers: [../../../apps/client/README.md](../../../apps/client/README.md), [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md)

## Environment Variables

| Variable   | Required | Purpose                                                 | Format / Example             |
| ---------- | -------- | ------------------------------------------------------- | ---------------------------- |
| `NODE_ENV` | optional | indirectly affects base URL force behavior via `ApiSDK` | `development` / `production` |

## Available Scripts

| Script        | Command                                | What it does              |
| ------------- | -------------------------------------- | ------------------------- |
| `clean`       | `node -e "fs.rmSync('dist', …)"`                          | clears build output       |
| `build`       | `pnpm run clean && pnpm run build:cjs` | builds package (CJS path) |
| `build:esm`   | `tsc -p tsconfig.esm.json`             | emits ESM output          |
| `build:cjs`   | `tsc -p tsconfig.cjs.json`             | emits CJS output          |
| `build:types` | `tsc --p tsconfig.types.prod.json`     | emits declarations        |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Endpoint base suffix: `/v1/auth`; server-side default target `http://auth:3000/api/v1/auth` unless overridden by `ApiSDK.baseURL.force`.
