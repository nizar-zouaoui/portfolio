/**
 * Account emails are case-insensitive (helpers/email.ts): stored lower-cased
 * and trimmed, matched whatever the capitalisation, on every route that
 * writes or looks up a user's or an auth's email.
 */
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import Auth from "models/auth";
import User from "models/users";
import {
  actAs,
  app,
  BASE,
  createAccount,
  createUser,
  latestLinkToken,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

import { isAccountEmailTaken, normaliseEmail } from "helpers/email";
import { hashPassword } from "helpers/password";
import { seedRootAccount } from "helpers/seed";

useTestDatabase();

const LOGIN = `${BASE}/auth/classic/login`;
const SIGN_UP = `${BASE}/auth/classic/sign-up`;
const USERS = `${BASE}/users`;
const ME = `${BASE}/users/me`;

const login = (email: string, password: string) =>
  request(app).post(LOGIN).send({ email, password });

const mixedCase = (id = unique()) => `Ann.Lee-${id}@Example.TEST`;

/** What is stored, read past the schema's setters. */
const storedEmails = async (userId: string) => ({
  user: (await User.collection.findOne({ _id: new User.base.Types.ObjectId(userId) }))?.email,
  auths: (await Auth.collection.find({ userId }).toArray()).map(({ email }) => email),
});

describe("normaliseEmail", () => {
  it("trims and lower-cases", () => {
    expect(normaliseEmail("  Ann.Lee@Example.TEST ")).toBe("ann.lee@example.test");
    expect(normaliseEmail("ÉLODIE@exemple.fr")).toBe("élodie@exemple.fr");
  });
});

describe("the schemas", () => {
  it("store a user's and an auth's email lower-cased and trimmed", async () => {
    const email = mixedCase();
    const user = await createUser(DEFAULT_ROLES_NAMES.USER, { email: ` ${email} ` });
    const auth = await Auth.create({
      email,
      password: await hashPassword("x"),
      userId: user._id.toString(),
    });

    expect(await storedEmails(user._id.toString())).toEqual({
      user: normaliseEmail(email),
      auths: [normaliseEmail(email)],
    });
    expect(auth.email).toBe(normaliseEmail(email));
  });
});

describe("sign-up", () => {
  it("stores the email lower-cased and answers it so", async () => {
    const id = unique();
    const email = mixedCase(id);

    const response = await request(app)
      .post(SIGN_UP)
      .send({ email, username: `ann-${id}`, password: "pw-long-enough" });

    expect(response.status).toBe(201);
    expect(response.body.email).toBe(normaliseEmail(email));
    const user = await User.findOne({ username: `ann-${id}` }).lean();
    expect(await storedEmails(user!._id.toString())).toEqual({
      user: normaliseEmail(email),
      auths: [normaliseEmail(email)],
    });
  });

  it("refuses an email that differs from an existing one only in case (400 naming email)", async () => {
    const account = await createAccount();

    const response = await request(app)
      .post(SIGN_UP)
      .send({
        email: account.email.toUpperCase(),
        username: `other-${unique()}`,
        password: "pw-long-enough",
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Duplicate keys");
    expect(response.body.fields).toEqual([
      expect.objectContaining({ path: "email", value: account.email }),
    ]);
    expect(await User.countDocuments({ email: account.email })).toBe(1);
  });

  it("refuses the email of an unmigrated mixed-case account in any case", async () => {
    const email = mixedCase();
    await User.collection.insertOne({
      email,
      username: `legacy-${unique()}`,
      roleId: "x",
      auths: [],
    });

    for (const attempt of [email, normaliseEmail(email), email.toUpperCase()]) {
      const response = await request(app)
        .post(SIGN_UP)
        .send({ email: attempt, username: `n-${unique()}`, password: "pw-long-enough" });
      expect(response.status, attempt).toBe(400);
    }
  });
});

describe("login", () => {
  it("accepts the email in any capitalisation and with spaces around it", async () => {
    const account = await createAccount();

    for (const email of [
      account.email,
      account.email.toUpperCase(),
      `  ${account.email.replace(/^u/, "U")} `,
    ]) {
      const response = await login(email, account.password);
      expect(response.status, email).toBe(200);
      expect(response.body.email).toBe(account.email);
    }
  });

  it("still refuses a wrong password in any capitalisation", async () => {
    const account = await createAccount();

    const response = await login(account.email.toUpperCase(), "wrong-password");

    expect(response.status).toBe(401);
  });
});

describe("POST /users", () => {
  it("stores the email lower-cased", async () => {
    const { auth } = await actAs(DEFAULT_ROLES_NAMES.GOD);
    const id = unique();
    const email = mixedCase(id);

    const response = await request(app)
      .post(USERS)
      .set("Authorization", auth)
      .send({ username: `made-${id}`, email });

    expect(response.status).toBe(201);
    const user = await User.collection.findOne({ username: `made-${id}` });
    expect(user!.email).toBe(normaliseEmail(email));
  });

  it("refuses an email taken in another case (400 naming email)", async () => {
    const { auth } = await actAs(DEFAULT_ROLES_NAMES.GOD);
    const account = await createAccount();

    const response = await request(app)
      .post(USERS)
      .set("Authorization", auth)
      .send({ username: `made-${unique()}`, email: account.email.toUpperCase() });

    expect(response.status).toBe(400);
    expect(response.body.fields).toEqual([expect.objectContaining({ path: "email" })]);
  });
});

describe("PATCH /users/:id and /users/me", () => {
  it("stores a new email lower-cased in the user and its auths, and it logs in", async () => {
    const { auth } = await actAs(DEFAULT_ROLES_NAMES.GOD);
    const target = await createAccount();
    const email = mixedCase();

    const response = await request(app)
      .patch(`${USERS}/${target.user._id}`)
      .set("Authorization", auth)
      .send({ email });

    expect(response.status).toBe(200);
    expect(await storedEmails(target.user._id.toString())).toEqual({
      user: normaliseEmail(email),
      auths: [normaliseEmail(email)],
    });
    expect((await login(email, target.password)).status).toBe(200);
  });

  it("refuses another account's email in another case", async () => {
    const { auth } = await actAs(DEFAULT_ROLES_NAMES.GOD);
    const target = await createAccount();
    const other = await createAccount();

    const response = await request(app)
      .patch(`${USERS}/${target.user._id}`)
      .set("Authorization", auth)
      .send({ email: other.email.toUpperCase() });

    expect(response.status).toBe(400);
    expect(response.body.fields).toEqual([expect.objectContaining({ path: "email" })]);
    expect((await storedEmails(target.user._id.toString())).user).toBe(target.email);
  });

  it("lets an account change its own email to another capitalisation of it", async () => {
    const account = await createAccount();
    const loggedIn = await login(account.email, account.password);

    const response = await request(app)
      .patch(ME)
      .set("Authorization", `Bearer ${loggedIn.body.accessToken}`)
      .send({ email: account.email.toUpperCase() });

    expect(response.status).toBe(200);
    expect(await storedEmails(account.user._id.toString())).toEqual({
      user: account.email,
      auths: [account.email],
    });
  });

  it("stores the caller's new email lower-cased (PATCH /users/me, once its link is used)", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const loggedIn = await login(account.email, account.password);
    const email = mixedCase();

    const response = await request(app)
      .patch(ME)
      .set("Authorization", `Bearer ${loggedIn.body.accessToken}`)
      .send({ email, currentPassword: account.password });

    expect(response.status).toBe(200);
    expect((await User.findById(userId).lean())!.pendingEmail).toBe(normaliseEmail(email));
    const token = await latestLinkToken(userId, "email-change-confirmation");
    expect((await request(app).post(`${BASE}/auth/email/confirm`).send({ token })).status).toBe(200);
    expect((await storedEmails(userId)).user).toBe(normaliseEmail(email));
    expect((await login(email.toUpperCase(), account.password)).status).toBe(200);
  });
});

describe("the seeded root account", () => {
  it("is stored lower-cased and found again whatever the case of USER_EMAIL", async () => {
    const id = unique();
    const email = `Root-${id}@Example.TEST`;

    await seedRootAccount({ email, password: "pw", username: `root-${id}` });
    await seedRootAccount({ email: email.toUpperCase(), password: "pw", username: `root-${id}` });

    expect(await User.collection.countDocuments({ username: `root-${id}` })).toBe(1);
    expect(await Auth.collection.countDocuments({ email: normaliseEmail(email) })).toBe(1);
  });
});

describe("isAccountEmailTaken", () => {
  it("ignores the account itself", async () => {
    const account = await createAccount();

    expect(await isAccountEmailTaken(account.email.toUpperCase())).toBe(true);
    expect(
      await isAccountEmailTaken(account.email, { exceptUserId: account.user._id.toString() })
    ).toBe(false);
  });

  it("treats the email as literal text, not a pattern", async () => {
    await createAccount();

    expect(await isAccountEmailTaken(".*")).toBe(false);
  });
});
