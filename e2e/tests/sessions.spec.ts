/**
 * Sessions (batch 3a), in real browsers. The test stack's access tokens live
 * one minute (ACCESS_TOKEN_LIFETIME_SECONDS in src/config.ts), so the tests
 * wait for them to expire:
 *
 * - a signed-in doctor keeps working after the access token expired, in the
 *   client (the proxy renews) and in the dashboard (it renews through
 *   /api/session before its calls), and two tabs that renew at the same
 *   moment both keep their session, also through the next expiry;
 * - "Sign out everywhere" in one browser ends the session of another browser
 *   at once for its refresh token, and the other browser is signed out
 *   within the access-token lifetime;
 * - an account still stored in the previous scheme (scrypt of the SHA-256
 *   digest the browser used to send) logs in with the password as typed and
 *   is moved to the current scheme.
 *
 * Every test makes its own accounts: signing out everywhere must not touch
 * the worker's doctor.
 */
import { BrowserContext, Page } from "@playwright/test";
import { createHash, randomBytes, scryptSync } from "node:crypto";

import { Api } from "./support/api";
import { newAccount, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { barSignIn, expectClinicDashboard, isLoginResponse, rowWith, searchList, signInThroughClient } from "./support/ui";
import { ACCESS_TOKEN_LIFETIME_SECONDS, apiUrl, FIRST_PRACTICE_ID } from "../src/config";
import { runCollection, withTestServer } from "../src/db";

/** Long enough for every access token issued before it to have expired. */
const PAST_EXPIRY_MS = (ACCESS_TOKEN_LIFETIME_SECONDS + 8) * 1000;

const cookie = async (context: BrowserContext, name: string) =>
  (await context.cookies()).find((entry) => entry.name === name);

const expectProfile = async (page: Page, email: string) => {
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { name: "Your profile" })).toBeVisible();
  await expect(page.getByRole("main").getByText(email, { exact: true })).toBeVisible();
};

test("a signed-in doctor keeps working after the access token expired, and two tabs renewing at once both keep the session", async ({
  context,
  page,
  admin,
  signIn,
}) => {
  test.setTimeout(5 * 60_000);
  const account = newAccount("expiry");
  const actName = `Expiry check ${uniqueWord()}`;

  await test.step("set-up: a doctor in the first practice, and an act it can see", async () => {
    const anonymous = await Api.create();
    const { userId } = await anonymous.signUp(account);
    await anonymous.dispose();
    await admin.assignRole(userId, "DOCTOR");
    await admin.setPractice(userId, FIRST_PRACTICE_ID);
    await admin.createAct({
      name: actName,
      description: "An act that shows the session still works.",
      price: 10,
    });
  });

  await signIn(account);
  await page.goto("/dashboard/acts");
  await expectClinicDashboard(page);
  const firstAccess = (await cookie(context, "__Host-AUTH_SESSION"))!.value;
  const firstRefresh = (await cookie(context, "__Host-AUTH_REFRESH"))!.value;

  await test.step("the refresh token is in an httpOnly, Secure, SameSite=Lax cookie no script can read", async () => {
    expect(await cookie(context, "__Host-AUTH_REFRESH")).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
    });
    expect(await page.evaluate(() => document.cookie)).not.toContain("__Host-AUTH_REFRESH");
    expect(await page.evaluate(() => document.cookie)).not.toContain(firstRefresh);
    expect(await page.content()).not.toContain(firstRefresh);
  });

  await page.waitForTimeout(PAST_EXPIRY_MS);

  const second = await context.newPage();
  await test.step("after the expiry, two tabs open at the same moment: both renew and both are signed in", async () => {
    await Promise.all([page.goto("/profile"), second.goto("/profile")]);
    await expectProfile(page, account.email);
    await expectProfile(second, account.email);
    expect((await cookie(context, "__Host-AUTH_SESSION"))!.value).not.toBe(firstAccess);
    expect((await cookie(context, "__Host-AUTH_REFRESH"))!.value).not.toBe(firstRefresh);
  });

  await test.step("the dashboard keeps working in the second tab", async () => {
    await second.goto("/dashboard/acts");
    await expectClinicDashboard(second);
    await searchList(second, actName);
    await expect(rowWith(second, actName)).toBeVisible();
  });

  await page.waitForTimeout(PAST_EXPIRY_MS);

  await test.step("after the next expiry, a page load and a dashboard call renew at the same moment and both work", async () => {
    const word = actName.split(" ").at(-1)!;
    await Promise.all([page.reload(), searchList(second, word)]);
    await expectProfile(page, account.email);
    await expect(rowWith(second, actName)).toBeVisible();
  });

  await test.step("the session is still alive afterwards (no renewal looked like a copied token)", async () => {
    // Each load renews through PUT /api/session with the refresh cookie.
    await Promise.all([second.reload(), page.reload()]);
    await expectClinicDashboard(second);
    await expectProfile(page, account.email);
  });
});

