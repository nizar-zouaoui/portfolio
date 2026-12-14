/**
 * Password storage (D11, batch 3a): the browsers send the password as typed.
 * An account whose stored password is still the oldest form, the bare
 * SHA-256 digest the browser used to send, signs in through the dashboard
 * with the password as typed and is moved to the current scheme (scrypt of
 * the typed password). The other older form, scrypt of that digest, is
 * covered by sessions.spec.ts through the client.
 */
import { Api, passwordDigest } from "./support/api";
import { newAccount } from "./support/data";
import { expect, test } from "./support/fixtures";
import { signInThroughDashboard } from "./support/ui";
import { runCollection, withTestServer } from "../src/db";

test("a legacy SHA-256 digest signs in with the typed password and is replaced by the current scheme", async ({
  page,
}) => {
  const account = newAccount("legacy");
  const api = await Api.create();
  await api.signUp(account);

  // Set-up with no UI or API: store the password the way accounts made
  // before D11 have it, the bare hex digest the browser used to send.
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
  await expect(page.getByRole("main").getByText(account.email, { exact: true })).toBeVisible();

  const upgraded = await stored();
  expect(upgraded).toMatch(/^scrypt-typed\$N=16384,r=8,p=5\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
  expect(upgraded).not.toContain(legacy);

  // The same password still works against the new hash; the digest does not.
  await expect(api.login(account.email, account.password)).resolves.toBeTruthy();
  const digestLogin = await api.post("/auth/auth/classic/login", {
    email: account.email,
    password: legacy,
  });
  expect(digestLogin.status()).toBe(401);
  await api.dispose();
});
