# @nizar-repo/vitest-config

Shared Vitest 5 presets, consumed as TypeScript source like the other config packages.

| Import                                      | For                                   | Contents                                                                                                                         |
| ------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `@nizar-repo/vitest-config/node`            | APIs, `packages/node/*`, `packages/SDK/*` | `node` environment; two projects, `unit` (`*.test.ts`) and `int` (`*.int.test.ts`)                                              |
| `@nizar-repo/vitest-config/browser`         | `packages/browser/*`, both apps       | `jsdom`, JSX compiled with the automatic runtime, `vitest.setup.ts` as setup file                                                |
| `@nizar-repo/vitest-config/setup-browser`   | the `vitest.setup.ts` of each browser workspace | registers the `@testing-library/jest-dom` matchers and unmounts rendered components after every test                  |

Both presets resolve bare imports (`models/acts`, `helpers/verify-jwt`) through the `"paths": { "*": ["./src/*"] }` catch-all of the tsconfig nearest to the importing file (`resolve.tsconfigPaths`), so a workspace needs no alias list. They also set `passWithNoTests` and v8 coverage (`text` and `lcov` reporters into `coverage/`).

## Use in a workspace

`vitest.config.mts` (`.mts`, because most workspaces are CommonJS packages and Vitest loads the file natively):

```ts
import { nodePreset } from "@nizar-repo/vitest-config/node";

export default nodePreset(); // or nodePreset({ test: { ... } }) to override
```

Browser workspaces also have `vitest.setup.ts`:

```ts
import "@nizar-repo/vitest-config/setup-browser";
```

and declare `vitest`, `@vitest/coverage-v8`, `vite`, `@nizar-repo/vitest-config`, and for browser code `jsdom` and the Testing Library packages as dev dependencies. The workspace `tsconfig.json` must include its test files and `vitest.setup.ts`, so that `tsc --noEmit` (the `typecheck` task) checks them.

Scripts: `test` (`vitest run`), `test:unit`, `test:int`, `test:coverage` (`vitest run --coverage`).

## Repository checks

This package also runs one repository-wide test, `envSecrets.test.ts` (part of `pnpm test`): it fails when any source file under `apps/` or `packages/` (tests, `node_modules` and build output excluded), or any `.env.example` there, references an environment variable whose name starts with `NEXT_PUBLIC_` or `VITE_` and contains `SECRET`, `KEY`, `TOKEN` or `PASSWORD`. Next and Vite put such variables into browser bundles. It also checks that the client reads its JWT secret in a `server-only` module.

## Writing tests

Node unit test (`packages/node/shared-types/validation.test.ts`):

```ts
import { describe, expect, it } from "vitest";

import { validatePaginationQuery } from "./validation";

describe("validatePaginationQuery", () => {
  it("rejects a limit above the maximum", () => {
    expect(validatePaginationQuery({ limit: 101 }).isValid).toBe(false);
  });
});
```

React component (`packages/browser/ui/src/components/Button/index.test.tsx`):

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import Button from "./index";

it("reports clicks", async () => {
  const onClick = vi.fn();
  render(<Button onClick={onClick}>Save</Button>);
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(onClick).toHaveBeenCalledOnce();
});
```

App helper, importing by the bare path the app itself uses (`apps/dashboard/src/helpers/omitUnchangedFormFields.test.ts`):

```ts
import { expect, it, vi } from "vitest";

import { omitUnchangedFormFields } from "helpers/omitUnchangedFormFields";

it("submits only dirty fields", () => {
  const onSubmit = vi.fn();
  omitUnchangedFormFields({ phone: true }, onSubmit)({ name: "A", phone: "1" });
  expect(onSubmit).toHaveBeenCalledWith({ phone: "1" });
});
```

API integration test with the database helper: see [packages/node/test-utils/README.md](../../node/test-utils/README.md).
