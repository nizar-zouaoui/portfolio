/**
 * Password reset (email step 3): asking for a link (POST
 * /auth/password/forgot) and using it (POST /auth/password/reset).
 *
 * queueEmail is a recorder in every test file (test/setup.ts): the tests
 * read the token from what was queued, as the email would carry it. No
 * token or password of these tests is ever printed.
 */
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import {
  FORGOT_PASSWORD_MESSAGE,
  INVALID_RESET_LINK_MESSAGE,
  PASSWORD_RESET_DONE_MESSAGE,
} from "@nizar-repo/auth-types/security/passwordReset";
import { QueueEmailError } from "@nizar-repo/notifications-sdk";
import Auth from "models/auth";
import EmailToken from "models/emailTokens";
import Session from "models/sessions";
import User from "models/users";
import mongoose from "mongoose";
import { createHash } from "node:crypto";
import { setImmediate as setImmediatePromise } from "node:timers/promises";
import * as emailLinksServices from "services/emailLinks";
import * as passwordResetServices from "services/passwordReset";
import {
  app,
  BASE,
  confirmAccount,
  createAccount,
  createUser,
  latestLinkToken,
  queuedEmails,
  queueEmailMock,
  refreshWith,
  request,
  sessionFor,
  unique,
  uniqueAddress,
  useTestDatabase,
  waitForQueued,
} from "test/helpers";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  counterKey,
  currentCount,
  failedLoginsGroup,
  loginLimits,
  passwordForgotLimits,
} from "helpers/rateLimit";

useTestDatabase();

const { USER } = DEFAULT_ROLES_NAMES;
const FORGOT = `${BASE}/auth/password/forgot`;
const RESET = `${BASE}/auth/password/reset`;
const LOGIN = `${BASE}/auth/classic/login`;
const CONFIRM = `${BASE}/auth/email/confirm`;
const MINUTE = 60_000;
const RESET_TEMPLATE = "password-reset";
const CHANGED_TEMPLATE = "password-changed";

const savedEnv = { ...process.env };
afterEach(() => {
  process.env = { ...savedEnv };
  queueEmailMock().mockClear();
  vi.restoreAllMocks();
});

const forgot = (email: unknown, address = uniqueAddress()) =>
  request(app).post(FORGOT).set("X-Forwarded-For", address).send({ email });

const reset = (token: unknown, password: unknown, address = uniqueAddress()) =>
  request(app).post(RESET).set("X-Forwarded-For", address).send({ token, password });

const login = (email: string, password: string, address = uniqueAddress()) =>
  request(app).post(LOGIN).set("X-Forwarded-For", address).send({ email, password });

/** Five wrong passwords for `email` from `address`: the per-email login limit (5) is reached. */
const lockOut = async (email: string, address: string) => {
  for (let i = 0; i < 5; i += 1) expect((await login(email, `wrong-${i}`, address)).status).toBe(401);
};

/** A new password that follows the rules (never a real one). */
const newPassword = () => `New-${unique()}-pw1!`;

/** Asks for a link for the account and answers its token, as the email carries it. */
const resetToken = async (userId: string, email: string, count = 1) => {
  expect((await forgot(email)).status).toBe(202);
  await waitForQueued(userId, RESET_TEMPLATE, count);
  return latestLinkToken(userId, RESET_TEMPLATE);
};

/** Lets background work of a request run (a queued email that should not come). */
const settle = () => new Promise((resolve) => setTimeout(resolve, 300));

/** Every document of every collection of this file's database, as text. */
const wholeDatabase = async () => {
  const db = mongoose.connection.db!;
  const texts: string[] = [];
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray())
    texts.push(JSON.stringify(await db.collection(name).find({}).toArray()));
  return texts.join("\n");
};

