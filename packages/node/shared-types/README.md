# @nizar-repo/shared-types

## Title & Description

Shared backend/frontend type contracts for cross-domain utility models such as pagination and validation helpers.

## Capabilities & Exports

- `PaginationTypes.ts`: `PaginationQuery`, `PaginatedResult<T>` (`items`, `totalCount`, `totalPages`, `currentPage`, `hasNextPage`, `hasPreviousPage`; counts are 0, never null, for an empty result) and `SortDirection`.
- `validation.ts`: `validatePaginationQuery(query, { allowedSortFields })` checks `page` (integer 1 to 10000), `limit` (integer 1 to 100), `sort-direction` (`asc`/`desc`), `sort-field` (one of the allowed fields) and `keyword` (string, at most 100 characters), fills in page 1 and limit 10, and reports errors in the express-validator field shape; `escapeRegex` makes user text safe for `$regex`.
- `practices.ts`: `FIRST_PRACTICE_ID` (`000000000000000000000001`, the fixed id of the first practice, which the practices API creates when its collection is empty and the auth API places existing GOD and DOCTOR accounts and the seeded root account in), `FIRST_PRACTICE_NAME` and `isPracticeId(value)` (a 24-character hexadecimal id). Here so that both APIs share it without depending on each other.
- `profile.ts` (server code only, uses `Temporal`; not re-exported from the index, import `@nizar-repo/shared-types/profile`): the patient profile rules shared by the auth API (`PATCH /users/me`) and the medical-histories API (`POST /bookings`): `PROFILE_LIMITS`, `normaliseFullName` (trimmed, inner spaces joined, 2 to 100 letters of any script, spaces, apostrophes, hyphens, dots), `isBirthDate` (a real `YYYY-MM-DD` from 1900-01-01, before today in UTC), `normalisePhoneNumber` and `PROFILE_PHONE_PATTERN` (the practices' loose format).
- `brand.ts`: `APP_NAME` (`Dentini`), the product name, defined once for the browser apps (re-exported by `@nizar-repo/ui/src/brand`) and for server code (the notifications API's email layout). Not re-exported from the index; import `@nizar-repo/shared-types/brand`.
- `json.ts`: `Jsonified<T>`, the type of a value once sent as JSON and parsed again (a `Date` or an `ObjectId` becomes a string, member by member); the api-types packages name their JSON entity types with it (`PatientJson`, `ActJson`, `AppointmentJson`, `PracticeJson`, ...).
- `pagination.ts`: the MongoDB aggregation stages every paginated list shares (`sortStage`, `paginationStages`) and `emptyPage`.

## Tech Stack

- TypeScript declaration package
- Multi-target build (ESM/CJS/types)

## Internal Dependencies

No internal monorepo dependencies.

## Documentation Links

- Node packages index: [../README.md](../README.md)
- Domain types using this package: [../api-types/patients-types/README.md](../api-types/patients-types/README.md), [../api-types/medical-histories-types/README.md](../api-types/medical-histories-types/README.md)
- API/SDK consumers: [../../../apps/APIs/patients/README.md](../../../apps/APIs/patients/README.md), [../../../apps/APIs/medical-histories/README.md](../../../apps/APIs/medical-histories/README.md), [../../SDK/patients-sdk/README.md](../../SDK/patients-sdk/README.md), [../../SDK/medical-histories-sdk/README.md](../../SDK/medical-histories-sdk/README.md)

## Environment Variables

No environment variables are referenced.

## Available Scripts

| Script        | Command                                                                              | What it does            |
| ------------- | ------------------------------------------------------------------------------------ | ----------------------- |
| `clean`       | `node -e "fs.rmSync('build', …)"`                                                                       | clears build artifacts  |
| `build`       | `pnpm run clean && pnpm run build:esm && pnpm run build:cjs && pnpm run build:types` | full build pipeline     |
| `build:esm`   | `tsc -p tsconfig.esm.json`                                                           | emits ESM               |
| `build:cjs`   | `tsc -p tsconfig.cjs.json`                                                           | emits CJS               |
| `build:types` | `tsc --p tsconfig.types.prod.json`                                                   | emits declaration files |
| `ci`          | `pnpm run typecheck && pnpm run lint && pnpm run build`                                                    | CI validate + build     |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Imported by APIs, SDKs, and dashboard app for consistent query/result typing.
