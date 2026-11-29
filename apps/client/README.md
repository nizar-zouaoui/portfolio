# @nizar-repo/client

The public face of the dental clinic management application. It serves the landing and about pages, the login and sign-up screens, and the `/api/session` endpoint that stores the session cookies shared with the dashboard app. The product name and description come from `APP_NAME` and `APP_DESCRIPTION` in `@nizar-repo/ui`.

Patients, acts (the treatment catalog), appointments and payment tracking live in the separate dashboard app (`apps/dashboard`, served at `/dashboard`). This app only gets staff signed in.

## Routes

| Route         | Group      | Purpose                                                       |
| ------------- | ---------- | ------------------------------------------------------------- |
| `/`           | `(public)` | Landing page describing the product                           |
| `/about-us`   | `(public)` | Short description of what the application manages             |
| `/login`      | `(app)`    | Sign in with credentials                                      |
| `/sign-up`    | `(app)`    | Create an account                                             |
| `/api/session` | API       | Reads and writes the session cookies (see below)             |

The `(public)` layout provides the navbar and dark-mode provider. The `(app)` layout adds the React Query, toast and auth providers. Both layouts include the shared `ThemeScript` (`src/Components/ThemeScript`), which applies the saved or system theme before first paint.

The dashboard is a different app behind the same gateway, so links to it use a plain `<a href="/dashboard">`, not a Next route.

## Session and cookie flow

1. The login and sign-up forms call the auth SDK, receive an access token, then `POST /api/session` with `{ token }`.
2. `createSession` sets three cookies (all `secure`, `sameSite=lax`, `path=/`):
   - `AUTH_SESSION`: the token, `httpOnly`, expires after `NEXT_PUBLIC_JWT_EXPIRES_IN` days (default 1).
   - `API_TOKEN`: the same token, readable by client code, expires after 30 minutes.
   - `AUTH_STATUS`: the value `authenticated`, readable by client code, same expiry as `AUTH_SESSION`.
3. `GET /api/session` returns the `AUTH_SESSION` token. `PUT /api/session` refreshes the token through the auth SDK and rewrites the cookies. `DELETE /api/session` clears all three.
4. `AuthProvider` refreshes the session on load. `useAuthStatus` polls the `AUTH_STATUS` cookie every 5 seconds to drive the UI state.
5. `src/proxy.ts` (Next 16 proxy, formerly middleware; runs on the Node.js runtime) lets `/`, `/about-us` and `/api/session` through. For every other path it verifies the `AUTH_SESSION` JWT with `JWT_SECRET_KEY` (read in `src/helpers/authStatus.server.ts`, which imports `server-only`, so no Client Component can bundle it): unauthenticated users are sent to `/login`, and authenticated users who open `/login` or `/sign-up` are sent to `/`.

## Environment variables

Copy `.env.example` to `.env`.

| Variable                     | Required | Purpose                                                         |
| ---------------------------- | -------- | --------------------------------------------------------------- |
| `JWT_SECRET_KEY`             | yes      | Secret used by the proxy to verify the `AUTH_SESSION` JWT; the same value as the APIs. Server code only. |
| `NEXT_PUBLIC_JWT_EXPIRES_IN` | no       | Session cookie lifetime in days (default `1`)                   |

The secret used to be read from `NEXT_PUBLIC_JWT_SECRET_KEY`. Next inlines every `NEXT_PUBLIC_` variable that client code references into the browser bundles, so a secret must never carry that prefix. The old name is no longer read: if it is set and `JWT_SECRET_KEY` is not, the server logs one error asking you to rename it in `apps/client/.env`, and every visitor is treated as signed out until you do. When the app runs through `pnpm start` from the root, `JWT_SECRET_KEY` from the root `.env` also reaches it (Turbo passes it, see `turbo.json`). A test in `packages/configs/vitest-config` fails when any source file under `apps/` or `packages/` references a `NEXT_PUBLIC_` or `VITE_` variable whose name contains `SECRET`, `KEY`, `TOKEN` or `PASSWORD`.

## Scripts

| Script       | Command                     | What it does                           |
| ------------ | --------------------------- | -------------------------------------- |
| `start`      | `next dev --port 3001`      | Starts the dev server on port 3001     |
| `build`      | `next build`                | Creates a production build             |
| `start:prod` | `next start`                | Runs the production build              |
| `lint`       | `eslint .`                  | Lints with `@nizar-repo/eslint-config/next` (warnings allowed, errors fail) |
| `typecheck`  | `tsc --noEmit`              | Type-checks the app                    |

Run them from this folder with `pnpm <script>`, for example `pnpm start`.

## Stack

Next.js 16 (App Router, Turbopack), React 19, TypeScript, TanStack Query 5, react-hook-form, Tailwind CSS 4 (through `@tailwindcss/postcss` in `postcss.config.mjs`; `src/app/globals.css` imports the shared `@nizar-repo/tailwindcss-config` stylesheet and adds this app as a source) and the workspace packages `@nizar-repo/ui`, `@nizar-repo/toast`, `@nizar-repo/auth-sdk`, `@nizar-repo/authenticator` and `@nizar-repo/server-sdk`.

## Deployment

The app listens on port 3001 and is proxied at `/` by Nginx; see the repository-level docs for the gateway and Docker setup.
