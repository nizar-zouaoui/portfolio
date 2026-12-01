import { nodePreset } from "@nizar-repo/vitest-config/node";

export default nodePreset({
  test: {
    // Test JWT secret for the service tokens; never reads .env.
    setupFiles: ["./test-setup.ts"],
    coverage: { exclude: ["test-setup.ts"] },
  },
});
