# @nizar-repo/toast

## Title & Description

Toast notification components and context for the clinic frontends, with a Vite library build.

## Capabilities & Exports

- The package index (`index.tsx`) exports the `Toast` component (default), `Toasts`, `useToast` and the `IToast` type.
- `ToastProvider` and `useToastContext` are not exported from the index; apps import them by deep path: `@nizar-repo/toast/Context/ToastContext` and `@nizar-repo/toast/Context/useToastContext`.
- `utils/secureUtils.ts` provides `generateSecureId` for toast ids.

## Tech Stack

- React + TypeScript
- Vite library mode + `vite-plugin-dts`

## Internal Dependencies

- `@nizar-repo/eslint-config` -> [../../configs/eslint-config/README.md](../../configs/eslint-config/README.md)
- `@nizar-repo/typescript-config` -> [../../configs/typescript-config/README.md](../../configs/typescript-config/README.md)

## Documentation Links

- Browser packages index: [../README.md](../README.md)
- Consuming apps: [../../../apps/client/README.md](../../../apps/client/README.md), [../../../apps/dashboard/README.md](../../../apps/dashboard/README.md)

## Environment Variables

| Variable                               | Required | Purpose                                                                 | Format / Example |
| -------------------------------------- | -------- | ----------------------------------------------------------------------- | ---------------- |
| `process.env` (Vite loaded env object) | optional | injected at build-time via Vite `define` for consistency with host apps | key/value map    |

No specific variable key is required by package source.

## Available Scripts

| Script               | Command                      | What it does                                                        |
| -------------------- | ---------------------------- | ------------------------------------------------------------------- |
| `lint`               | `eslint . --max-warnings 0`  | lints package source                                                |
| `build`              | `rimraf build && vite build` | builds CJS/ES outputs and generated declaration files into `build/` |

## Infrastructure & Deployment

- No Dockerfile/Nginx config.
- Library output configured in `vite.config.ts` with `preserveModules` and `build/@types` declaration output.
- Internal workspace package; `tsconfig.tsbuildinfo` is git-ignored.
