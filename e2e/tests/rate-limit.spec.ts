/**
 * The login rate limit (C11) as a user meets it: after 5 wrong passwords for
 * one account from one address, the next attempt is refused with "Too many
 * attempts", in both apps, and the right password is refused too while the
 * limit lasts.
 *
 * Cannot disturb the other tests: the account is made for this test only
 * (the per-email counter is per email and address), and the stack raises
 * the address-wide limits out of reach (appEnvironment in src/stack.ts).
 */
import { Api, passwordDigest } from "./support/api";
import { newAccount } from "./support/data";
import { expect, test } from "./support/fixtures";
import { fillLoginForm, toast } from "./support/ui";
import { LOGIN_LIMIT_PER_EMAIL } from "../src/config";

const LOGIN_PATH = "/api/v1/auth/auth/classic/login";

test("after 5 wrong passwords the next login is refused with Too many attempts, even with the right password", async ({
  page,
  consoleErrors,
}) => {
  // The browser logs every refused login (401, then 429).
  consoleErrors.allow(/status of 401/);
  consoleErrors.allow(/status of 429/);
  const account = newAccount("ratelimit");
  const api = await Api.create();
  await api.signUp(account);
  await api.dispose();

  const attempt = async (password: string) => {
    const response = page.waitForResponse((r) => r.url().endsWith("/auth/classic/login"));
    await fillLoginForm(page, account.email, password);
    await page.getByRole("button", { name: "Sign In" }).click();
    return response;
  };

  await page.goto("/login");
  await test.step(`${LOGIN_LIMIT_PER_EMAIL} wrong passwords are refused as wrong`, async () => {
    for (let i = 1; i <= LOGIN_LIMIT_PER_EMAIL; i++) {
      expect((await attempt(`Wrong-Password-${i}!`)).status(), `attempt ${i}`).toBe(401);
      await expect(toast(page, "Invalid email or password").first()).toBeVisible();
    }
  });

  await test.step("the next attempt shows the rate limit message", async () => {
    const response = await attempt("Wrong-Password-6!");
    expect(response.status()).toBe(429);
    const { message } = (await response.json()) as { message: string };
    expect(message).toMatch(/^Too many attempts\. Try again in \d+ minutes?\.$/);
    await expect(toast(page, message)).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Sign In" })).toBeEnabled();
  });

  await test.step("the dashboard login shows it too", async () => {
    await page.goto("/dashboard/login");
    const response = await attempt(account.password);
    expect(response.status()).toBe(429);
    await expect(toast(page, /Too many attempts/)).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard\/login$/);
  });

  await test.step("the API refuses the right password while the limit lasts", async () => {
    // From the page itself, so the request comes from the same address as
    // the attempts above, whatever address the gateway sees for the host.
    const answer = await page.evaluate(
      async ({ path, email, password }) => {
        const response = await fetch(path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        return {
          status: response.status,
          retryAfter: response.headers.get("retry-after"),
          body: (await response.json()) as { message?: string; accessToken?: string },
        };
      },
      { path: LOGIN_PATH, email: account.email, password: passwordDigest(account.password) }
    );
    expect(answer.status).toBe(429);
    expect(Number(answer.retryAfter)).toBeGreaterThan(0);
    expect(Number(answer.retryAfter)).toBeLessThanOrEqual(15 * 60);
    expect(answer.body.message).toMatch(/^Too many attempts/);
    expect(answer.body.accessToken).toBeUndefined();
  });
});
