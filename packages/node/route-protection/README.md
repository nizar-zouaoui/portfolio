# @nizar-repo/route-protection

## Title & Description

JWT authentication and role-based access control middleware for the clinic APIs.

## Capabilities & Exports

- `index.ts` exports:
  - `protectRoute(accessPrivilege, resource)`: requires a valid bearer token (401 otherwise) whose role grants exactly that privilege on that resource (403 otherwise); puts the payload on `res.locals.token`.
  - `authenticate()`: requires a valid bearer token and nothing else; for self-service routes (my profile, refresh my token).
  - `hasAccess(role, { accessPrivilege, resource })`: the rule both use. Privileges are literal (`READ_ALL` does not imply `READ`); the role named `GOD` has everything; wildcard (`*`) entries are honoured only for `GOD`.
  - `createServiceToken(serviceName, accessResources)`: a token for one API calling another, valid 60 seconds, subject `service:<name>`, role `SERVICE` with only the given grants. Mint it per call. Same shared-secret trust model as user tokens; works in production. (It replaces `createFakeToken`, which minted a 24-hour GOD token once at import and threw when `NODE_ENV` was `production`.)
- `tokenPayloadType.ts`: `TokenPayloadType` is `{ userId, email, role: { name, accessResources[] }, practiceId? }`. `practiceId` is the account's practice when the token was issued (set by the auth API on login, sign-up and refresh when the account has one); an API that scopes data to a practice takes it from here, never from the request. Service tokens carry none.
- `secureJWT.ts` provides `createSecureToken(payload, { expiresIn? })`, `validateTokenSecure(header)` (401 for a missing or malformed header, a bad signature, another issuer or audience, an expired token, or a payload without `userId`, `email` and `role { name, accessResources[] }`, or with a `practiceId` that is not a non-empty string) and `validateJWTConfig` (500 when `JWT_SECRET_KEY` is missing or shorter than 32 characters); APIs import it by deep path (`@nizar-repo/route-protection/secureJWT`).
- `testing.ts` (tests only): `useTestJwtSecret()`, `tokenForRole(role, overrides?)` (for example `{ practiceId }`), `expiredToken`, `tokenWithWrongSignature`, `invalidAuthorizationHeaders` and `fakeObjectId`, all signing through the real `createSecureToken`.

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
| `test` | `vitest run` | unit tests (no database) |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Integrated by API route modules through `protectRoute(accessPrivilege, resource)`.
