# @nizar-repo/medical-histories-types

## Title & Description

Medical histories domain type contracts for acts, appointments, and medical histories route/model payloads. Shared by the medical-histories API, SDK package, and dashboard.

## Capabilities & Exports

- Exports typed contracts for acts catalog operations including create/read/update/delete payloads.
- Exports appointment and medical-history route/model contracts that represent clinical workflow state.
- Exports enums and domain model typings used by services and dashboard features: `PAYMENT_STATUS`, `APPOINTMENT_STATUS` (`BOOKED`, `CANCELLED`, `COMPLETED`, `NO_SHOW`), `APPOINTMENT_SOURCE` (`ONLINE`, `PRACTICE`) and `DEFAULT_APPOINTMENT_MINUTES` (30).
- An appointment (`IAppointment`) has `medicalHistoryId`, `startsAt`, `endsAt`, `status`, `source`, `acts`, `notes`, `confirmedPrice` and `paymentStatus`; `AppointmentCreateBody` and `AppointmentUpdateBody` are what the create and update routes accept (no `medicalHistoryId`, no `source`; `endsAt` and `status` optional). A medical history (`IMedicalHistory`) has no field of its own.
- Stored acts, appointments and medical histories (`IActDocument`, `IAppointmentDocument`, `IMedicalHistoryDocument` and their `Lean...` forms) have `practiceId`, the owning practice, set by the API from the caller's token. The bodies (`IAct`, `AppointmentCreateBody`, `AppointmentUpdateBody`, `IMedicalHistory`) have none: the API never reads one from a request. `ActModel.findPaginated(practiceId, query)` lists one practice's acts.

- Build step 5a (`models/availability.ts`, `routes/availability.ts`): `BOOKING_LIMITS`, `ACT_DURATION_LIMITS` (5 to 480, default 30), `DEFAULT_BOOKING_SETTINGS` (Africa/Tunis, 60, 120, 24, false, false), `IBookingSettings` / `IBookingSettingsBody`, `IAvailabilityRule` (weekday 0 = Sunday, `HH:mm` times), `IAvailabilityExceptionBody`, the public shapes `PublicBookingInfo`, `PublicBookableAct`, `PublicSlots`, `BookingSuspensionBody` and `AvailabilityRouteTypes`. Acts gain `durationMinutes` and `bookableOnline`; stored appointments gain an optional `doctorId`.
- Slot length per act: `SLOT_MINUTES_CHOICES`, `SlotMinutes` and the `slotMinutes` booking setting are gone (also from `PublicBookingInfo`); `TIME_STEP_MINUTES` (5): working hours are on 5-minute clock times and an act's duration is a multiple of 5 minutes. An act's `durationMinutes` is required when it is created and decides how long its appointments last and the step between the start times offered.
- Build step 6b: acts carry `archived?` and `archivedAt?`; `ActListFilter`; `GET /acts` query `archived` (`"true"` | `"false"`); route `/acts/:id/restore`; the act entries of an appointment document their stored `name` and `price`; `HistoryAppointmentAct` is the act of an appointment in `GET /medical-histories/:id` (stored values plus the joined act's other fields, all optional).
- Build step 6a: a stored medical history may carry the account link `linkedUserId`, `linkedAt`, `linkedBy` (and `unlinkedUserId`); `MedicalHistoryLinkState` (`{ linkedAt }`) is the `link` of `GET /medical-histories/:id` (null when not linked); `PatientAppointment` gains `linkedRecord` (in `PATIENT_APPOINTMENT_KEYS`); `PracticeOnlineAppointment` gains `linked` and `medicalHistoryId?`; `LinkBookingBody`, `LinkBookingResult`, `UnlinkResult` and the routes `/appointments/:id/link`, `/bookings/:id/unlink`, `/medical-histories/:id/link`.
- Build step 5b (`models/bookings.ts`, `routes/bookings.ts`): `CANCELLED_BY` (`PATIENT`, `PRACTICE`), `ONLINE_BOOKING_LIMITS` (5 upcoming online bookings per account, a note of at most 500 characters, lists of 10 by default and 50 at most), `PatientDetails`, `PatientSnapshot`, `BookingBody`, the patient's view `PatientAppointment` with `PATIENT_APPOINTMENT_KEYS` (its exact keys), `PracticeOnlineAppointment`, the pages, and `BookingRouteTypes`. Stored appointments gain the optional online-booking fields `patientUserId`, `patientSnapshot`, `reasonActId`, `patientNote`, `cancelledBy`, `cancelledAt`, `slots`, and an act entry may carry the `name` and `price` copied at booking time.

- Email step 4: a stored appointment may carry `mail` (`AppointmentMailState`: the owed notices, when they are due, a version, the failed attempts, the start whose reminder was handled, a lease), written only by the medical-histories API and never answered; `APPOINTMENT_NOTICE` names the notices (`booked-patient`, `booked-doctor`, `cancelled-patient`, `cancelled-doctor`, `moved-patient`).

## Tech Stack

- TypeScript type package
- Mongoose model typing

## Internal Dependencies

- `@nizar-repo/shared-types` -> [../../shared-types/README.md](../../shared-types/README.md) (declared dependency)

## Documentation Links

- Node packages index: [../../README.md](../../README.md)
- SDK consumer: [../../../SDK/medical-histories-sdk/README.md](../../../SDK/medical-histories-sdk/README.md)
- App/API consumers: [../../../../apps/APIs/medical-histories/README.md](../../../../apps/APIs/medical-histories/README.md), [../../../../apps/dashboard/README.md](../../../../apps/dashboard/README.md)

## Environment Variables

No environment variables are referenced.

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
- Internal type contract package only.
