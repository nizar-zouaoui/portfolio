import { nodePreset } from "@nizar-repo/vitest-config/node";

export default nodePreset({
  test: {
    // Test JWT secret; never reads .env.
    setupFiles: ["./src/test/setup.ts"],
    // Test helpers are not application code.
    coverage: { exclude: ["src/test/**"] },
  },
});
