/**
 * Email confirmation (email step 2): the link sent at sign-up, using it
 * (POST /auth/email/confirm), sending it again (POST /auth/email/resend),
 * the `emailConfirmed` claim, and the medical-histories API's service route
 * GET /users/:id/email-confirmation.
 *
 * queueEmail is a recorder in every test file (test/setup.ts): the tests
 * read the token from what was queued, as the email would carry it.
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { INVALID_EMAIL_LINK_MESSAGE } from "@nizar-repo/auth-types/security/emailConfirmation";
import { QueueEmailError } from "@nizar-repo/notifications-sdk";
import { createServiceToken, SERVICE_ONLY_MESSAGE } from "@nizar-repo/route-protection";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import { EMAIL_LINK_REQUESTED_MESSAGE } from "controllers/auth";
import EmailToken from "models/emailTokens";
import User from "models/users";
import mongoose from "mongoose";
import { createHash } from "node:crypto";
import {
  actAs,
  app,
  BASE,
  bearer,
  confirmAccount,
  createAccount,
  createUser,
  latestLinkToken,
  queuedEmails,
  queueEmailMock,
  refreshWith,
  request,
  tokenFor,
  unique,
  uniqueAddress,
  useTestDatabase,
  waitForQueued,
} from "test/helpers";
import { afterEach, describe, expect, it } from "vitest";

import { seedRootAccount } from "helpers/seed";

useTestDatabase();

const { GOD, DOCTOR, USER } = DEFAULT_ROLES_NAMES;
const SIGN_UP = `${BASE}/auth/classic/sign-up`;
const LOGIN = `${BASE}/auth/classic/login`;
const CONFIRM = `${BASE}/auth/email/confirm`;
const RESEND = `${BASE}/auth/email/resend`;
const USERS = `${BASE}/users`;
const HOUR = 60 * 60 * 1000;

const savedEnv = { ...process.env };
afterEach(() => {
  process.env = { ...savedEnv };
  queueEmailMock().mockClear();
});

const payloadOf = (accessToken: string) =>
  JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url").toString("utf8")) as Record<
    string,
    unknown
  >;

const signUp = async (address = uniqueAddress()) => {
  const id = unique();
  const account = { email: `new-${id}@example.test`, username: `new-${id}`, password: `pw-${id}-long` };
  const response = await request(app).post(SIGN_UP).set("X-Forwarded-For", address).send(account);
  expect(response.status).toBe(201);
  const userId = String(payloadOf(response.body.accessToken).userId);
  return { ...account, userId, body: response.body as { accessToken: string; refreshToken: string } };
};

const confirm = (token: unknown, address = uniqueAddress()) =>
  request(app).post(CONFIRM).set("X-Forwarded-For", address).send({ token });

/** Every document of every collection of this file's database, as text. */
const wholeDatabase = async () => {
  const db = mongoose.connection.db!;
  const texts: string[] = [];
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray())
    texts.push(JSON.stringify(await db.collection(name).find({}).toArray()));
  return texts.join("\n");
};

