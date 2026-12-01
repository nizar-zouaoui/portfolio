/**
 * Changing the account's address (A35): PATCH /users/me needs the current
 * password, the new address waits as `pendingEmail` until its own link is
 * used, the old address gets a notice, the change can be cancelled
 * (DELETE /users/me/pending-email) or asked again; an administrator's
 * change applies at once and is not confirmed.
 */
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { INVALID_EMAIL_LINK_MESSAGE } from "@nizar-repo/auth-types/security/emailConfirmation";
import Auth from "models/auth";
import EmailToken from "models/emailTokens";
import User from "models/users";
import { maskEmail } from "services/emailLinks";
import { PASSWORD_NOT_CORRECT_MESSAGE } from "services/users";
import {
  actAs,
  app,
  BASE,
  bearer,
  confirmAccount,
  createAccount,
  latestLinkToken,
  queuedEmails,
  queueEmailMock,
  request,
  tokenFor,
  unique,
  uniqueAddress,
  useTestDatabase,
  waitForQueued,
} from "test/helpers";
import { afterEach, describe, expect, it } from "vitest";

useTestDatabase();

const { GOD, USER } = DEFAULT_ROLES_NAMES;
const ME = `${BASE}/users/me`;
const PENDING = `${BASE}/users/me/pending-email`;
const CONFIRM = `${BASE}/auth/email/confirm`;
const LOGIN = `${BASE}/auth/classic/login`;
const USERS = `${BASE}/users`;

const savedEnv = { ...process.env };
afterEach(() => {
  process.env = { ...savedEnv };
  queueEmailMock().mockClear();
});

const newAddress = () => `moved-${unique()}@example.test`;

/** A confirmed account that can log in, with its bearer header. */
const confirmedAccount = async (roleName: string = USER) => {
  const account = await createAccount({ roleName });
  const userId = account.user._id.toString();
  await confirmAccount(userId);
  return { ...account, authDoc: account.auth, userId, auth: bearer(await tokenFor(userId)) };
};

const askChange = (
  auth: string,
  body: Record<string, unknown>,
  address = uniqueAddress()
) => request(app).patch(ME).set("Authorization", auth).set("X-Forwarded-For", address).send(body);

const confirm = (token: string) => request(app).post(CONFIRM).send({ token });