describe("POST /auth/password/forgot", () => {
  it("answers 202 with the one message and queues a 30-minute link for the account's address", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();

    const response = await forgot(account.email);

    expect(response.status).toBe(202);
    expect(response.body).toEqual({ message: FORGOT_PASSWORD_MESSAGE });
    const [email] = await waitForQueued(userId, RESET_TEMPLATE);
    const record = await EmailToken.findOne({ userId, purpose: "password-reset" }).lean();
    expect(email.to).toEqual({ userId });
    expect(email.idempotencyKey).toBe(`password-reset:${record!._id.toString()}`);
    expect(email.notAfter).toBe(record!.expiresAt.toISOString());
    expect(Object.keys(email.data).sort()).toEqual(["token", "validMinutes"]);
    expect(email.data.validMinutes).toBe(30);
    expect(record!.email).toBe(account.email);
    expect(record!.expiresAt.getTime() - record!.createdAt.getTime()).toBe(30 * MINUTE);
  });

  it("stores only the SHA-256 of a 32-byte token", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const token = await resetToken(userId, account.email);

    const record = await EmailToken.findOne({ userId, purpose: "password-reset" }).lean();

    expect(Buffer.from(token, "base64url")).toHaveLength(32);
    expect(record!.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
    expect(await wholeDatabase()).not.toContain(token);
  });

  it("answers an unknown address exactly the same, and queues and stores nothing", async () => {
    const account = await createAccount();
    const unknown = `nobody-${unique()}@example.test`;
    const tokensBefore = await EmailToken.countDocuments({});

    const known = await forgot(account.email);
    const missing = await forgot(unknown);
    await settle();

    expect(missing.status).toBe(known.status);
    expect(missing.body).toEqual(known.body);
    expect(Object.keys(missing.headers).sort()).toEqual(Object.keys(known.headers).sort());
    expect(queueEmailMock().mock.calls.filter(([, body]) => body.template === RESET_TEMPLATE)).toHaveLength(1);
    expect(await EmailToken.countDocuments({})).toBe(tokensBefore + 1);
  });

  it("finds the account whatever the capitalisation of the address", async () => {
    const account = await createAccount();

    await forgot(`  ${account.email.toUpperCase()} `);

    await waitForQueued(account.user._id.toString(), RESET_TEMPLATE);
  });

  it("refuses an address that cannot be one with 422", async () => {
    for (const email of [undefined, "", "not-an-email", 42])
      expect((await forgot(email)).status).toBe(422);
  });

  it("does not wait for the link to be issued or queued (a notifications API that never answers)", async () => {
    const account = await createAccount();
    queueEmailMock().mockImplementationOnce(() => new Promise(() => undefined));
    const started = Date.now();

    expect((await forgot(account.email)).status).toBe(202);
    expect(Date.now() - started).toBeLessThan(4_000);
  });

  it("hands the issuing of the link to the next turn of the event loop: nothing of it has run when the request returns", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const deferred: (() => void)[] = [];
    // A real handle for the stand-in to answer, cleared before it can run.
    const handle = setImmediate(() => undefined);
    clearImmediate(handle);
    const standIn: typeof setImmediate = Object.assign(
      (callback: () => void) => {
        deferred.push(callback);
        return handle;
      },
      { __promisify__: setImmediatePromise }
    );
    vi.spyOn(globalThis, "setImmediate").mockImplementation(standIn);

    await passwordResetServices.requestPasswordReset(account.email);
    await settle();

    expect(deferred).toHaveLength(1);
    expect(await EmailToken.countDocuments({ userId, purpose: "password-reset" })).toBe(0);
    expect(queuedEmails(userId)).toHaveLength(0);

    vi.restoreAllMocks();
    deferred[0]();
    await waitForQueued(userId, RESET_TEMPLATE);
    expect(await EmailToken.countDocuments({ userId, purpose: "password-reset" })).toBe(1);
  });

  it("counts an address the same whether it has an account or not", async () => {
    const account = await createAccount();
    const unknown = `nobody-${unique()}@example.test`;
    const limits = passwordForgotLimits();

    await forgot(account.email);
    await forgot(unknown);

    expect(await currentCount(counterKey(limits.perEmail, account.email))).toBe(1);
    expect(await currentCount(counterKey(limits.perEmail, unknown))).toBe(1);
  });

  it("past 3 an hour for one address (from any network address): the same 202 and nothing sent", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const unknown = `nobody-${unique()}@example.test`;

    const answers = [];
    for (let i = 0; i < 4; i += 1) answers.push(await forgot(account.email, uniqueAddress()));
    for (let i = 0; i < 4; i += 1) answers.push(await forgot(unknown, uniqueAddress()));
    await settle();

    for (const answer of answers) {
      expect(answer.status).toBe(202);
      expect(answer.body).toEqual({ message: FORGOT_PASSWORD_MESSAGE });
      expect(answer.headers["retry-after"]).toBeUndefined();
    }
    expect(queuedEmails(userId, RESET_TEMPLATE)).toHaveLength(3);
    expect(await EmailToken.countDocuments({ userId, purpose: "password-reset" })).toBe(3);
  });

  it("past the network address's limit: 429 with Retry-After for every address alike", async () => {
    process.env.RATE_LIMIT_PASSWORD_FORGOT_PER_ADDRESS = "2";
    const account = await createAccount();
    const address = uniqueAddress();

    await forgot(`a-${unique()}@example.test`, address);
    await forgot(`b-${unique()}@example.test`, address);
    const known = await forgot(account.email, address);
    const unknown = await forgot(`c-${unique()}@example.test`, address);
    await settle();

    for (const refused of [known, unknown]) {
      expect(refused.status).toBe(429);
      expect(Number(refused.headers["retry-after"])).toBeGreaterThan(0);
    }
    expect(known.body.message).toBe(unknown.body.message);
    expect(queuedEmails(account.user._id.toString(), RESET_TEMPLATE)).toHaveLength(0);
  });

  it("sends a link to an account an administrator created, which has no password yet", async () => {
    const user = await createUser(USER);

    await forgot(user.email);

    await waitForQueued(user._id.toString(), RESET_TEMPLATE);
  });

  it("succeeds when the notifications API refuses, and logs neither the address nor the account", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    queueEmailMock().mockRejectedValueOnce(new QueueEmailError(503, "down"));
    const output = vi.spyOn(process.stdout, "write");

    expect((await forgot(account.email)).status).toBe(202);
    await waitForQueued(userId, RESET_TEMPLATE);
    await settle();

    const printed = output.mock.calls.map(([chunk]) => String(chunk)).join("");
    expect(printed).toContain("could not be queued");
    expect(printed).not.toContain(account.email);
    expect(printed).not.toContain(userId);
  });
});