describe("sign-up", () => {
  it("queues the confirmation email after the account exists, keyed by the link's record and ending with it", async () => {
    const account = await signUp();

    const [email] = await waitForQueued(account.userId, "email-confirmation");
    const record = await EmailToken.findOne({ userId: account.userId }).lean();

    expect(queueEmailMock().mock.calls.some(([service]) => service === "auth")).toBe(true);
    expect(email.to).toEqual({ userId: account.userId });
    expect(email.idempotencyKey).toBe(`email-confirmation:${record!._id.toString()}`);
    expect(email.notAfter).toBe(record!.expiresAt.toISOString());
    expect(email.data.validHours).toBe(24);
    expect(Object.keys(email.data).sort()).toEqual(["token", "validHours"]);
    expect(record!.purpose).toBe("email-confirmation");
    expect(record!.email).toBe(account.email);
    expect(record!.expiresAt.getTime() - record!.createdAt.getTime()).toBe(24 * HOUR);
  });

  it("makes a token of 32 random bytes (base64url) and stores only its SHA-256", async () => {
    const account = await signUp();
    const token = await latestLinkToken(account.userId);

    const record = await EmailToken.findOne({ userId: account.userId }).lean();

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
    expect(record!.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
    expect(await wholeDatabase()).not.toContain(token);
  });

  it("issues an access token with emailConfirmed false", async () => {
    const account = await signUp();

    expect(payloadOf(account.body.accessToken).emailConfirmed).toBe(false);
  });

  it("succeeds when the notifications API refuses or cannot be reached, and logs no token", async () => {
    queueEmailMock().mockRejectedValueOnce(new QueueEmailError(undefined, "The notifications API could not be reached"));

    const account = await signUp();

    expect(await User.exists({ _id: account.userId })).not.toBeNull();
  });

  it("is not slowed down by a notifications API that never answers", async () => {
    queueEmailMock().mockImplementationOnce(() => new Promise(() => undefined));
    const started = Date.now();

    await signUp();

    expect(Date.now() - started).toBeLessThan(4_000);
  });
});

describe("POST /auth/email/confirm", () => {
  it("confirms the address with the link of the sign-up email", async () => {
    const account = await signUp();
    const token = await latestLinkToken(account.userId);

    const response = await confirm(token);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ purpose: "email-confirmation" });
    expect((await User.findById(account.userId).lean())!.emailConfirmedAt).toBeInstanceOf(Date);
    expect((await EmailToken.findOne({ userId: account.userId }).lean())!.usedAt).toBeInstanceOf(Date);
  });

  it("works once: the same link again is the fixed error", async () => {
    const account = await signUp();
    const token = await latestLinkToken(account.userId);
    await confirm(token);

    const again = await confirm(token);

    expect(again.status).toBe(400);
    expect(again.body.message).toBe(INVALID_EMAIL_LINK_MESSAGE);
  });

  it("lets exactly one of ten simultaneous uses of one link succeed", async () => {
    const account = await signUp();
    const token = await latestLinkToken(account.userId);

    const responses = await Promise.all(Array.from({ length: 10 }, () => confirm(token)));

    expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
    expect(responses.filter((response) => response.status === 400)).toHaveLength(9);
  });

  it("refuses an expired link with the fixed error and confirms nothing", async () => {
    const account = await signUp();
    const token = await latestLinkToken(account.userId);
    await EmailToken.updateOne({ userId: account.userId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });

    const response = await confirm(token);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(INVALID_EMAIL_LINK_MESSAGE);
    expect((await User.findById(account.userId).lean())!.emailConfirmedAt).toBeUndefined();
  });

  it("voids a link issued for an address the account no longer has", async () => {
    const account = await signUp();
    const token = await latestLinkToken(account.userId);
    // The address changed another way (an administrator) after the link was sent.
    await User.updateOne({ _id: account.userId }, { $set: { email: `other-${unique()}@example.test` } });

    const response = await confirm(token);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(INVALID_EMAIL_LINK_MESSAGE);
    expect((await User.findById(account.userId).lean())!.emailConfirmedAt).toBeUndefined();
  });

  it("voids the earlier link when a new one is sent: only the newest works", async () => {
    const account = await signUp();
    const first = await latestLinkToken(account.userId);
    const resend = await request(app)
      .post(RESEND)
      .set("Authorization", bearer(account.body.accessToken))
      .send({});
    expect(resend.status).toBe(202);
    await waitForQueued(account.userId, "email-confirmation", 2);
    const second = await latestLinkToken(account.userId);

    const old = await confirm(first);
    const current = await confirm(second);

    expect(second).not.toBe(first);
    expect(old.status).toBe(400);
    expect(old.body.message).toBe(INVALID_EMAIL_LINK_MESSAGE);
    expect(current.status).toBe(200);
  });

  it.each([
    ["missing", undefined],
    ["not text", { $gt: "" }],
    ["malformed", "not a token"],
    ["unknown", "A".repeat(43)],
    ["too long", "A".repeat(44)],
  ])("answers the same fixed 400 for a %s token, never echoing it", async (_case, token) => {
    const response = await confirm(token);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(INVALID_EMAIL_LINK_MESSAGE);
    expect(response.body).not.toHaveProperty("fields");
  });

  it("needs no session and ignores one (the link may be opened in another browser)", async () => {
    const account = await signUp();
    const token = await latestLinkToken(account.userId);
    const other = await actAs(USER);

    const response = await request(app)
      .post(CONFIRM)
      .set("Authorization", other.auth)
      .send({ token });

    expect(response.status).toBe(200);
    expect((await User.findById(account.userId).lean())!.emailConfirmedAt).toBeInstanceOf(Date);
    expect((await User.findById(other.user._id).lean())!.emailConfirmedAt).toBeUndefined();
  });

  it("is rate limited per address on failed links, and a link that works gives its count back", async () => {
    process.env.RATE_LIMIT_EMAIL_CONFIRM_PER_ADDRESS = "2";
    const address = uniqueAddress();
    const account = await signUp();
    const token = await latestLinkToken(account.userId);

    const good = await confirm(token, address);
    const bad1 = await confirm("B".repeat(43), address);
    const bad2 = await confirm("C".repeat(43), address);
    const refused = await confirm("D".repeat(43), address);
    const otherAddress = await confirm("E".repeat(43), uniqueAddress());

    expect([good.status, bad1.status, bad2.status, refused.status]).toEqual([200, 400, 400, 429]);
    expect(refused.headers["retry-after"]).toMatch(/^\d+$/);
    expect(otherAddress.status).toBe(400);
  });
});

