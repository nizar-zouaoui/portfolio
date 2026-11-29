// Settings shared by the `node` and `browser` presets.
/**
 * Test files are colocated with the code: `*.test.ts(x)` (unit, no database)
 * and `*.int.test.ts` (needs the test database, see `pnpm test:db:up`).
 */
export const testFiles = {
  include: ["**/*.test.{ts,tsx}"],
  exclude: ["**/node_modules/**", "**/dist/**", "**/build/**", "**/.next/**"],
};

/** @satisfies {import("vitest/config").ViteUserConfig} */
export const base = {
  resolve: {
    // Bare imports such as "models/acts" or "helpers/verify-jwt" resolve
    // through the "paths" catch-all of the tsconfig nearest to the importing
    // file, exactly as tsc, tsx, Vite and Next resolve them. Nothing to list
    // per workspace.
    tsconfigPaths: true,
  },
  test: {
    // A workspace with no tests yet is not a failure.
    passWithNoTests: true,
    // Tests must import what they use (`import { it } from "vitest"`).
    globals: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      reportsDirectory: "coverage",
      exclude: [
        "coverage/**",
        "**/*.test.{ts,tsx}",
        "**/*.d.ts",
        "**/*.config.{ts,mts,js,mjs}",
        "vitest.setup.ts",
        "**/build/**",
        "**/dist/**",
        "**/.next/**",
      ],
    },
  },
};
