# @nizar-repo/notifications-sdk

## Title & Description

Client for the notifications API, for the APIs that queue emails (auth, medical-histories, practices), and the contract that API is built against. Server code only: the notifications API has no gateway route, so no browser can reach it.

## Capabilities & Exports

- `queueEmail(service, body)`: mints a 60-second service token for `service` (`auth`, `medical-histories` or `practices`) with only `WRITE_ALL` on `EMAILS`, right before the call, and POSTs `body` to `/emails`, giving up after `QUEUE_EMAIL_TIMEOUT_MS` (5 s). Resolves with the queued email: 201 for a new one, 200 for the existing one when the same service used the idempotency key before. Rejects with a `QueueEmailError` (`status`, or none when the API could not be reached or did not answer in time); queueing again with the same key is always safe.
- `NotificationsSDK`: the route itself on an `ApiSDK` (`queueEmail({ body })`), as the other domain SDKs.
- `notificationsApiBaseUrl()`: outside production `http://localhost:4008/api/v1/notifications` (the API's own port, never the gateway), in production `http://notifications:3000/api/v1/notifications`. The `ApiSDK`'s gateway address is not used.
- The contract (`contract.ts`, also `@nizar-repo/notifications-sdk/contract`): `EMAIL_CALLER_SERVICES`, `EMAIL_STATUS`, `IDEMPOTENCY_KEY_PATTERN` (1 to 200 letters, digits or `. _ : -`; a key is scoped to the calling service), `TemplateData`, `QueueEmailBody`, `QueuedEmail`, `EmailRouteTypes`. The notifications API imports these from here.

```ts
import { queueEmail } from "@nizar-repo/notifications-sdk";

await queueEmail("auth", {
  template: "...",
  to: { userId },
  data: { ... },
  idempotencyKey: `confirm:${userId}:${attempt}`,
});
```

The recipient's address is never sent: the notifications API reads it from the auth API at send time.

## Tech Stack

- TypeScript
- Axios transport via `@nizar-repo/server-sdk`
- Service tokens from `@nizar-repo/route-protection`

## Internal Dependencies

- `@nizar-repo/server-sdk` -> [../server-sdk/README.md](../server-sdk/README.md)
- `@nizar-repo/route-protection` -> [../../node/route-protection/README.md](../../node/route-protection/README.md) (`createServiceToken`)
- `@nizar-repo/auth-types` -> [../../node/api-types/auth-types/README.md](../../node/api-types/auth-types/README.md) (`RESOURCE.EMAILS`)

## Documentation Links

- SDK packages index: [../README.md](../README.md)
- API provider: [../../../apps/APIs/notifications/README.md](../../../apps/APIs/notifications/README.md)

## Environment Variables

| Variable | Required | Purpose | Format / Example |
| --- | --- | --- | --- |
| `NODE_ENV` | optional | `production` picks the internal-network address | `development` / `production` |
| `JWT_SECRET_KEY` (and `JWT_ISSUER`, `JWT_AUDIENCE`) | yes | signs the service token (the calling API's own settings) | |

## Available Scripts

| Script | Command | What it does |
| --- | --- | --- |
| `build` | `pnpm run clean && pnpm run build:cjs` | builds the package (CJS) |
| `lint` | `eslint .` | lints |
| `typecheck` | `tsc --noEmit` | type-checks |
| `test` | `vitest run` | unit tests (axios adapter stubbed; no request leaves the process) |
