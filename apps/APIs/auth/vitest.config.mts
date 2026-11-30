import { nodePreset } from "@nizar-repo/vitest-config/node";

export default nodePreset({
  test: {
    // Test JWT secret; never reads .env.
    setupFiles: ["./src/test/setup.ts"],
    // Login and sign-up tests run real scrypt hashes, several per test. On a
    // busy CI runner one of them can take longer than the default 5 s.
    testTimeout: 20_000,
    // Test helpers are not application code.
    coverage: { exclude: ["src/test/**"] },
  },
});
