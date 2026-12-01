# @nizar-repo/auth-types

## Title & Description

Auth domain type contracts for routes, models, enums, and access-resource metadata used by auth API, route-protection middleware, and auth SDK consumers.

## Capabilities & Exports

- Exports auth route request/response contract types used by API controllers and SDK wrappers.
- Exports role and access-resource enums/constants used to model authorization rules.
- Exports auth/user/role model typings shared by service, middleware, and UI-auth integration layers. A user may carry `practiceId?: string` (its practice; only the admin route `PATCH /users/:id` changes it, with a 24-hex id or `null`). Since build step 5b a user also has the optional patient profile `IUserProfile` (`fullName`, `birthDate` "YYYY-MM-DD", `phoneNumber`; `USER_PROFILE_FIELDS`), written only through `PATCH /users/me` (`UserProfileUpdate`: a value sets, `null` or "" clears) and never in a token.
- `RESOURCE` includes `PRACTICES` (the practices API). The default `DOCTOR` role (`enums/defaultRoles.ts`) holds `READ` and `WRITE` on it (`doctorPracticeAccessResources`), for its own practice only; `READ_ALL` and `WRITE_ALL` on `PRACTICES` stay with administrators.
- `RESOURCE.DOCTOR_APPLICATIONS`: doctor applications in the practices API; `READ_ALL` lists and reads them, `WRITE_ALL` approves and rejects. No default role holds it; GOD has it through its wildcard.
- `RESOURCE.AVAILABILITY` (build step 5a): a doctor's own working hours and closed days and its practice's booking settings in the medical-histories API. The default DOCTOR role has `READ` and `WRITE` on it (`doctorAvailabilityAccessResources`); existing databases get them through the auth API's one-off migration `doctor-role-availability-access`.
- `RESOURCE.PRACTICE_EMAIL_DETAILS` (email step 4): the practices API's service route `GET /practices/:id/email-details`. Only the medical-histories API's service token carries `READ_ALL` on it; no role has it, and the route also requires that service token itself.
- `RESOURCE.BOOKING_SUSPENSIONS` (build step 5a): the medical-histories API's service route `POST /booking-settings/suspension`. Only the practices API's service token carries `WRITE_ALL` on it; no role has it, and the route also requires that service token itself.
- `RESOURCE.PRACTICE_MEMBERSHIPS`: the auth API's service route `POST /users/:id/practice-membership` (`UserRouteTypes`). Only the practices API's service token carries `WRITE_ALL` on it; no role is given it, and the route also requires that service token itself.

## Tech Stack

- TypeScript type package
- Mongoose-aware model typing

## Internal Dependencies

No direct internal dependencies.

## Documentation Links

- Node packages index: [../../README.md](../../README.md)
- Route-protection consumer: [../../route-protection/README.md](../../route-protection/README.md)
- SDK consumer: [../../../SDK/auth-sdk/README.md](../../../SDK/auth-sdk/README.md)
- App/package consumers: [../../../../apps/APIs/auth/README.md](../../../../apps/APIs/auth/README.md), [../../../browser/Authenticator/README.md](../../../browser/Authenticator/README.md)

## Environment Variables

No environment variables are referenced in this package.

## Available Scripts

| Script        | Command                                | What it does             |
| ------------- | -------------------------------------- | ------------------------ |
| `clean`       | `node -e "fs.rmSync('build', …)"`                         | clears build artifacts   |
| `build`       | `pnpm run clean && pnpm run build:cjs` | package build entrypoint |
| `build:esm`   | `tsc -p tsconfig.esm.json`             | emits ESM output         |
| `build:cjs`   | `tsc -p tsconfig.cjs.json`             | emits CJS output         |
| `build:types` | `tsc --p tsconfig.types.prod.json`     | emits declarations       |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Internal type-only package consumed by API, middleware, and SDK layers.
