# @nizar-repo/practices-sdk

## Title & Description

Typed SDK for the practices API (own practice, admin list, one practice, status, doctor applications, doctor profiles and the public doctor search), built on the shared `ApiSDK` transport.

## Capabilities & Exports

- `PracticesSDK` with:
  - `getMyPractice()`: `GET /practices/mine`
  - `updateMyPractice({ body })`: `PATCH /practices/mine`
  - `getPracticesPaginated({ query })`: `GET /practices`
  - `getPracticeById({ params })`: `GET /practices/:id`
  - `updatePracticeStatus({ params, body })`: `PATCH /practices/:id/status`
  - `createApplication({ body })`: `POST /applications`
  - `getMyApplications()`: `GET /applications/mine`
  - `getApplicationsPaginated({ query })`: `GET /applications` (with an optional `status`)
  - `getApplicationById({ params })`: `GET /applications/:id`
  - `approveApplication({ params })`: `POST /applications/:id/approve` (also the retry of a failed role grant)
  - `rejectApplication({ params, body })`: `POST /applications/:id/reject`
  - `getMyDoctorProfile()`: `GET /doctor-profiles/mine`
  - `saveMyDoctorProfile({ body })`: `PUT /doctor-profiles/mine`
  - `searchPublicDoctors({ query })`: `GET /public/doctors` (no token needed)
  - `getPublicDoctor({ params })`: `GET /public/doctors/:slug` (no token needed; the slug is URL-encoded)
  - `getPublicDoctorsById({ ids })`: `GET /public/doctors-by-id?ids=a,b` (no token needed; at most 20 ids; the doctors no longer visible are left out)
- Every method returns the response body, typed from `@nizar-repo/practices-types`.

## Tech Stack

- TypeScript
- Axios transport via `@nizar-repo/server-sdk`
- Route typing from `@nizar-repo/practices-types`

## Internal Dependencies

- `@nizar-repo/practices-types` -> [../../node/api-types/practices-types/README.md](../../node/api-types/practices-types/README.md)
- `@nizar-repo/server-sdk` -> [../server-sdk/README.md](../server-sdk/README.md)

## Documentation Links

- SDK packages index: [../README.md](../README.md)
- API provider: [../../../apps/APIs/practices/README.md](../../../apps/APIs/practices/README.md)
- App consumers: [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md)

## Environment Variables

| Variable   | Required | Purpose                                                 | Format / Example             |
| ---------- | -------- | ------------------------------------------------------- | ---------------------------- |
| `NODE_ENV` | optional | indirectly affects base URL force behavior via `ApiSDK` | `development` / `production` |

## Available Scripts

| Script        | Command                                | What it does              |
| ------------- | -------------------------------------- | ------------------------- |
| `clean`       | `node -e "fs.rmSync('dist', …)"`       | clears build output       |
| `build`       | `pnpm run clean && pnpm run build:cjs` | builds package (CJS path) |
| `build:esm`   | `tsc -p tsconfig.esm.json`             | emits ESM output          |
| `build:cjs`   | `tsc -p tsconfig.cjs.json`             | emits CJS output          |
| `build:types` | `tsc --p tsconfig.types.prod.json`     | emits declarations        |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/node` |
| `typecheck` | `tsc --noEmit` | type-checks without emitting |
| `test` | `vitest run` | unit tests (the transport is stubbed; no network) |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Endpoint base suffix: `/v1/practices`; server-side default target `http://practices:3000/api/v1/practices` unless overridden by `ApiSDK.baseURL.force`.
