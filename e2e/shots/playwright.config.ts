import { defineConfig, devices } from "@playwright/test";

import { gatewayOrigin } from "../src/config";

/**
 * The screenshot tool's Playwright configuration (see README.md next to it).
 * Same browser choice, time zone and locale as the end-to-end suite; the
 * stack comes from the suite's own set-up and teardown (setup.ts and
 * teardown.ts wrap them). One worker, no retries: a screen that fails
 * fails the run.
 */
const requestedChannel =
  process.env.E2E_BROWSER_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium");
const channel = requestedChannel === "chromium" ? undefined : requestedChannel;
const device = channel === "msedge" ? devices["Desktop Edge"] : devices["Desktop Chrome"];

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.shots\.ts$/,
  globalSetup: "./setup.ts",
  globalTeardown: "./teardown.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90 * 60_000,
  outputDir: "../test-results/shots",
  reporter: [["list"]],
  use: {
    ...device,
    channel,
    baseURL: gatewayOrigin(),
    ignoreHTTPSErrors: true,
    timezoneId: "Africa/Tunis",
    locale: "en-US",
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
  },
});
