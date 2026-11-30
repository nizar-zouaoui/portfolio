# @nizar-repo/practices-types

## Title & Description

Practice domain type contracts (route contracts, the practice, doctor application and doctor profile models, their status enums and the profile limits) shared across the practices API, the practices SDK and the dashboard.

## Capabilities & Exports

- `PRACTICE_STATUS` (`ACTIVE`, `SUSPENDED`).
- `IPracticeDocument` has `statusChangedAt` and `onlineBookingSynced` (build step 5a: whether the medical-histories API applied the last status change to online booking).
- `PublicDoctor` has `doctorId`, the doctor's account id (the key of its free slots in the medical-histories API).
- `IPractice`, `IPracticeAddress`, `LeanPracticeDocument`, `PracticeModel` (with the `findPaginated` static) and the request bodies `PracticeMineUpdateBody` (`name`, `address`, `phoneNumber`) and `PracticeStatusBody` (`status`).
- `DOCTOR_APPLICATION_STATUS` (`PENDING`, `APPROVED`, `REJECTED`); `IDoctorApplication`, `IDoctorApplicationAddress` (city required), `LeanDoctorApplicationDocument`, `DoctorApplicationModel` (with `findPaginated`), `DoctorApplicationCreateBody`, `DoctorApplicationRejectBody` and `DoctorApplicationsQuery` (pagination plus `status`).
- `DoctorApplicationRouteTypes` for `/applications/` (POST, GET), `/applications/mine` (GET), `/applications/:id` (GET), `/applications/:id/approve` (POST) and `/applications/:id/reject` (POST).
- Doctor profiles: `DOCTOR_PROFILE_LIMITS` (display name 100, title 20, at most 10 specialities and 10 languages of 50 characters each, bio 2000), `PUBLIC_DOCTORS_LIMITS` (page size at most 50, default 10; text filters at most 100 characters), `IDoctorProfile`, `LeanDoctorProfileDocument`, `DoctorProfileModel`, `DoctorProfileMineBody`, the public shapes `PublicDoctor` and `PublicDoctorPractice`, `PublicDoctorsQuery` and `PublicDoctorsPage`.
- `DoctorProfileRouteTypes` for `/doctor-profiles/mine` (GET, PUT), `/public/doctors` (GET), `/public/doctors-by-id` (GET, `?ids=` up to 20 doctor ids, answers `PublicDoctor[]`) and `/public/doctors/:slug` (GET).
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