describe("POST /auth/password/reset", () => {
  it("sets the new password: the old one stops working, the new one signs in, nobody is signed in by it", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const token = await resetToken(userId, account.email);
    const password = newPassword();

    const response = await reset(token, password);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ message: PASSWORD_RESET_DONE_MESSAGE });
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toMatch(/accessToken|refreshToken/);
    expect((await login(account.email, account.password)).status).toBe(401);
    expect((await login(account.email, password)).status).toBe(200);
    const auth = await Auth.findOne({ userId }).lean();
    expect(auth!.password).toMatch(/^scrypt-typed\$/);
    expect(await wholeDatabase()).not.toContain(password);
  });

  it("ends every session of the account at once: their refresh tokens are refused", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const first = await sessionFor(userId);
    const second = await sessionFor(userId);
    const other = await createAccount();
    const otherSession = await sessionFor(other.user._id.toString());
    const token = await resetToken(userId, account.email);

    expect((await reset(token, newPassword())).status).toBe(200);

    expect((await refreshWith(first.refreshToken)).status).toBe(401);
    expect((await refreshWith(second.refreshToken)).status).toBe(401);
    const sessions = await Session.find({ userId }).lean();
    expect(sessions.map((session) => session.revokedReason)).toEqual(["password-reset", "password-reset"]);
    // Another account's session is untouched.
    expect((await refreshWith(otherSession.refreshToken)).status).toBe(200);
  });

  it("checks the password rules before the link: a refused password leaves the link usable", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const token = await resetToken(userId, account.email);

    const short = await reset(token, "Sh1!");
    const digest = await reset(token, "a".repeat(64));
    const missing = await reset(token, undefined);

    expect(short.status).toBe(422);
    expect(JSON.stringify(short.body)).toContain("Password must be at least 8 characters long");
    expect(JSON.stringify(short.body)).not.toContain("Sh1!");
    expect(digest.status).toBe(422);
    expect(JSON.stringify(digest.body)).toContain("This page is out of date");
    expect(missing.status).toBe(422);
    expect((await EmailToken.findOne({ userId, purpose: "password-reset" }).lean())!.usedAt).toBeUndefined();
    expect((await reset(token, newPassword())).status).toBe(200);
  });

  it("works once: the same link again is the fixed error", async () => {
    const account = await createAccount();
    const token = await resetToken(account.user._id.toString(), account.email);
    await reset(token, newPassword());

    const again = await reset(token, newPassword());

    expect(again.status).toBe(400);
    expect(again.body).toMatchObject({ message: INVALID_RESET_LINK_MESSAGE });
    expect(again.body).not.toHaveProperty("fields");
  });

  it("lets exactly one of eight simultaneous uses of one link succeed", async () => {
    const account = await createAccount();
    const token = await resetToken(account.user._id.toString(), account.email);
    const passwords = Array.from({ length: 8 }, newPassword);

    const responses = await Promise.all(passwords.map((password) => reset(token, password)));

    const winners = passwords.filter((_password, i) => responses[i].status === 200);
    expect(winners).toHaveLength(1);
    expect(responses.filter((response) => response.status === 400)).toHaveLength(7);
    expect((await login(account.email, winners[0])).status).toBe(200);
  });

  it("expires after 30 minutes", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    await resetToken(userId, account.email);
    const record = await EmailToken.findOne({ userId, purpose: "password-reset" }).lean();
    const token = await latestLinkToken(userId, RESET_TEMPLATE);
    const at = (minutes: number) => new Date(record!.createdAt.getTime() + minutes * MINUTE);

    await expect(passwordResetServices.resetPassword(token, newPassword(), at(30))).rejects.toMatchObject({
      status: 400,
      message: INVALID_RESET_LINK_MESSAGE,
    });
    await passwordResetServices.resetPassword(token, newPassword(), at(29));
  });

  it("refuses a link past its expiry through the route too", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const token = await resetToken(userId, account.email);
    await EmailToken.updateOne({ userId, purpose: "password-reset" }, { $set: { expiresAt: new Date(Date.now() - 1000) } });

    const response = await reset(token, newPassword());

    expect(response.status).toBe(400);
    expect((await login(account.email, account.password)).status).toBe(200);
  });

  it("takes PASSWORD_RESET_LINK_MINUTES, and ignores a value out of range", async () => {
    process.env.PASSWORD_RESET_LINK_MINUTES = "10";
    expect(passwordResetServices.resetLinkMinutes()).toBe(10);
    process.env.PASSWORD_RESET_LINK_MINUTES = "1000";
    expect(passwordResetServices.resetLinkMinutes()).toBe(30);
    process.env.PASSWORD_RESET_LINK_MINUTES = "abc";
    expect(passwordResetServices.resetLinkMinutes()).toBe(30);
  });

  it("keeps an older link working after a newer one was sent, and voids all of them once one is used", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const first = await resetToken(userId, account.email, 1);
    const second = await resetToken(userId, account.email, 2);
    const third = await resetToken(userId, account.email, 3);
    expect(new Set([first, second, third]).size).toBe(3);

    expect((await reset(first, newPassword())).status).toBe(200);

    expect((await reset(second, newPassword())).status).toBe(400);
    expect((await reset(third, newPassword())).status).toBe(400);
    expect(await EmailToken.countDocuments({ userId, purpose: "password-reset", usedAt: { $exists: false } })).toBe(0);
  });

  it("voids a link issued for an address the account no longer has", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const token = await resetToken(userId, account.email);
    await User.updateOne({ _id: userId }, { $set: { email: `moved-${unique()}@example.test` } });

    const response = await reset(token, newPassword());

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(INVALID_RESET_LINK_MESSAGE);
    expect((await Auth.findOne({ userId }).lean())!.password).toBe(account.auth.password);
  });

  it("cancels a pending change of address and voids its link", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    await confirmAccount(userId);
    await emailLinksServices.requestEmailChange(userId, `thief-${unique()}@example.test`);
    const changeToken = await latestLinkToken(userId, "email-change-confirmation");
    const token = await resetToken(userId, account.email);

    expect((await reset(token, newPassword())).status).toBe(200);

    expect((await User.findById(userId).lean())!.pendingEmail).toBeUndefined();
    const change = await request(app).post(CONFIRM).set("X-Forwarded-For", uniqueAddress()).send({ token: changeToken });
    expect(change.status).toBe(400);
    expect((await User.findById(userId).lean())!.email).toBe(account.email);
  });

  it("marks an unconfirmed address confirmed (the reset proved the mailbox), and keeps an earlier confirmation", async () => {
    const unconfirmed = await createAccount();
    const unconfirmedId = unconfirmed.user._id.toString();
    const confirmed = await createAccount();
    const confirmedId = confirmed.user._id.toString();
    await confirmAccount(confirmedId);
    const before = (await User.findById(confirmedId).lean())!.emailConfirmedAt;

    await reset(await resetToken(unconfirmedId, unconfirmed.email), newPassword());
    await reset(await resetToken(confirmedId, confirmed.email), newPassword());

    expect((await User.findById(unconfirmedId).lean())!.emailConfirmedAt).toBeInstanceOf(Date);
    expect((await User.findById(confirmedId).lean())!.emailConfirmedAt).toEqual(before);
  });

  it("queues the password-changed notice, keyed by the link's record, with no data", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const token = await resetToken(userId, account.email);
    const record = await EmailToken.findOne({ userId, purpose: "password-reset" }).lean();

    await reset(token, newPassword());

    const [notice] = await waitForQueued(userId, CHANGED_TEMPLATE);
    expect(notice.to).toEqual({ userId });
    expect(notice.data).toEqual({});
    expect(notice.idempotencyKey).toBe(`password-changed:${record!._id.toString()}`);
    expect(notice.notAfter).toBeUndefined();
  });

  it("gives an account an administrator created (no password yet) its password", async () => {
    const user = await createUser(USER);
    const userId = user._id.toString();
    expect(await Auth.exists({ userId })).toBeNull();
    const token = await resetToken(userId, user.email);
    const password = newPassword();

    expect((await reset(token, password)).status).toBe(200);

    const auth = await Auth.findOne({ userId }).lean();
    expect(auth).toMatchObject({ email: user.email, authMethod: "CLASSIC" });
    expect((await User.findById(userId).lean())!.auths).toEqual([auth!._id.toString()]);
    expect((await login(user.email, password)).status).toBe(200);
  });

  it("makes one classic password record when two different links of an account without a password are used at the same moment", async () => {
    const user = await createUser(USER);
    const userId = user._id.toString();
    const first = await resetToken(userId, user.email, 1);
    const second = await resetToken(userId, user.email, 2);
    expect(second).not.toBe(first);
    const passwords = [newPassword(), newPassword()];

    const responses = await Promise.all([reset(first, passwords[0]), reset(second, passwords[1])]);

    // Both may succeed, or the slower one finds its link voided by the faster
    // reset (using one reset link stops the account's other ones): at least
    // one success, and nothing but the success or the fixed 400.
    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === 200).length).toBeGreaterThanOrEqual(1);
    expect(statuses.filter((status) => status !== 200 && status !== 400)).toEqual([]);
    const auths = await Auth.find({ userId }).lean();
    expect(auths).toHaveLength(1);
    expect(auths[0]).toMatchObject({ email: user.email, authMethod: "CLASSIC" });
    expect((await User.findById(userId).lean())!.auths).toEqual([auths[0]._id.toString()]);
    // Exactly one of the two passwords signs in, and it is one whose reset succeeded.
    const logins = await Promise.all(passwords.map((password) => login(user.email, password)));
    const working = logins.map((response, index) => (response.status === 200 ? index : -1)).filter((index) => index >= 0);
    expect(working).toHaveLength(1);
    expect(statuses[working[0]]).toBe(200);
  });

  it("keeps the one record of an account that has a password, and sets the new one on it", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const before = await Auth.find({ userId }).lean();
    const token = await resetToken(userId, account.email);
    const password = newPassword();

    expect((await reset(token, password)).status).toBe(200);

    const after = await Auth.find({ userId }).lean();
    expect(after.map((auth) => auth._id.toString())).toEqual(before.map((auth) => auth._id.toString()));
    expect((await login(account.email, password)).status).toBe(200);
  });

  it.each([
    ["missing", undefined],
    ["not text", { $gt: "" }],
    ["malformed", "not a token"],
    ["unknown", "A".repeat(43)],
    ["too long", "A".repeat(44)],
  ])("answers the same fixed 400 for a %s token, never echoing it", async (_case, token) => {
    const response = await reset(token, newPassword());

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(INVALID_RESET_LINK_MESSAGE);
    expect(response.body).not.toHaveProperty("fields");
  });

  it("keeps purposes apart: a confirmation link resets nothing, a reset link confirms nothing", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    await emailLinksServices.sendConfirmationLink(userId, account.email);
    const confirmationToken = await latestLinkToken(userId, "email-confirmation");
    const token = await resetToken(userId, account.email);

    expect((await reset(confirmationToken, newPassword())).status).toBe(400);
    const confirm = await request(app).post(CONFIRM).set("X-Forwarded-For", uniqueAddress()).send({ token });
    expect(confirm.status).toBe(400);
    expect((await reset(token, newPassword())).status).toBe(200);
  });

  it("is rate limited per network address on failed links; a link that works gives its count back", async () => {
    process.env.RATE_LIMIT_PASSWORD_RESET_PER_ADDRESS = "2";
    const address = uniqueAddress();
    const account = await createAccount();
    const token = await resetToken(account.user._id.toString(), account.email);

    const good = await reset(token, newPassword(), address);
    const bad1 = await reset("B".repeat(43), newPassword(), address);
    const bad2 = await reset("C".repeat(43), newPassword(), address);
    const refused = await reset("D".repeat(43), newPassword(), address);
    const otherAddress = await reset("E".repeat(43), newPassword(), uniqueAddress());

    expect([good.status, bad1.status, bad2.status, refused.status, otherAddress.status]).toEqual([200, 400, 400, 429, 400]);
    expect(Number(refused.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("prints neither the token, the new password nor the address in any log line", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const output = vi.spyOn(process.stdout, "write");
    const errors = vi.spyOn(process.stderr, "write");
    const token = await resetToken(userId, account.email);
    const password = newPassword();

    await reset("A".repeat(43), password);
    await reset(token, "Sh1!");
    await reset(token, password);
    await waitForQueued(userId, CHANGED_TEMPLATE);
    await forgot(`nobody-${unique()}@example.test`);
    await settle();

    const printed = [...output.mock.calls, ...errors.mock.calls].map(([chunk]) => String(chunk)).join("");
    for (const secret of [token, password, "Sh1!", account.email]) expect(printed).not.toContain(secret);
  });

  describe("failed logins", () => {
    it("lets an account locked by wrong passwords sign in at once with the new one, from every address it was locked on", async () => {
      const account = await createAccount();
      const home = uniqueAddress();
      const phone = uniqueAddress();
      await lockOut(account.email, home);
      await lockOut(account.email, phone);
      expect((await login(account.email, account.password, home)).status).toBe(429);
      const token = await resetToken(account.user._id.toString(), account.email);
      const password = newPassword();

      expect((await reset(token, password)).status).toBe(200);

      expect((await login(account.email, password, home)).status).toBe(200);
      expect((await login(account.email, password, phone)).status).toBe(200);
    });

    it("leaves the per-address login counts as they are", async () => {
      const account = await createAccount();
      const address = uniqueAddress();
      await lockOut(account.email, address);
      const perAddress = counterKey(loginLimits().perAddress, address);
      expect(await currentCount(perAddress)).toBe(5);

      await reset(await resetToken(account.user._id.toString(), account.email), newPassword());

      expect(await currentCount(perAddress)).toBe(5);
      expect(await currentCount(counterKey(loginLimits().perEmail, account.email, address))).toBe(0);
    });

    it("clears only the reset account's counts: another account stays locked", async () => {
      const a = await createAccount();
      const b = await createAccount();
      const address = uniqueAddress();
      await lockOut(a.email, address);
      await lockOut(b.email, address);
      expect(failedLoginsGroup(a.email)).not.toBe(failedLoginsGroup(b.email));

      await reset(await resetToken(a.user._id.toString(), a.email), newPassword());

      expect((await login(b.email, b.password, address)).status).toBe(429);
      expect(await currentCount(counterKey(loginLimits().perEmail, b.email, address))).toBe(5);
    });
  });
});
