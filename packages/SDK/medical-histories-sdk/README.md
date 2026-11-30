# @nizar-repo/medical-histories-sdk

## Title & Description

Typed SDK for medical-histories API operations covering acts, medical histories, and appointments.

## Capabilities & Exports

- Exports typed client methods for acts catalog operations (list/detail/create/update/delete).
- Exports typed client methods for medical-history retrieval/creation/deletion and appointment lifecycle updates. `addMedicalHistoryData` takes an empty body; `addAppointmentData` and `updateAppointmentData` take `startsAt`, `endsAt`, `status` and the other appointment fields (see `@nizar-repo/medical-histories-types`), never `medicalHistoryId` or `source`.
- Working hours and booking settings (build step 5a): `getBookingSettings`, `saveBookingSettings({ body })`, `getMyAvailability`, `saveMyAvailability({ body: { rules } })`, `getMyAvailabilityExceptions`, `addAvailabilityException({ body })`, `deleteAvailabilityException({ params: { id } })`, and the public `getPublicBookingInfo({ params: { doctorId } })` and `getPublicSlots({ params: { doctorId }, query: { actId, from?, days? } })`, which need no token. Online booking (build step 5b): `getOnlineAppointments({ query: { page?, limit?, status? } })` for the practice, and `createBooking({ body })`, `getMyBookings({ query? })`, `cancelMyBooking({ params: { id } })` for any signed-in account (the Next client calls these routes from its own server routes instead, with the session's token). The practices API's service-only `POST /booking-settings/suspension` has no SDK method (that API calls it with Node's own HTTP client).
- Encapsulates medical-history domain endpoint patterns behind a stable API consumed by dashboards and services.

- Build step 6a: `linkBooking({ params: { id }, body: { medicalHistoryId } })` (POST `/appointments/:id/link`), `unlinkMedicalHistory({ params: { id } })` (DELETE `/medical-histories/:id/link`) and `unlinkMyRecord({ params: { id } })` (POST `/bookings/:id/unlink`).

- Build step 6b: `deleteActData` archives the act (the API no longer deletes acts); `restoreAct({ params: { id } })` posts `/acts/:id/restore`; `getActsPaginated` passes `archived` through.

## Tech Stack

- TypeScript
- Axios transport via `@nizar-repo/server-sdk`
- Route typing from `@nizar-repo/medical-histories-types`

## Internal Dependencies

- `@nizar-repo/medical-histories-types` -> [../../node/api-types/medical-histories-types/README.md](../../node/api-types/medical-histories-types/README.md)
- `@nizar-repo/server-sdk` -> [../server-sdk/README.md](../server-sdk/README.md)

## Documentation Links

- SDK packages index: [../README.md](../README.md)
- API provider: [../../../apps/APIs/medical-histories/README.md](../../../apps/APIs/medical-histories/README.md)
- App consumers: [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md), [../../../apps/APIs/patients/README.md](../../../apps/APIs/patients/README.md)

## Environment Variables

| Variable   | Required | Purpose                                                 | Format / Example             |
| ---------- | -------- | ------------------------------------------------------- | ---------------------------- |
| `NODE_ENV` | optional | indirectly affects base URL force behavior via `ApiSDK` | `development` / `production` |

## Available Scripts

| Script        | Command                                | What it does              |
| ------------- | -------------------------------------- | ------------------------- |
| `clean`       | `node -e "fs.rmSync('dist', …)"`                          | clears build output       |
| `build`       | `pnpm run clean && pnpm run build:cjs` | builds package (CJS path) |
| `build:esm`   | `tsc -p tsconfig.esm.json`             | emits ESM output          |
| `build:cjs`   | `tsc -p tsconfig.cjs.json`             | emits CJS output          |
| `build:types` | `tsc --p tsconfig.types.prod.json`     | emits declarations        |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Endpoint base suffix: `/v1/medical-histories`; server-side default target `http://medical-histories:3000/api/v1/medical-histories` unless overridden by `ApiSDK.baseURL.force`.
