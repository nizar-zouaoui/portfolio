# @nizar-repo/server-sdk

## Title & Description

Core HTTP transport (`ApiSDK`) shared by the domain SDKs: Axios setup, bearer token handling (shared by the domain SDKs through one Axios instance) and environment-aware base URL / HTTPS defaults. It has no token refresh: the apps refresh the session themselves.

## Capabilities & Exports

- `index.ts`: default export `ApiSDK`, plus `isApiError` and the `ServerError` type.
  - On a server (the Next server, the APIs' service calls) `setBearerToken` / the constructor's token set `Authorization: Bearer`.
  - In a browser it never sends an `Authorization` header (the browser sends the httpOnly `AUTH_SESSION` cookie itself; page JavaScript holds no token): `setBearerToken` only removes it, and a request interceptor deletes it. To every POST, PUT, PATCH and DELETE it adds `X-CSRF-Token` with the readable `CSRF_TOKEN` cookie, read at send time (so a retry after a renewal sends the current one). `CSRF_COOKIE_NAME`, `CSRF_HEADER_NAME`, `readCsrfCookie`, `isBrowser`.
- `sdk.ts`: abstract `ServerSDK` base class the domain SDKs extend (imported as `@nizar-repo/server-sdk/sdk`). Its `api` (`JsonApi`) types every answer as JSON: a method names its route's response type (`ObjectId` ids, `Date` dates, as the API sends them) and resolves to `Jsonified` of it (ids and dates as strings, as the caller reads them). This is the one place the JSON form is applied; every domain SDK method answers it.
- `json.ts`: passes on `Jsonified<T>` (the type of a value once sent as JSON and parsed again), which is defined once in `@nizar-repo/shared-types/json`.
- `StatusCodes.ts`: HTTP status code enum.

## Tech Stack

- TypeScript
- Axios
- Node HTTPS agent for server-side TLS behavior

## Internal Dependencies

No internal monorepo runtime dependencies.

## Documentation Links

- SDK packages index: [../README.md](../README.md)
- Domain SDK consumers: [../auth-sdk/README.md](../auth-sdk/README.md), [../patients-sdk/README.md](../patients-sdk/README.md), [../medical-histories-sdk/README.md](../medical-histories-sdk/README.md)
- App-level consumers: [../../../apps/client/README.md](../../../apps/client/README.md), [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md)

## Environment Variables

| Variable   | Required | Purpose                                                                 | Format / Example             |
| ---------- | -------- | ----------------------------------------------------------------------- | ---------------------------- |
| `NODE_ENV` | optional | controls `baseURL.force` behavior and HTTPS `rejectUnauthorized` policy | `development` / `production` |

## Available Scripts

| Script        | Command                                                                              | What it does        |
| ------------- | ------------------------------------------------------------------------------------ | ------------------- |
| `clean`       | `node -e "fs.rmSync('build', …)"`                                                                       | clears build output |
| `build`       | `pnpm run clean && pnpm run build:esm && pnpm run build:cjs && pnpm run build:types` | full build          |
| `build:esm`   | `tsc -p tsconfig.prod.json --module ES2022 --outDir build/esm`                       | ESM build           |
| `build:cjs`   | `tsc -p tsconfig.prod.json --module commonjs --outDir build/cjs`                     | CJS build           |
| `build:types` | `tsc --p tsconfig.types.prod.json -emitDeclarationOnly`                              | declaration output  |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Default browser base URL: `/api`; default server base URL: `https://localhost:3000/api`.
- Registers no response interceptor: a 403 reaches the caller as an error (`isApiError`).