describe("asking for a new address", () => {
  it("keeps the login address, stores the new one as pending and sends a link to it and a notice to the old one", async () => {
    const account = await confirmedAccount();
    const email = newAddress();

    const response = await askChange(account.auth, { email, currentPassword: account.password });

    expect(response.status).toBe(200);
    const stored = await User.findById(account.userId).lean();
    expect(stored!.email).toBe(account.email);
    expect(stored!.pendingEmail).toBe(email);
    expect(stored!.emailConfirmedAt).toBeInstanceOf(Date);
    expect((await Auth.findById(account.authDoc._id).lean())!.email).toBe(account.email);
    const [link] = await waitForQueued(account.userId, "email-change-confirmation");
    const [notice] = await waitForQueued(account.userId, "email-change-requested");
    expect(Object.keys(link.data).sort()).toEqual(["token", "validHours"]);
    expect(notice.data).toEqual({ maskedNewEmail: maskEmail(email), validHours: 24 });
    expect(JSON.stringify(notice)).not.toContain(email);
    const record = await EmailToken.findOne({ userId: account.userId, purpose: "email-change" }).lean();
    expect(record!.email).toBe(email);
    expect(link.idempotencyKey).toBe(`email-change-confirmation:${record!._id.toString()}`);
    expect(notice.idempotencyKey).toBe(`email-change-requested:${record!._id.toString()}`);
    expect(link.notAfter).toBe(record!.expiresAt.toISOString());
  });

  it("still logs in with the old address until the link is used", async () => {
    const account = await confirmedAccount();
    const email = newAddress();
    await askChange(account.auth, { email, currentPassword: account.password });

    const old = await request(app).post(LOGIN).send({ email: account.email, password: account.password });
    const pending = await request(app).post(LOGIN).send({ email, password: account.password });

    expect(old.status).toBe(200);
    expect(pending.status).toBe(401);
  });

  it.each([
    ["missing", undefined],
    ["wrong", "not-the-password"],
    ["empty", ""],
  ])("refuses a %s current password with 403 and writes nothing", async (_case, currentPassword) => {
    const account = await confirmedAccount();
    const before = await User.findById(account.userId).lean();

    const response = await askChange(account.auth, {
      email: newAddress(),
      username: `renamed-${unique()}`,
      ...(currentPassword !== undefined && { currentPassword }),
    });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(PASSWORD_NOT_CORRECT_MESSAGE);
    expect(JSON.stringify(response.body)).not.toContain("not-the-password");
    expect(await User.findById(account.userId).lean()).toEqual(before);
    expect(queuedEmails(account.userId)).toHaveLength(0);
  });

  it("counts wrong passwords like failed logins: after the per-email limit it is a 429 and the password is not even checked", async () => {
    const account = await confirmedAccount();
    const address = uniqueAddress();

    const statuses: number[] = [];
    for (let attempt = 0; attempt < 6; attempt++)
      statuses.push((await askChange(account.auth, { email: newAddress(), currentPassword: "wrong" }, address)).status);
    const right = await askChange(account.auth, { email: newAddress(), currentPassword: account.password }, address);
    const login = await request(app)
      .post(LOGIN)
      .set("X-Forwarded-For", address)
      .send({ email: account.email, password: account.password });

    expect(statuses).toEqual([403, 403, 403, 403, 403, 429]);
    expect(right.status).toBe(429);
    expect(right.headers["retry-after"]).toMatch(/^\d+$/);
    expect(login.status).toBe(429);
  });

  it("needs no password for the other fields, nor for the address the account already has", async () => {
    const account = await confirmedAccount();

    const response = await askChange(account.auth, {
      username: `renamed-${unique()}`,
      email: account.email.toUpperCase(),
    });

    expect(response.status).toBe(200);
    expect((await User.findById(account.userId).lean())!.pendingEmail).toBeUndefined();
  });

  it("refuses an address another account has (400 naming email)", async () => {
    const account = await confirmedAccount();
    const other = await createAccount();

    const response = await askChange(account.auth, { email: other.email, currentPassword: account.password });

    expect(response.status).toBe(400);
    expect(response.body.fields.map((field: { path: string }) => field.path)).toEqual(["email"]);
    expect((await User.findById(account.userId).lean())!.pendingEmail).toBeUndefined();
  });

  it("counts on the email-link limit per account (3 an hour)", async () => {
    const account = await confirmedAccount();

    const statuses: number[] = [];
    for (let attempt = 0; attempt < 4; attempt++)
      statuses.push((await askChange(account.auth, { email: newAddress(), currentPassword: account.password })).status);

    expect(statuses).toEqual([200, 200, 200, 429]);
  });

  it("counts a taken address on the link limit too, and after the limit a taken and a free address get the same 429", async () => {
    const account = await confirmedAccount();
    const other = await createAccount();

    const taken: number[] = [];
    for (let attempt = 0; attempt < 3; attempt++)
      taken.push((await askChange(account.auth, { email: other.email, currentPassword: account.password })).status);
    const afterTaken = await askChange(account.auth, { email: other.email, currentPassword: account.password });
    const afterFree = await askChange(account.auth, { email: newAddress(), currentPassword: account.password });

    expect(taken).toEqual([400, 400, 400]);
    expect(afterTaken.status).toBe(429);
    expect(afterFree.status).toBe(429);
    expect({ ...afterTaken.body, timestamp: 0 }).toEqual({ ...afterFree.body, timestamp: 0 });
    expect(afterTaken.headers["retry-after"]).toMatch(/^\d+$/);
    expect(afterFree.headers["retry-after"]).toMatch(/^\d+$/);
    expect((await User.findById(account.userId).lean())!.pendingEmail).toBeUndefined();
  });

  it("takes no link count for a wrong password", async () => {
    const account = await confirmedAccount();

    const wrong = await askChange(account.auth, { email: newAddress(), currentPassword: "wrong" });
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 4; attempt++)
      statuses.push((await askChange(account.auth, { email: newAddress(), currentPassword: account.password })).status);

    expect(wrong.status).toBe(403);
    expect(statuses).toEqual([200, 200, 200, 429]);
  });

  it("lets a GOD account change its own address the same way", async () => {
    const account = await confirmedAccount(GOD);
    const email = newAddress();

    const response = await askChange(account.auth, { email, currentPassword: account.password });

    expect(response.status).toBe(200);
    expect((await User.findById(account.userId).lean())!.pendingEmail).toBe(email);
  });
});

