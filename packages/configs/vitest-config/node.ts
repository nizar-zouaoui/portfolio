// Preset for the APIs, packages/node/* and packages/SDK/*.
//
//   import { nodePreset } from "@nizar-repo/vitest-config/node";
//   export default nodePreset();
//
// Two projects share one configuration: `unit` (*.test.ts, no database) and
// `int` (*.int.test.ts, needs the test database). `vitest run` runs both;
// `vitest run --project unit` or `--project int` runs one.
import { defineConfig, mergeConfig, type ViteUserConfig } from "vitest/config";

import { base, testFiles } from "./base.js";

const integration = "**/*.int.test.ts";
const { include, exclude } = testFiles;

export const nodePreset = (overrides: ViteUserConfig = {}) =>
  defineConfig(
    mergeConfig(
      mergeConfig(base, {
        test: {
          environment: "node",
          projects: [
            {
              extends: true,
              test: {
                name: "unit",
                include,
                exclude: [...exclude, integration],
              },
            },
            {
              extends: true,
              test: { name: "int", include: [integration] },
            },
          ],
        },
      }),
      overrides
    )
  );
