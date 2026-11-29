import { nodePreset } from "@nizar-repo/vitest-config/node";

export default nodePreset({
  test: {
    // Test JWT secret and the medical-histories SDK stub (no network); never
    // reads .env.
    setupFiles: ["./src/test/setup.ts"],
    // Test helpers are not application code.
    coverage: { exclude: ["src/test/**"] },
  },
});
