# @nizar-repo/route-protection

## Title & Description

JWT authentication and role-based access control middleware for the clinic APIs.

## Capabilities & Exports

- `index.ts` exports `protectRoute(accessPrivilege, resource)` (verifies the bearer token, then checks the role's access to the resource) and `createFakeToken()` (blocked when `NODE_ENV` is `production`).
- `secureJWT.ts` provides `createSecureToken` and `validateTokenSecure`; APIs import it by deep path (`@nizar-repo/route-protection/secureJWT`).

## Tech Stack

- TypeScript
- Express middleware
- `jsonwebtoken`
- `http-errors`

## Internal Dependencies

- `@nizar-repo/auth-types` -> [../api-types/auth-types/README.md](../api-types/auth-types/README.md)

## Documentation Links

- Node packages index: [../README.md](../README.md)
- API consumers: [../../../apps/APIs/auth/README.md](../../../apps/APIs/auth/README.md), [../../../apps/APIs/patients/README.md](../../../apps/APIs/patients/README.md), [../../../apps/APIs/medical-histories/README.md](../../../apps/APIs/medical-histories/README.md)

## Environment Variables

| Variable         | Required | Purpose                                    | Format / Example             |
| ---------------- | -------- | ------------------------------------------ | ---------------------------- |
| `JWT_SECRET_KEY` | yes      | JWT signing/verifying secret               | secure string >= 32 chars    |
| `JWT_EXPIRES_IN` | optional | token expiration override                  | `24h`                        |
| `JWT_ISSUER`     | optional | issuer claim constraint                    | `medical-app`                |
| `JWT_AUDIENCE`   | optional | audience claim constraint                  | `medical-app-users`          |
| `NODE_ENV`       | optional | blocks fake token generation in production | `development` / `production` |

## Available Scripts

| Script        | Command                                                                              | What it does            |
| ------------- | ------------------------------------------------------------------------------------ | ----------------------- |
| `clean`       | `node -e "fs.rmSync('build', …)"`                                                                       | clears build artifacts  |
| `build`       | `pnpm run clean && pnpm run build:esm && pnpm run build:cjs && pnpm run build:types` | full multi-format build |
| `build:esm`   | `tsc -p tsconfig.esm.json`                                                           | emits ESM bundle        |
| `build:cjs`   | `tsc -p tsconfig.cjs.json`                                                           | emits CommonJS bundle   |
| `build:types` | `tsc --p tsconfig.types.prod.json`                                                   | emits type declarations |
| `ci`          | `pnpm run typecheck && pnpm run lint && pnpm run build`                                                    | CI validate + build     |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Integrated by API route modules through `protectRoute(accessPrivilege, resource)`.