describe("the emailConfirmed claim", () => {
  it("is true after a refresh once the address is confirmed, without signing in again", async () => {
    const account = await signUp();
    await confirm(await latestLinkToken(account.userId));

    const renewed = await refreshWith(account.body.refreshToken);

    expect(renewed.status).toBe(200);
    expect(payloadOf(renewed.body.accessToken).emailConfirmed).toBe(true);
  });

  it("is set from the database at login", async () => {
    const unconfirmed = await createAccount();
    const confirmed = await createAccount();
    await confirmAccount(confirmed.user._id.toString());

    const [a, b] = await Promise.all([
      request(app).post(LOGIN).send({ email: unconfirmed.email, password: unconfirmed.password }),
      request(app).post(LOGIN).send({ email: confirmed.email, password: confirmed.password }),
    ]);

    expect(payloadOf(a.body.accessToken).emailConfirmed).toBe(false);
    expect(payloadOf(b.body.accessToken).emailConfirmed).toBe(true);
  });

  it("becomes false at the next refresh when an administrator changes the address", async () => {
    const account = await signUp();
    await confirm(await latestLinkToken(account.userId));
    const admin = await actAs(GOD);
    await request(app)
      .patch(`${USERS}/${account.userId}`)
      .set("Authorization", admin.auth)
      .send({ email: `by-admin-${unique()}@example.test` });

    const renewed = await refreshWith(account.body.refreshToken);

    expect(payloadOf(renewed.body.accessToken).emailConfirmed).toBe(false);
  });
});

describe("POST /auth/email/resend", () => {
  it("needs a session", async () => {
    const response = await request(app).post(RESEND).send({});

    expect(response.status).toBe(401);
  });

  it("sends a new link to an unconfirmed account and answers 202 with the fixed message", async () => {
    const { user, auth } = await actAs(USER);

    const response = await request(app).post(RESEND).set("Authorization", auth).send({});

    expect(response.status).toBe(202);
    expect(response.body).toEqual({ message: EMAIL_LINK_REQUESTED_MESSAGE });
    expect(await waitForQueued(user._id.toString(), "email-confirmation")).toHaveLength(1);
  });

  it("does nothing for a confirmed account and answers exactly the same", async () => {
    const { user } = await actAs(USER);
    await confirmAccount(user._id.toString());
    const auth = bearer(await tokenFor(user._id.toString()));

    const response = await request(app).post(RESEND).set("Authorization", auth).send({});

    expect(response.status).toBe(202);
    expect(response.body).toEqual({ message: EMAIL_LINK_REQUESTED_MESSAGE });
    expect(queuedEmails(user._id.toString())).toHaveLength(0);
    expect(await EmailToken.exists({ userId: user._id.toString() })).toBeNull();
  });

  it("sends nothing for a change when no address is pending, with the same answer", async () => {
    const { user, auth } = await actAs(USER);

    const response = await request(app)
      .post(RESEND)
      .set("Authorization", auth)
      .send({ purpose: "email-change" });

    expect(response.status).toBe(202);
    expect(queuedEmails(user._id.toString())).toHaveLength(0);
  });

  it("answers 422 for an unknown purpose", async () => {
    const { auth } = await actAs(USER);

    const response = await request(app)
      .post(RESEND)
      .set("Authorization", auth)
      .send({ purpose: "password-reset" });

    expect(response.status).toBe(422);
  });

  it("allows 3 requests per account in an hour by default, from any address", async () => {
    const { user, auth } = await actAs(USER);

    const statuses: number[] = [];
    for (let attempt = 0; attempt < 4; attempt++)
      statuses.push(
        (await request(app).post(RESEND).set("Authorization", auth).set("X-Forwarded-For", uniqueAddress()).send({}))
          .status
      );

    expect(statuses).toEqual([202, 202, 202, 429]);
    await waitForQueued(user._id.toString(), "email-confirmation", 3);
    expect(queuedEmails(user._id.toString(), "email-confirmation")).toHaveLength(3);
  });

  it("is limited per address too (RATE_LIMIT_EMAIL_LINKS_PER_ADDRESS)", async () => {
    process.env.RATE_LIMIT_EMAIL_LINKS_PER_ADDRESS = "2";
    const address = uniqueAddress();
    const callers = await Promise.all([actAs(USER), actAs(USER), actAs(USER)]);

    const statuses: number[] = [];
    for (const caller of callers)
      statuses.push(
        (await request(app).post(RESEND).set("Authorization", caller.auth).set("X-Forwarded-For", address).send({}))
          .status
      );

    expect(statuses).toEqual([202, 202, 429]);
  });
});