test("Sign out everywhere in one browser signs the other browser out within the access-token lifetime", async ({
  newContext,
  signIn,
}) => {
  test.setTimeout(3 * 60_000);
  const account = newAccount("everywhere");
  const anonymous = await Api.create();
  await anonymous.signUp(account);

  const first = await newContext();
  const second = await newContext();
  await signIn(account, first.context);
  await signIn(account, second.context);
  await first.page.goto("/profile");
  await expectProfile(first.page, account.email);
  const firstRefresh = (await cookie(first.context, "__Host-AUTH_REFRESH"))!.value;

  await test.step("the second browser signs out everywhere from its profile page", async () => {
    await second.page.goto("/profile");
    await expectProfile(second.page, account.email);
    await second.page.getByRole("button", { name: "Sign out everywhere" }).click();
    // It asks first; the dialog's own button confirms.
    const question = second.page.getByRole("alertdialog", { name: "Sign out everywhere?" });
    await question.getByRole("button", { name: "Sign out everywhere" }).click();
    await expect(second.page).toHaveURL(/\/$/);
    await expect(barSignIn(second.page)).toBeVisible();
    expect(await cookie(second.context, "__Host-AUTH_REFRESH")).toBeUndefined();
  });
  const signedOutAt = Date.now();

  await test.step("the first browser's refresh token is useless at once", async () => {
    const response = await anonymous.post("/auth/auth/refresh", { refreshToken: firstRefresh });
    expect(response.status()).toBe(401);
  });

  await test.step("once its access token has expired, the first browser is sent to the login page", async () => {
    await first.page.waitForTimeout(Math.max(0, signedOutAt + PAST_EXPIRY_MS - Date.now()));
    await first.page.goto("/profile");
    await expect(first.page).toHaveURL(/\/login\?next=%2Fprofile$/);
    await expect(first.page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    expect(await cookie(first.context, "__Host-AUTH_REFRESH")).toBeUndefined();
  });
  await anonymous.dispose();
});

/** The previous stored form: scrypt of the SHA-256 hex digest of the typed password. */
const previousScheme = (typed: string) => {
  const digest = createHash("sha256").update(typed).digest("hex");
  const salt = randomBytes(16);
  const hash = scryptSync(digest, salt, 64, {
    N: 16384,
    r: 8,
    p: 5,
    maxmem: 256 * 16384 * 8 + 1024 * 1024,
  });
  return `scrypt$N=16384,r=8,p=5$${salt.toString("base64")}$${hash.toString("base64")}`;
};

test("an account stored in the previous scheme logs in with its typed password and is moved to the current one", async ({
  page,
}) => {
  const account = newAccount("scheme");
  const api = await Api.create();
  await api.signUp(account);
  const stored = () =>
    withTestServer(async (connection) =>
      String(
        (await runCollection(connection, "auth", "auths").findOne({ email: account.email }))?.password
      )
    );
  const previous = previousScheme(account.password);
  await withTestServer((connection) =>
    runCollection(connection, "auth", "auths").updateOne(
      { email: account.email },
      { $set: { password: previous } }
    )
  );
  expect(await stored()).toBe(previous);

  const login = page.waitForResponse(isLoginResponse);
  await signInThroughClient(page, account.email, account.password);
  const response = await login;
  expect(response.status()).toBe(200);
  // The browser sent the password as typed.
  expect(response.request().postDataJSON()).toMatchObject({ password: account.password });
  await expect(page).toHaveURL(/\/$/);
  await expect(barSignIn(page)).toHaveCount(0);

  const moved = await stored();
  expect(moved).toMatch(/^scrypt-typed\$N=16384,r=8,p=5\$/);
  // Moved once: another login leaves it as it is.
  await api.login(account.email, account.password);
  expect(await stored()).toBe(moved);
  expect(new URL(apiUrl()).protocol).toBe("https:");
  await api.dispose();
});
