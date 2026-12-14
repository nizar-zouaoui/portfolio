/**
 * Password reset (email step 3), with real emails read from the test mail
 * catcher: "Forgot your password?" on the sign-in form, the email, the link
 * (its token taken off the address bar, nothing sent before the form), a
 * new password; the old password is refused and the new one signs in; the
 * link works once; the password-changed notice arrives. An unknown address
 * gets the same message and no email.
 *
 * Another browser that was signed in: the reset ends its session at once on
 * the server, so its refresh token is refused straight away. Its access
 * token, already issued, keeps working until it expires (one minute in the
 * test stack, 15 minutes by default): access tokens are not looked up per
 * request (batch 3a's design). The spec checks the refresh token at once
 * and then, instead of waiting for the expiry, removes that browser's
 * access token cookie, as its expiry would, and sees it sent to the login
 * page.
 *
 * Every test uses addresses of its own and reads only their mail.
 */
import { BrowserContext, Page, Response } from "@playwright/test";

import { Api } from "./support/api";
import { newAccount } from "./support/data";
import { expect, test } from "./support/fixtures";
import { messagesTo, resetPasswordPath, waitForMessage } from "./support/mail";
import { barSignIn, signInThroughClient } from "./support/ui";

const RESET_SUBJECT = /Reset your Dentini password/;
const FORGOT_MESSAGE = "If an account uses this address, a link to reset its password is on its way.";

const cookie = async (context: BrowserContext, name: string) =>
  (await context.cookies()).find((entry) => entry.name === name);

const isResetRequest = (response: Response) =>
  response.url().endsWith("/api/password/reset") && response.request().method() === "POST";

/** The forgot-password page, from the sign-in form's link. */
const askForLink = async (page: Page, email: string) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await page.getByRole("button", { name: "Send me a reset link" }).click();
  await expect(page.getByText(FORGOT_MESSAGE)).toBeVisible();
};

/**
 * Opens the reset link in `page` and sets `password`: the token leaves the
 * address bar and nothing is sent before the form is submitted (checked
 * here). Resolves with the one request's answer.
 */
const resetThroughLink = async (page: Page, linkPath: string, password: string) => {
  const sentEarly: string[] = [];
  const watch = (response: Response) => {
    if (isResetRequest(response)) sentEarly.push(response.url());
  };
  page.on("response", watch);
  await page.goto(linkPath);
  await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  expect(new URL(page.url()).hash, "the token left the address bar").toBe("");
  await page.getByLabel(/^New password/).fill(password);
  await page.getByLabel(/^Repeat new password/).fill(password);
  page.off("response", watch);
  expect(sentEarly, "nothing is sent before the form is submitted").toEqual([]);
  const answer = page.waitForResponse(isResetRequest);
  await page.getByRole("button", { name: "Set new password" }).click();
  return answer;
};

test("forgot password: the email, a new password, every other browser signed out, and the link works once", async ({
  page,
  newContext,
  signIn,
  consoleErrors,
}) => {
  test.setTimeout(3 * 60_000);
  // The second use of the link is refused with a 400, which the browser logs.
  consoleErrors.allow(/status of 400/);
  const account = newAccount("reset");
  const newPassword = `New-${account.password}`;
  const anonymous = await Api.create();
  await anonymous.signUp(account);

  const other = await newContext();
  await signIn(account, other.context);
  await other.page.goto("/profile");
  await expect(other.page.getByRole("heading", { name: "Your profile" })).toBeVisible();
  const otherRefresh = (await cookie(other.context, "__Host-AUTH_REFRESH"))!.value;

  await test.step("the sign-in form leads to the forgot-password page, which answers with the one message", async () => {
    await askForLink(page, account.email);
  });

  const message = await test.step("the reset email arrives, with the link in its fragment", async () => {
    const email = await waitForMessage(account.email, { subject: RESET_SUBJECT });
    expect(email.Text).toMatch(/works once, for 30 minutes/);
    expect(email.Text).toMatch(/you can ignore this email: your password stays as it is/);
    expect(email.Text).not.toMatch(/[?&]token=/);
    return email;
  });
  const linkPath = resetPasswordPath(message);

  await test.step("the link opens the reset page, which sends nothing until the new password is submitted", async () => {
    const answer = await resetThroughLink(page, linkPath, newPassword);
    expect(answer.status()).toBe(200);
    // The token went in the body, never in the address.
    expect(answer.request().url()).not.toContain("token");
    await expect(page.getByRole("heading", { name: "Your password has been changed" })).toBeVisible();
    const headers = await (await page.request.get("/reset-password")).headers();
    expect(headers["referrer-policy"]).toBe("no-referrer");
  });

  await test.step("the old password is refused, the new one signs in", async () => {
    const old = await anonymous.post("/auth/auth/classic/login", { email: account.email, password: account.password });
    expect(old.status()).toBe(401);
    await page.getByRole("status").getByRole("link", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await signInThroughClient(page, account.email, newPassword);
    await expect(page).toHaveURL(/\/$/);
    await expect(barSignIn(page)).toHaveCount(0);
  });

  await test.step("the other browser's session ended: its refresh token is refused at once", async () => {
    const response = await anonymous.post("/auth/auth/refresh", { refreshToken: otherRefresh });
    expect(response.status()).toBe(401);
  });

  await test.step("once its access token is gone (as at its expiry), the other browser is sent to the login page", async () => {
    await other.context.clearCookies({ name: "__Host-AUTH_SESSION" });
    await other.page.goto("/profile");
    await expect(other.page).toHaveURL(/\/login\?next=%2Fprofile$/);
    expect(await cookie(other.context, "__Host-AUTH_REFRESH")).toBeUndefined();
  });

  await test.step("the link works once", async () => {
    const again = await newContext();
    const answer = await resetThroughLink(again.page, linkPath, `Again-${newPassword}`);
    expect(answer.status()).toBe(400);
    await expect(again.page.getByRole("heading", { name: "This link did not work" })).toBeVisible();
    await expect(again.page.getByText(/This link does not work any more/)).toBeVisible();
    await expect(again.page.getByRole("link", { name: "Ask for a new link" })).toHaveAttribute("href", "/forgot-password");
    const stillNew = await anonymous.post("/auth/auth/classic/login", { email: account.email, password: newPassword });
    expect(stillNew.status()).toBe(200);
  });

  await test.step("the password-changed notice arrives, with no token", async () => {
    const notice = await waitForMessage(account.email, { subject: /password was changed/ });
    expect(notice.Text).toMatch(/every device that was signed in to it was signed out/);
    expect(notice.Text).toMatch(/\/forgot-password/);
    expect(notice.Text).not.toMatch(/token/i);
  });
  await anonymous.dispose();
});

test("an unknown address gets the same message as a known one, and no email", async ({ page }) => {
  const account = newAccount("reset-known");
  const unknown = newAccount("reset-unknown").email;
  const anonymous = await Api.create();
  await anonymous.signUp(account);
  await anonymous.dispose();

  await askForLink(page, account.email);
  await waitForMessage(account.email, { subject: RESET_SUBJECT });

  await askForLink(page, unknown);
  // Longer than the known address's email took (the worker is woken at once
  // and polls every 2 seconds in the test stack).
  await page.waitForTimeout(6_000);
  expect(await messagesTo(unknown)).toEqual([]);
});