describe("using the link", () => {
  it("makes the pending address the login address, confirmed, and clears it", async () => {
    const account = await confirmedAccount();
    const email = newAddress();
    await askChange(account.auth, { email, currentPassword: account.password });
    const token = await latestLinkToken(account.userId, "email-change-confirmation");

    const response = await confirm(token);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ purpose: "email-change" });
    const stored = await User.findById(account.userId).lean();
    expect(stored!.email).toBe(email);
    expect(stored!.pendingEmail).toBeUndefined();
    expect(stored!.emailConfirmedAt).toBeInstanceOf(Date);
    expect((await Auth.findById(account.authDoc._id).lean())!.email).toBe(email);
    expect((await request(app).post(LOGIN).send({ email, password: account.password })).status).toBe(200);
    expect((await request(app).post(LOGIN).send({ email: account.email, password: account.password })).status).toBe(401);
  });

  it("confirms an account whose old address was never confirmed", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const email = newAddress();
    await askChange(bearer(await tokenFor(userId)), { email, currentPassword: account.password });

    await confirm(await latestLinkToken(userId, "email-change-confirmation"));

    const stored = await User.findById(userId).lean();
    expect(stored!.email).toBe(email);
    expect(stored!.emailConfirmedAt).toBeInstanceOf(Date);
  });

  it("voids a confirmation link of the old address", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const auth = bearer(await tokenFor(userId));
    await request(app).post(`${BASE}/auth/email/resend`).set("Authorization", auth).send({});
    const oldLink = await latestLinkToken(userId, "email-confirmation");
    await askChange(auth, { email: newAddress(), currentPassword: account.password });
    await confirm(await latestLinkToken(userId, "email-change-confirmation"));

    const response = await confirm(oldLink);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(INVALID_EMAIL_LINK_MESSAGE);
  });

  it("fails with the fixed error when another account took the address meanwhile", async () => {
    const account = await confirmedAccount();
    const email = newAddress();
    await askChange(account.auth, { email, currentPassword: account.password });
    const token = await latestLinkToken(account.userId, "email-change-confirmation");
    const signUp = await request(app)
      .post(`${BASE}/auth/classic/sign-up`)
      .send({ email, username: `taker-${unique()}`, password: "taker-password" });
    expect(signUp.status).toBe(201);

    const response = await confirm(token);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(INVALID_EMAIL_LINK_MESSAGE);
    expect((await User.findById(account.userId).lean())!.email).toBe(account.email);
  });

  it("gives the address to exactly one of two accounts confirming it at the same moment", async () => {
    const email = newAddress();
    const first = await confirmedAccount();
    const second = await confirmedAccount();
    await askChange(first.auth, { email, currentPassword: first.password });
    await askChange(second.auth, { email, currentPassword: second.password });
    const tokens = await Promise.all([
      latestLinkToken(first.userId, "email-change-confirmation"),
      latestLinkToken(second.userId, "email-change-confirmation"),
    ]);

    const responses = await Promise.all(tokens.map(confirm));

    expect(responses.map((response) => response.status).sort()).toEqual([200, 400]);
    expect(await User.countDocuments({ email })).toBe(1);
    const owners = await User.find({ $or: [{ _id: first.userId }, { _id: second.userId }] }).lean();
    expect(owners.filter((owner) => owner.email === email)).toHaveLength(1);
  });
});

