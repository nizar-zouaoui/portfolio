# @nizar-repo/toast

## Title & Description

Toast notification components and context for the clinic frontends. Apps consume the TypeScript source directly; the package has no build step.

## Capabilities & Exports

- The package index (`index.tsx`) exports the `Toast` component (default), `Toasts`, `useToast` and the `IToast` type.
- `ToastProvider` and `useToastContext` are not exported from the index; apps import them by deep path: `@nizar-repo/toast/Context/ToastContext` and `@nizar-repo/toast/Context/useToastContext`.
- `utils/secureUtils.ts` provides `generateSecureId` for toast ids.

## Tech Stack

- React 19 (peer dependency) + TypeScript

## Internal Dependencies

- `@nizar-repo/eslint-config` -> [../../configs/eslint-config/README.md](../../configs/eslint-config/README.md)
- `@nizar-repo/typescript-config` -> [../../configs/typescript-config/README.md](../../configs/typescript-config/README.md)

## Documentation Links

- Browser packages index: [../README.md](../README.md)
- Consuming apps: [../../../apps/client/README.md](../../../apps/client/README.md), [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md)

## Environment Variables

None. No specific variable key is required by package source.

## Available Scripts

| Script               | Command                      | What it does                                                        |
| -------------------- | ---------------------------- | ------------------------------------------------------------------- |
| `lint` | `eslint .` | lints with `@nizar-repo/eslint-config/react` |
| `typecheck` | `tsc --noEmit` | type-checks the package |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Internal workspace package; `tsconfig.tsbuildinfo` is git-ignored.