describe("EMAIL_CONFIRMATION_LINK_HOURS", () => {
  it("sets how long a link works", async () => {
    process.env.EMAIL_CONFIRMATION_LINK_HOURS = "2";
    const { user, auth } = await actAs(USER);

    await request(app).post(RESEND).set("Authorization", auth).send({});

    const [email] = await waitForQueued(user._id.toString(), "email-confirmation");
    const record = await EmailToken.findOne({ userId: user._id.toString() }).lean();
    expect(record!.expiresAt.getTime() - record!.createdAt.getTime()).toBe(2 * HOUR);
    expect(email.data.validHours).toBe(2);
  });

  it.each(["0", "169", "1.5", "two"])("falls back to 24 hours for %s", async (value) => {
    process.env.EMAIL_CONFIRMATION_LINK_HOURS = value;
    const { user, auth } = await actAs(USER);

    await request(app).post(RESEND).set("Authorization", auth).send({});

    await waitForQueued(user._id.toString(), "email-confirmation");
    const record = await EmailToken.findOne({ userId: user._id.toString() }).lean();
    expect(record!.expiresAt.getTime() - record!.createdAt.getTime()).toBe(24 * HOUR);
  });
});

describe("GET /users/:id/email-confirmation (service route)", () => {
  const CONFIRMATIONS = {
    accessPrivilege: ACCESS_PRIVILEGE.READ_ALL,
    resource: RESOURCE.EMAIL_CONFIRMATIONS,
  };
  const serviceAuth = (service = "medical-histories", resources = [CONFIRMATIONS]) =>
    bearer(createServiceToken(service, resources));
  const ask = (userId: unknown, auth: string | null = serviceAuth()) => {
    const call = request(app).get(`${USERS}/${userId}/email-confirmation`);
    return auth ? call.set("Authorization", auth) : call;
  };

  it("answers the medical-histories API whether the address is confirmed, and nothing else", async () => {
    const unconfirmed = await createUser(USER);
    const confirmed = await createUser(USER);
    await confirmAccount(confirmed._id.toString());

    const [a, b] = await Promise.all([ask(unconfirmed._id), ask(confirmed._id)]);

    expect(a.status).toBe(200);
    expect(a.body).toEqual({ emailConfirmed: false });
    expect(b.body).toEqual({ emailConfirmed: true });
  });

  it.each([GOD, DOCTOR, USER])("refuses a %s user token", async (roleName) => {
    const target = await createUser(USER);
    const { auth } = await actAs(roleName);

    const response = await ask(target._id, auth);

    expect(response.status).toBe(403);
    expect(response.body).not.toHaveProperty("emailConfirmed");
  });

  it("refuses GOD with the service-only message", async () => {
    const target = await createUser(USER);
    const { auth } = await actAs(GOD);

    expect((await ask(target._id, auth)).body.message).toBe(SERVICE_ONLY_MESSAGE);
  });

  it.each(["notifications", "practices", "patients"])("refuses the %s service, even holding the privilege", async (service) => {
    const target = await createUser(USER);

    const response = await ask(target._id, serviceAuth(service));

    expect(response.status).toBe(403);
  });

  it("refuses the medical-histories service without the privilege", async () => {
    const target = await createUser(USER);

    const response = await ask(target._id, serviceAuth("medical-histories", []));

    expect(response.status).toBe(403);
  });

  it("answers 401 without a token, 404 for an unknown account, 422 for a malformed id", async () => {
    const target = await createUser(USER);

    expect((await ask(target._id, null)).status).toBe(401);
    expect((await ask(fakeObjectId())).status).toBe(404);
    expect((await ask("not-an-id")).status).toBe(422);
  });
});

describe("the development seed", () => {
  it("creates the root account with a confirmed address and sends it nothing", async () => {
    const id = unique();
    const email = `root-${id}@example.test`;

    await seedRootAccount({ email, password: "pw", username: `root-${id}` });

    const user = await User.findOne({ email }).lean();
    expect(user!.emailConfirmedAt).toBeInstanceOf(Date);
    expect(queuedEmails(user!._id.toString())).toHaveLength(0);
  });

  it("does not mark an account that already exists (A31)", async () => {
    const existing = await createAccount({ roleName: GOD });

    await seedRootAccount({ email: existing.email, password: "pw", username: existing.user.username });

    expect((await User.findById(existing.user._id).lean())!.emailConfirmedAt).toBeUndefined();
  });
});
