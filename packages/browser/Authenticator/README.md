# @nizar-repo/authenticator

## Title & Description

React login, sign-up and new-password form components (`LoginForm`, `SignUpForm`, `NewPasswordForm`) for the clinic frontends.

## Capabilities & Exports

- Exports `LoginForm`, `SignUpForm` and `NewPasswordForm` (React Hook Form state and validation inside each form).
- `LoginForm` links to the forgot-password page ("Forgot your password?", `/forgot-password` by default, `forgotPasswordHref` to change it) with a plain link, so it works from the dashboard too.
- `passwordRules.ts`: the rules and messages of a new password (`NEW_PASSWORD_RULES`, `repeatPasswordRules`), used by `SignUpForm` and by `NewPasswordForm` (the password reset page), so both ask for the same thing.
- Re-exports the payload types from `types.ts` (`ClassicLoginBodyType`, `ClassicSignUpBodyType`), derived from `@nizar-repo/auth-types`.

## Tech Stack

- React + TypeScript
- React Hook Form
- Peer dependencies, provided by the consuming app: `react` ^19 and `react-hook-form` ^7
- Form controls from `@nizar-repo/ui`

## Internal Dependencies

- `@nizar-repo/ui` -> [../ui/README.md](../ui/README.md)
- `@nizar-repo/auth-types` -> [../../node/api-types/auth-types/README.md](../../node/api-types/auth-types/README.md) (type contracts and the `AuthMethods` enum)

## Documentation Links

- Browser packages index: [../README.md](../README.md)
- Consuming apps: [../../../apps/client/README.md](../../../apps/client/README.md), [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md)
- Shared configs used by this package: [../../configs/eslint-config/README.md](../../configs/eslint-config/README.md), [../../configs/typescript-config/README.md](../../configs/typescript-config/README.md)

## Environment Variables

No runtime environment variables are referenced in this package.

## Available Scripts

| Script      | Command        | What it does                                 |
| ----------- | -------------- | -------------------------------------------- |
| `lint`      | `eslint .`     | lints with `@nizar-repo/eslint-config/react` |
| `typecheck` | `tsc --noEmit` | type-checks the package                      |

## Infrastructure & Deployment

- No Dockerfile/Nginx config in this package.
- Consumed as an internal workspace package by frontend apps.
