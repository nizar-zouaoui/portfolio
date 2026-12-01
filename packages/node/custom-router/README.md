# @nizar-repo/custom-router

## Title & Description

Express router wrapper that wraps route handlers in async-safe try/catch handling, plus shared error helpers for the clinic APIs.

## Capabilities & Exports

- `CustomRouter({ onServerError? })()`: an Express router whose get/put/post/patch/delete wrap every middleware, so anything a handler throws is answered as JSON with its status.
- `errorHandler({ onServerError? })` and `notFoundHandler`: register both after the routers so errors passed to `next` (`protectRoute` 401/403, body parser 400 for malformed JSON, 413) and unknown routes (404) are JSON too.
- Every error body is `{ message, timestamp, fields? }`. 4xx keep their message (paths and secrets are scrubbed by `sanitizeErrorMessage`); 500 answers `Internal Server Error` and reports the error to `onServerError`; a deliberate 502/503/504 keeps its message. A Mongoose `ValidationError` that slipped past the validators is a 422, a `CastError` a 400.
- `validateRequest`: ends a chain of express-validator checks with a 422 whose `fields` name each failing field; a submitted `password` value is never echoed.
- `errors.ts`: `handleDuplicateFieldsError(error, { hiddenFields? })` maps a MongoDB duplicate key error (code 11000) to a 400 naming the duplicated fields, except `hiddenFields` (the clinical APIs hide `practiceId`, the caller's own practice, which the request did not write) (bulk writes get a generic message); `getDuplicateFieldsError` and `duplicateField` build the same shape.
- `pick(source, keys)`: copies only the allowed keys, used by every create and update so a body cannot write fields its route does not allow.
- `cors.ts` (`@nizar-repo/custom-router/cors`): `corsOptionsFor(origins)` builds the options for `cors()` from the site's origins (`allowedOrigins` of `@nizar-repo/auth-types/security/origins`, the same list as the CSRF check), see below.
- `trustProxy.ts` (`@nizar-repo/custom-router/trustProxy`): `trustProxyFromEnv()` is the value for `app.set("trust proxy", ...)`, see below; `unmapIPv4` turns `::ffff:1.2.3.4` into `1.2.3.4`.

## CORS and client address

All four APIs call both in `src/app.ts`:

```ts
app.set("trust proxy", trustProxyFromEnv());
app.use(cors(corsOptionsFor(allowedOrigins(process.env))));
```

- `CORS_ORIGINS`: comma-separated origins, normalised (`HTTPS://Host:443/` is `https://host`). Unset or empty: the origin of `BASE_URL`, else `https://localhost:3000`. `*` and anything that is not an http(s) origin make the API fail at start-up. The pages and the APIs share one origin behind the gateway, so the list holds only the site's own origins: no other origin ever gets `Access-Control-Allow-Credentials`, and a cookie-authenticated change from another origin is refused by route-protection's CSRF check. An allowed origin gets `Access-Control-Allow-Origin: <origin>` and `Access-Control-Allow-Credentials: true`, and its preflight is answered (204). Any other origin gets no CORS header at all and its request is handled as usual (not an error; its preflight reaches the app, which answers it without CORS headers). A request without `Origin` is unchanged.
- `TRUSTED_PROXIES`: comma-separated `loopback`, IP addresses, CIDR ranges, or `none`; default `loopback,172.16.0.0/12`. Express trusts one hop only, and only when the connection comes from a listed address: `req.ip` is then the last `X-Forwarded-For` entry (the one Nginx's `$proxy_add_x_forwarded_for` appended), and earlier entries are ignored. From any other address the header is ignored. Docker Desktop delivers the gateway's connections from loopback (measured on Windows: `::ffff:127.0.0.1`), Docker on Linux from its bridge networks (172.16.0.0/12 by default).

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
| `CORS_ORIGINS` | optional | CORS allow-list (`cors.ts`) | `https://localhost:3000,https://localhost:3443` |
| `BASE_URL` | optional | its origin is the CORS default | `https://localhost:3000/` |
| `TRUSTED_PROXIES` | optional | proxies trusted for `X-Forwarded-For` (`trustProxy.ts`) | `loopback,172.16.0.0/12` |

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
