# @nizar-repo/practices-types

## Title & Description

Practice domain type contracts (route contracts, the practice and doctor application models and their status enums) shared across the practices API, the practices SDK and the dashboard.

## Capabilities & Exports

- `PRACTICE_STATUS` (`ACTIVE`, `SUSPENDED`).
- `IPractice`, `IPracticeAddress`, `LeanPracticeDocument`, `PracticeModel` (with the `findPaginated` static) and the request bodies `PracticeMineUpdateBody` (`name`, `address`, `phoneNumber`) and `PracticeStatusBody` (`status`).
- `DOCTOR_APPLICATION_STATUS` (`PENDING`, `APPROVED`, `REJECTED`); `IDoctorApplication`, `IDoctorApplicationAddress` (city required), `LeanDoctorApplicationDocument`, `DoctorApplicationModel` (with `findPaginated`), `DoctorApplicationCreateBody`, `DoctorApplicationRejectBody` and `DoctorApplicationsQuery` (pagination plus `status`).
- `DoctorApplicationRouteTypes` for `/applications/` (POST, GET), `/applications/mine` (GET), `/applications/:id` (GET), `/applications/:id/approve` (POST) and `/applications/:id/reject` (POST).
- `PracticeRouteTypes` for `/practices/mine` (GET, PATCH), `/practices/` (GET, paginated), `/practices/:id` (GET) and `/practices/:id/status` (PATCH).

`FIRST_PRACTICE_ID` lives in `@nizar-repo/shared-types/practices`, so that the auth API can use it without depending on this package.

## Tech Stack

- TypeScript type package
- Mongoose model typing

## Internal Dependencies

- `@nizar-repo/shared-types` -> [../../shared-types/README.md](../../shared-types/README.md) (declared dependency)

## Documentation Links

- Node packages index: [../../README.md](../../README.md)
- SDK consumer: [../../../SDK/practices-sdk/README.md](../../../SDK/practices-sdk/README.md)
- App/API consumers: [../../../../apps/APIs/practices/README.md](../../../../apps/APIs/practices/README.md), [../../../../apps/dashboard/README.md](../../../../apps/dashboard/README.md)

## Environment Variables

No environment variables are referenced.

## Available Scripts

| Script        | Command                                | What it does             |
| ------------- | -------------------------------------- | ------------------------ |
| `clean`       | `node -e "fs.rmSync('build', …)"`      | clears build artifacts   |
| `build`       | `pnpm run clean && pnpm run build:cjs` | package build entrypoint |
| `build:esm`   | `tsc -p tsconfig.esm.json`             | emits ESM output         |
| `build:cjs`   | `tsc -p tsconfig.cjs.json`             | emits CJS output         |
| `build:types` | `tsc --p tsconfig.types.prod.json`     | emits declarations       |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Used as shared type contract package only.
