# @nizar-repo/route-protection

## Title & Description

JWT authentication and role-based access control middleware for the clinic APIs.

## Capabilities & Exports

- `index.ts` exports:
  - `protectRoute(accessPrivilege, resource)`: requires a valid access token (401 otherwise) whose role grants exactly that privilege on that resource (403 otherwise); puts the payload on `res.locals.token`. A cookie-authenticated request that may change state must pass the CSRF check first (403, below).
  - `authenticate()`: requires a valid access token and nothing else (with the same CSRF check); for self-service routes (my profile, sign out everywhere).
  - **Where the token comes from** (`requestToken.ts`): an `Authorization` header decides when it is there at all (`Bearer <jwt>`, else 401, the cookie is not looked at): service tokens, the Next server's calls, tests and API clients. Without that header, the httpOnly `__Host-AUTH_SESSION` cookie (the unprefixed name of earlier versions is ignored), which browsers send to the APIs by themselves (pages and APIs share the gateway's origin); the `Cookie` header is parsed by `parseCookieHeader` (`@nizar-repo/auth-types/security/cookies`); the cookie sent twice (another path or domain set one too) is a 401 `Invalid session cookie`; none at all is the usual 401 `Authorization header is required`.
  - **CSRF check** (`checkCsrf`), only for a token from the cookie and a method other than GET, HEAD and OPTIONS: `Origin` must be one of the site's origins (`allowedOrigins` of `@nizar-repo/auth-types/security/origins`: `CORS_ORIGINS`, else the origin of `BASE_URL`, else `https://localhost:3000`; a missing `Origin` is refused); `Sec-Fetch-Site`, when sent, must be `same-origin`; the token must carry a session id (`sid`) and `X-CSRF-Token` must be that session's CSRF token (`@nizar-repo/auth-types/security/csrf`: `base64url(HMAC-SHA256(HMAC-SHA256(JWT secret, "dentini/csrf-token/v1"), "sid:" + sid))`, checked with Web Crypto's `verify`, a constant-time MAC check). Every failure is 403 `Request refused: cross-site request check failed` (`CSRF_REFUSED_MESSAGE`). GET routes must therefore never change state (each API has a test listing its audited GET routes).
  - `hasAccess(role, { accessPrivilege, resource })`: the rule both use. Privileges are literal (`READ_ALL` does not imply `READ`); the role named `GOD` has everything; wildcard (`*`) entries are honoured only for `GOD`.
  - `createServiceToken(serviceName, accessResources, { practiceId? })`: a token for one API calling another, valid 60 seconds, subject `service:<name>`, role `SERVICE` with only the given grants. Mint it per call. `practiceId` is the practice of the user the call is made for (taken from that user's verified token), so the called API scopes the call to it; without it the token carries no practice. Same shared-secret trust model as user tokens; works in production. (It replaces `createFakeToken`, which minted a 24-hour GOD token once at import and threw when `NODE_ENV` was `production`.)
  - `requirePractice()`: runs after `protectRoute` (or `authenticate`) and requires the verified token to carry a `practiceId`; puts it on `res.locals.practiceId`, or answers 403 `No practice` (`NO_PRACTICE_MESSAGE`), GOD included. Without a verified token before it, 401. The clinical APIs put it on every route, after `protectRoute`, so the order of answers is 401, 403 privilege, 403 No practice.
  - `requireService(serviceName, ...otherServiceNames)`: runs after `protectRoute` and requires the verified token to be the own token of that service (or of one of the others named), as `createServiceToken(serviceName, ...)` mints it (role `SERVICE`, subject `service:<serviceName>`); anything else, GOD included, gets 403 `Only a service may call this route` (`SERVICE_ONLY_MESSAGE`); without a verified token before it, 401. GOD's wildcard passes `protectRoute`, but no account's token has a `service:` subject, so a route behind both is for the services named only (the auth API's `POST /users/:id/practice-membership` and `GET /users/:id/contact`, one service each; the notifications API's `POST /emails`, three). `isServiceToken(token, serviceName)` is the check itself.
  - `requireConfirmedEmail()`: runs after `protectRoute` or `authenticate` and requires the verified token's `emailConfirmed` claim to be exactly `true`; anything else (false, absent, a service token) gets 403 with `EMAIL_NOT_CONFIRMED_MESSAGE` (`@nizar-repo/auth-types/security/emailConfirmation`, re-exported here), which the client recognises; without a verified token before it, 401. Used by online booking (medical-histories `POST /bookings`) and doctor applications (practices `POST /applications`).
  - `callerPracticeId(res)`: the caller's practice as `requirePractice` stored it; throws 403 `No practice` when it is missing, so a handler mounted without `requirePractice` can never run unscoped. The practice is only ever taken from the token, never from the path, the query or the body.
- `tokenPayloadType.ts`: `TokenPayloadType` is `{ userId, email, role: { name, accessResources[] }, practiceId?, sid?, emailConfirmed? }`. `emailConfirmed` is set by the auth API from the database at every login, sign-up and refresh; service tokens have none. `sid` is the id of the auth API session the token was issued for (every login, sign-up and refresh token has one; service tokens have none). The APIs do not look sessions up: a token of a revoked session stays valid until it expires (15 minutes by default). `practiceId` is the account's practice when the token was issued (set by the auth API on login, sign-up and refresh when the account has one); an API that scopes data to a practice takes it from here, never from the request. Service tokens carry none.
- `secureJWT.ts` provides `createAccessToken(payload)` (a token that lives `ACCESS_TOKEN_LIFETIME_SECONDS`, and its expiry time read back from its `exp`), `accessTokenLifetimeSeconds()` (the variable: a whole number of seconds from 10 to 3600, 900 when unset; anything else logs one warning and uses 900), `createSecureToken(payload, { expiresIn? })`, `verifyAccessToken(token)` and `validateTokenSecure(header)` (401 for a missing or malformed header, a bad signature, another issuer or audience, an expired token, or a payload without `userId`, `email` and `role { name, accessResources[] }`, with a `practiceId` that is not a non-empty string, a payload without a numeric `exp` (every token this system issues expires), or a user token without `sid`: tokens from before the session model are refused; only service tokens, role `SERVICE` and subject `service:<name>`, have none) and `validateJWTConfig` (500 when `JWT_SECRET_KEY` is missing or shorter than 32 characters); APIs import it by deep path (`@nizar-repo/route-protection/secureJWT`).
- `testing.ts` (tests only): `useTestJwtSecret()`, `tokenForRole(role, overrides?)` (with a fresh `sid`; `{ sid: undefined }` for a token from before sessions), `cookieRequestHeaders(token, { origin?, csrf? })` (the cookie, the test site's `Origin` and the session's `X-CSRF-Token`, as the dashboard sends them), `declaredRoutes(app)` (every route of an Express app, for the audited GET lists) (for example `{ practiceId }`; no practice unless given), `tokenInPractice(role, practiceId = TEST_PRACTICE_A | null, overrides?)` (a practice by default, `null` for none), `TEST_PRACTICE_A` and `TEST_PRACTICE_B`, `expiredToken`, `tokenWithWrongSignature`, `invalidAuthorizationHeaders` and `fakeObjectId`, all signing through the real `createSecureToken`.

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
| `ACCESS_TOKEN_LIFETIME_SECONDS` | optional | access token lifetime in seconds, 10 to 3600 (the old `JWT_EXPIRES_IN` is no longer read) | `900` |
| `JWT_ISSUER`     | optional | issuer claim constraint                    | `medical-app`                |
| `CORS_ORIGINS`, `BASE_URL` | optional | the site's origins for the CSRF origin check (see above) | `https://localhost:3000` |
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
