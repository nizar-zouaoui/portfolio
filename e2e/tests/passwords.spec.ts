/**
 * Password storage (D11): an account whose stored password is still a legacy
 * SHA-256 digest signs in through the UI and is upgraded to scrypt.
 */
import { Api, passwordDigest } from "./support/api";
import { newAccount } from "./support/data";
import { expect, test } from "./support/fixtures";
import { signInThroughDashboard } from "./support/ui";
import { runCollection, withTestServer } from "../src/db";

test("a legacy SHA-256 password signs in and is replaced by a scrypt hash", async ({ page }) => {
  const account = newAccount("legacy");
  const api = await Api.create();
  await api.signUp(account);

  // Set-up with no UI or API: store the password the way accounts made
  // before D11 have it, the bare hex digest the browser sends.
  const legacy = passwordDigest(account.password);
  const stored = () =>
    withTestServer(async (connection) => {
      const auth = await runCollection(connection, "auth", "auths").findOne({ email: account.email });
      return String(auth?.password);
    });
  await withTestServer((connection) =>
    runCollection(connection, "auth", "auths").updateOne(
      { email: account.email },
      { $set: { password: legacy } }
    )
  );
  expect(await stored()).toBe(legacy);

  await signInThroughDashboard(page, account.email, account.password);
  await expect(page.getByRole("heading", { name: "Waiting for access" })).toBeVisible();
  await expect(page.getByTestId("awaiting-access-email")).toHaveText(account.email);

  const upgraded = await stored();
  expect(upgraded).toMatch(/^scrypt\$N=16384,r=8,p=5\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
  expect(upgraded).not.toContain(legacy);

  // The same password still works against the new hash.
  await expect(api.login(account.email, account.password)).resolves.toBeTruthy();
  await api.dispose();
});
