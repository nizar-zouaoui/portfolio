// Preset for packages/browser/* and both apps: jsdom, React Testing Library,
// jest-dom matchers and automatic cleanup (registered by `vitest.setup.ts`
// of the workspace, which imports ./setup-browser).
//
//   import { browserPreset } from "@nizar-repo/vitest-config/browser";
//   export default browserPreset();
import { defineConfig, mergeConfig, type ViteUserConfig } from "vitest/config";

import { base, testFiles } from "./base.js";

export const browserPreset = (overrides: ViteUserConfig = {}) =>
  defineConfig(
    mergeConfig(
      mergeConfig(base, {
        // The shared tsconfigs say "jsx": "preserve" (Next and Vite compile
        // JSX themselves); tests need it compiled with the automatic runtime.
        oxc: { jsx: { runtime: "automatic" } },
        test: {
          environment: "jsdom",
          ...testFiles,
          setupFiles: ["./vitest.setup.ts"],
        },
      }),
      overrides
    )
  );
