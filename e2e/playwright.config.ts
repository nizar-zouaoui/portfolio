import { defineConfig, devices } from "@playwright/test";

import { gatewayOrigin } from "./src/config";

const isCI = Boolean(process.env.CI);

/**
 * Browser: an installed browser channel locally (no browser download on the
 * developer's machine), Playwright's own Chromium in CI, where the workflow
 * installs it. E2E_BROWSER_CHANNEL overrides the choice: a channel name such
 * as "msedge" or "chrome", or "chromium" for Playwright's managed Chromium.
 */
const requestedChannel =
  process.env.E2E_BROWSER_CHANNEL ??
  (isCI ? "chromium" : process.platform === "win32" ? "msedge" : "chromium");
const channel = requestedChannel === "chromium" ? undefined : requestedChannel;
const device = channel === "msedge" ? devices["Desktop Edge"] : devices["Desktop Chrome"];

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./src/global-setup.ts",
  globalTeardown: "./src/global-teardown.ts",
  // The suite shares one stack and one set of databases, so every test makes
  // its own uniquely named data and tests run in parallel, also within a file.
  fullyParallel: true,
  forbidOnly: isCI,
  // Locally, one retry: on Windows, Docker Desktop occasionally drops the
  // gateway's TCP connection to the Next dev server (Nginx: "upstream timed out
  // while connecting to upstream", also in the development gateway's own logs),
  // about 1 in 600 connections. A retried test is reported as "flaky". In CI
  // (Linux, no Docker Desktop) a failure is a failure.
  retries: isCI ? 0 : 1,
  // Five development servers (Next and Vite compile on request) are the
  // bottleneck, not the tests: more workers made page loads time out.
  workers: Number(process.env.E2E_WORKERS ?? (isCI ? 2 : 4)),
  timeout: 60_000,
  expect: { timeout: 10_000 },
  outputDir: "./test-results",
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "./playwright-report" }],
    ["./src/report-on-failure.ts"],
  ],
  use: {
    // Set by global set-up for the workers (see ensureGateway in src/stack.ts).
    baseURL: gatewayOrigin(),
    // The gateway serves the committed self-signed development certificate.
    ignoreHTTPSErrors: true,
    // The clinic's time zone (Tunisia), so dates render the same on every machine.
    timezoneId: "Africa/Tunis",
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    {
      // Runs alone and first, on the still empty databases: the empty lists.
      name: "empty-database",
      testMatch: /empty-database\.spec\.ts/,
      fullyParallel: false,
      use: { ...device, channel },
    },
    {
      name: "features",
      testIgnore: /empty-database\.spec\.ts/,
      dependencies: ["empty-database"],
      use: { ...device, channel },
    },
  ],
});