describe("asking again and cancelling", () => {
  it("replaces the pending address and its link: the first link no longer works", async () => {
    const account = await confirmedAccount();
    const first = newAddress();
    const second = newAddress();
    await askChange(account.auth, { email: first, currentPassword: account.password });
    const firstLink = await latestLinkToken(account.userId, "email-change-confirmation");
    await askChange(account.auth, { email: second, currentPassword: account.password });
    await waitForQueued(account.userId, "email-change-confirmation", 2);
    const secondLink = await latestLinkToken(account.userId, "email-change-confirmation");

    const old = await confirm(firstLink);
    expect(old.status).toBe(400);
    expect((await User.findById(account.userId).lean())!.pendingEmail).toBe(second);
    expect((await confirm(secondLink)).status).toBe(200);
    expect((await User.findById(account.userId).lean())!.email).toBe(second);
  });

  it("cancels: the pending address is gone and its link no longer works", async () => {
    const account = await confirmedAccount();
    await askChange(account.auth, { email: newAddress(), currentPassword: account.password });
    const link = await latestLinkToken(account.userId, "email-change-confirmation");

    const response = await request(app).delete(PENDING).set("Authorization", account.auth);

    expect(response.status).toBe(200);
    expect((await User.findById(account.userId).lean())!.pendingEmail).toBeUndefined();
    const used = await confirm(link);
    expect(used.status).toBe(400);
    expect((await User.findById(account.userId).lean())!.email).toBe(account.email);
  });

  it("sends the change link again on request, to the pending address", async () => {
    const account = await confirmedAccount();
    await askChange(account.auth, { email: newAddress(), currentPassword: account.password });
    await waitForQueued(account.userId, "email-change-confirmation");

    const response = await request(app)
      .post(`${BASE}/auth/email/resend`)
      .set("Authorization", account.auth)
      .send({ purpose: "email-change" });

    expect(response.status).toBe(202);
    expect(await waitForQueued(account.userId, "email-change-confirmation", 2)).toHaveLength(2);
    expect(queuedEmails(account.userId, "email-change-requested")).toHaveLength(1);
  });

  it("needs a session to cancel", async () => {
    expect((await request(app).delete(PENDING)).status).toBe(401);
  });
});

describe("a change by an administrator", () => {
  it("applies at once, is not confirmed, drops a pending change and sends a confirmation link to the new address", async () => {
    const account = await confirmedAccount();
    await askChange(account.auth, { email: newAddress(), currentPassword: account.password });
    const pendingLink = await latestLinkToken(account.userId, "email-change-confirmation");
    const admin = await actAs(GOD);
    const email = newAddress();

    const response = await request(app)
      .patch(`${USERS}/${account.userId}`)
      .set("Authorization", admin.auth)
      .send({ email });

    expect(response.status).toBe(200);
    const stored = await User.findById(account.userId).lean();
    expect(stored!.email).toBe(email);
    expect(stored!.emailConfirmedAt).toBeUndefined();
    expect(stored!.pendingEmail).toBeUndefined();
    await waitForQueued(account.userId, "email-confirmation");
    const record = await EmailToken.findOne({ userId: account.userId, purpose: "email-confirmation" }).lean();
    expect(record!.email).toBe(email);
    expect((await confirm(pendingLink)).status).toBe(400);
    expect((await confirm(await latestLinkToken(account.userId))).status).toBe(200);
  });

  it("changes nothing about confirmation when the address stays the same", async () => {
    const account = await confirmedAccount();
    const admin = await actAs(GOD);

    await request(app)
      .patch(`${USERS}/${account.userId}`)
      .set("Authorization", admin.auth)
      .send({ email: account.email, username: `kept-${unique()}` });

    expect((await User.findById(account.userId).lean())!.emailConfirmedAt).toBeInstanceOf(Date);
    expect(queuedEmails(account.userId)).toHaveLength(0);
  });
});

describe("maskEmail", () => {
  it.each([
    ["anna.smith@example.com", "an***@e***.com"],
    ["bob@mail.example.tn", "b***@m***.tn"],
    ["a@b.co", "a***@b***.co"],
    ["no-at-sign", "***"],
  ])("hides most of %s", (email, masked) => {
    expect(maskEmail(email)).toBe(masked);
  });
});
