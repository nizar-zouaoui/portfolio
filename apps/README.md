# apps

## Description

Application workspace for the Dentini management application: the two frontends and the backend APIs.

## Features & Capabilities

### Core Purpose

This workspace holds everything clinic staff interact with: a public site with the login flow, the authenticated staff workspace, and the APIs that handle identity, patients, acts and appointments.

### Key Features

- One repository for frontends and APIs, so login, patient records and appointment handling change together.
- Split experience: one app is the public site with account entry, the other is the authenticated staff workspace.
- Domain-focused backend architecture: APIs are separated by business capability (auth, patients, medical histories, practices) to keep ownership clear and changes safer.
- Shared security model: both frontend apps consume the same token/session flow, and backend services enforce privilege-based route protection.
- End-to-end workflow composition: creating and updating records in UI is mapped to typed API contracts and SDK calls that represent real business actions.

### User Flows / Primary Endpoints

- Public flow: visitors land on the public site served at `/` and move to the login page.
- Staff flow: signed-in users open `/dashboard` to manage patients, acts and appointments.
- Core backend entrypoints:
  - `/api/v1/auth` for authentication, user, and role workflows.
  - `/api/v1/patients` for patient lifecycle operations.
  - `/api/v1/medical-histories` for acts, medical history, and appointment workflows.
  - `/api/v1/practices` for practices (own practice, admin list and status).

## Components

- [APIs/README.md](APIs/README.md): Express microservices (`auth`, `patients`, `medical-histories`, `practices`, `notifications`)
- [client/README.md](client/README.md): Next.js public site, login and `/api/session`
- [dashboard/README.md](dashboard/README.md): Vite React staff workspace served at `/dashboard`

## Documentation Links

- Root monorepo guide: [../README.md](../README.md)
- Packages index: [../packages/README.md](../packages/README.md)
- Nginx routing docs: [../nginx/README.md](../nginx/README.md)
- Dockerfiles docs: [../dockerfiles/README.md](../dockerfiles/README.md)
- Dev environment docs: [../dev-env/README.md](../dev-env/README.md)

## Scripts

No scripts are defined at this folder level; use root `turbo` scripts or component `package.json` scripts.

## Infrastructure

All apps are expected to run behind Nginx routing on `https://localhost:3000`.
