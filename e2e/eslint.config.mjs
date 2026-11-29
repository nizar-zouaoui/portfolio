import config from "@nizar-repo/eslint-config/node";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  // Playwright output and the stack's logs and run state (see README.md).
  globalIgnores(
    ["test-results/", "playwright-report/", ".stack/"],
    "@nizar-repo/e2e-ignores"
  ),
  config,
]);
