/**
 * The suite's `test`: Playwright's, plus
 * - a guard on every page of the test that fails it on an uncaught page
 *   error or an unexpected console error,
 * - `admin`: the API as the seeded test administrator,
 * - `doctor`: an account with the DOCTOR role in the first practice (the
 *   seeded administrator's, so it sees what `admin` creates), made once per
 *   worker,
 * - `signIn`: puts a token's session into the browser context through the
 *   client's own session endpoint, so a test can start signed in,
 * - `newContext`: another browser context (another visitor), also guarded.
 */
import {
  BrowserContext,
  expect,
  Page,
  test as base,
} from "@playwright/test";

import { Api } from "./api";
import { Account, newAccount } from "./data";
import { FIRST_PRACTICE_ID, gatewayOrigin, TEST_ADMIN } from "../../src/config";

/**
 * Console errors every page may log, each with the reason it is harmless.
 * Errors a test provokes on purpose (a refused login answers 401, which the
 * browser logs) are allowed by that test with `consoleErrors.allow`.
 *
 * Empty: no page the suite visits logs a console error of its own. (React
 * Router's development warnings, such as "No HydrateFallback element", are
 * console warnings, which this guard does not fail on.)
 */
const ALLOWED_CONSOLE_ERRORS: { pattern: RegExp; reason: string }[] = [];

type ConsoleErrors = {
  /** Allows console errors matching `pattern` in this test only. */
  allow: (pattern: RegExp) => void;
};

export type Doctor = Account & { token: string; userId: string };

type TestFixtures = {
  problems: string[];
  consoleErrors: ConsoleErrors;
  signIn: (token: string, context?: BrowserContext) => Promise<void>;
  newContext: () => Promise<{ context: BrowserContext; page: Page }>;
  admin: Api;
};

type WorkerFixtures = {
  adminToken: string;
  doctor: Doctor;
};

const watch = (context: BrowserContext, problems: string[]) => {
  const watchPage = (page: Page) => {
    page.on("pageerror", (error) => problems.push(`uncaught page error: ${error.message} (at ${page.url()})`));
    page.on("console", (message) => {
      if (message.type() === "error")
        problems.push(`console error: ${message.text()} (at ${page.url()})`);
    });
  };
  context.pages().forEach(watchPage);
  context.on("page", watchPage);
};

/** Makes a token's session in a browser context, as the apps do after a login. */
export const createSession = async (context: BrowserContext, token: string) => {
  const response = await context.request.post(`${gatewayOrigin()}/api/session`, {
    data: { token },
  });
  expect(response.status()).toBe(200);
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  adminToken: [
    // eslint-disable-next-line no-empty-pattern -- Playwright fixture with no dependencies
    async ({}, use) => {
      const token = process.env.E2E_ADMIN_TOKEN;
      if (token) return use(token);
      const api = await Api.create();
      await use(await api.login(TEST_ADMIN.email, TEST_ADMIN.password));
      await api.dispose();
    },
    { scope: "worker" },
  ],

  doctor: [
    async ({ adminToken }, use) => {
      const account = newAccount("doctor");
      const anonymous = await Api.create();
      const admin = await Api.create(adminToken);
      const { userId } = await anonymous.signUp(account);
      await admin.assignRole(userId, "DOCTOR");
      // Clinical data belongs to a practice: without one the APIs answer 403.
      await admin.setPractice(userId, FIRST_PRACTICE_ID);
      const token = await anonymous.login(account.email, account.password);
      await Promise.all([anonymous.dispose(), admin.dispose()]);
      await use({ ...account, token, userId });
    },
    { scope: "worker" },
  ],

  admin: async ({ adminToken }, use) => {
    const api = await Api.create(adminToken);
    await use(api);
    await api.dispose();
  },

  // eslint-disable-next-line no-empty-pattern -- Playwright fixture with no dependencies
  problems: async ({}, use) => use([]),

  consoleErrors: [
    async ({ context, problems }, use) => {
      const allowed = ALLOWED_CONSOLE_ERRORS.map((entry) => entry.pattern);
      watch(context, problems);
      await use({ allow: (pattern) => allowed.push(pattern) });
      const unexpected = problems.filter((problem) => !allowed.some((p) => p.test(problem)));
      expect(unexpected, "uncaught page errors and unexpected console errors").toEqual([]);
    },
    { auto: true },
  ],

  signIn: async ({ context }, use) => {
    await use((token, target = context) => createSession(target, token));
  },

  newContext: async ({ browser, contextOptions, baseURL, problems }, use) => {
    const opened: BrowserContext[] = [];
    await use(async () => {
      const context = await browser.newContext({ ...contextOptions, baseURL, ignoreHTTPSErrors: true });
      opened.push(context);
      watch(context, problems);
      return { context, page: await context.newPage() };
    });
    await Promise.all(opened.map((context) => context.close()));
  },
});

export { expect };
