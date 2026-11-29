import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { createServiceToken } from "@nizar-repo/route-protection";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import Auth from "models/auth";
import User from "models/users";
import {
  actAs,
  app,
  BASE,
  bearer,
  browserPassword,
  createAccount,
  createUser,
  request,
  roleByName,
  tokenFor,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it, vi } from "vitest";

import {
  burnPasswordCheck,
  hashPassword,
  verifyPassword,
} from "helpers/password";

vi.mock("helpers/password", { spy: true });

useTestDatabase();

const LOGIN = `${BASE}/auth/classic/login`;
const SIGN_UP = `${BASE}/auth/classic/sign-up`;
const REFRESH = `${BASE}/auth/refresh-access-token`;
const ME = `${BASE}/users/me`;

const decode = (accessToken: string) =>
  validateTokenSecure(bearer(accessToken));

const login = (email: string, password: string) =>
  request(app).post(LOGIN).send({ email, password });

const newSignUp = () => {
  const id = unique();
  return {
    email: `new-${id}@example.test`,
    username: `new-${id}`,
    password: browserPassword(`secret-${id}`),
  };
};

describe("POST /auth/classic/login", () => {
  it("answers a token, the email and the username", async () => {
    const account = await createAccount();

    const response = await login(account.email, account.password);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      accessToken: expect.any(String),
      email: account.email,
      username: account.user.username,
    });
  });

  it("issues a token with the userId, email and role payload", async () => {
    const account = await createAccount({
      roleName: DEFAULT_ROLES_NAMES.DOCTOR,
    });

    const response = await login(account.email, account.password);
    const payload = decode(response.body.accessToken);

    expect(payload).toMatchObject({
      userId: account.user._id.toString(),
      email: account.email,
      role: {
        name: DEFAULT_ROLES_NAMES.DOCTOR,
        accessResources: expect.arrayContaining([
          expect.objectContaining({
            resource: "PATIENTS",
            accessPrivilege: "READ_ALL",
          }),
        ]),
      },
    });
  });

  it("answers 401 with a generic message for a wrong password", async () => {
    const account = await createAccount();

    const response = await login(account.email, browserPassword("wrong"));

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
  });

  it("answers an unknown email exactly like a wrong password", async () => {
    const account = await createAccount();

    const wrongPassword = await login(account.email, browserPassword("wrong"));
    const unknownEmail = await login(
      `nobody-${unique()}@example.test`,
      account.password
    );

    expect(unknownEmail.status).toBe(wrongPassword.status);
    expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
    expect(Object.keys(unknownEmail.body)).toEqual(
      Object.keys(wrongPassword.body)
    );
  });

  it("runs a throwaway password check when the email is unknown", async () => {
    vi.mocked(burnPasswordCheck).mockClear();
    const password = browserPassword("x");

    await login(`nobody-${unique()}@example.test`, password);

    expect(burnPasswordCheck).toHaveBeenCalledExactlyOnceWith(password);
  });

  it("does not run the throwaway check for a known email", async () => {
    const account = await createAccount();
    vi.mocked(burnPasswordCheck).mockClear();

    await login(account.email, browserPassword("wrong"));

    expect(burnPasswordCheck).not.toHaveBeenCalled();
  });

  it("logs in with a legacy digest and replaces it with a scrypt hash", async () => {
    const account = await createAccount({ legacy: true });
    expect(account.auth.password).toBe(account.password);

    const response = await login(account.email, account.password);

    expect(response.status).toBe(200);
    const stored = (await Auth.findById(account.auth._id).lean())!.password;
    expect(stored).toMatch(/^scrypt\$N=16384,r=8,p=5\$/);
    expect(await verifyPassword(account.password, stored)).toEqual({
      valid: true,
      needsRehash: false,
    });
  });

  it("keeps working after the legacy digest was upgraded", async () => {
    const account = await createAccount({ legacy: true });
    await login(account.email, account.password);

    const response = await login(account.email, account.password);

    expect(response.status).toBe(200);
  });

  it("does not upgrade a legacy digest when the password is wrong", async () => {
    const account = await createAccount({ legacy: true });

    const response = await login(account.email, browserPassword("wrong"));

    expect(response.status).toBe(401);
    const stored = (await Auth.findById(account.auth._id).lean())!.password;
    expect(stored).toBe(account.password);
  });

  it("re-hashes a scrypt hash made with older parameters", async () => {
    const account = await createAccount();
    await Auth.updateOne(
      { _id: account.auth._id },
      { password: await hashPassword(account.password, { N: 1024, r: 8, p: 1 }) }
    );

    const response = await login(account.email, account.password);

    expect(response.status).toBe(200);
    const stored = (await Auth.findById(account.auth._id).lean())!.password;
    expect(stored).toMatch(/^scrypt\$N=16384,r=8,p=5\$/);
  });

  it("answers 401 for an auth whose user no longer exists", async () => {
    const account = await createAccount();
    await User.deleteOne({ _id: account.user._id });

    const response = await login(account.email, account.password);

    expect(response.status).toBe(401);
  });

  it.each([
    ["email is missing", { password: "x" }, "email"],
    ["email is not an email", { email: "nope", password: "x" }, "email"],
    ["email is not a string", { email: ["a@b.co"], password: "x" }, "email"],
    ["password is missing", { email: "a@b.co" }, "password"],
    ["password is empty", { email: "a@b.co", password: "" }, "password"],
    ["password is not a string", { email: "a@b.co", password: 1234 }, "password"],
    [
      "password is too long",
      { email: "a@b.co", password: "x".repeat(1025) },
      "password",
    ],
  ])("answers 422 naming %s", async (_case, body, field) => {
    const response = await request(app).post(LOGIN).send(body);

    expect(response.status).toBe(422);
    expect(response.body.fields.map((f: { path: string }) => f.path)).toContain(
      field
    );
  });

  it("never echoes the submitted password in a validation error", async () => {
    const response = await request(app)
      .post(LOGIN)
      .send({ email: "a@b.co", password: 987654321 });

    expect(response.status).toBe(422);
    expect(JSON.stringify(response.body)).not.toContain("987654321");
  });
});

describe("POST /auth/classic/sign-up", () => {
  it("creates a USER account and answers 201 with a token", async () => {
    const body = newSignUp();

    const response = await request(app).post(SIGN_UP).send(body);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      accessToken: expect.any(String),
      email: body.email,
      username: body.username,
    });
    const payload = decode(response.body.accessToken);
    expect(payload.role.name).toBe(DEFAULT_ROLES_NAMES.USER);
    expect(payload.role.accessResources).toEqual([]);
  });

  it("stores a salted scrypt hash, never the password sent", async () => {
    const body = newSignUp();

    await request(app).post(SIGN_UP).send(body);

    const auth = await Auth.findOne({ email: body.email }).lean();
    expect(auth!.password).not.toBe(body.password);
    expect(auth!.password).toMatch(/^scrypt\$/);
    expect((await verifyPassword(body.password, auth!.password)).valid).toBe(
      true
    );
  });

  it("links the user and its auth both ways", async () => {
    const body = newSignUp();

    await request(app).post(SIGN_UP).send(body);

    const user = await User.findOne({ email: body.email }).lean();
    const auth = await Auth.findOne({ email: body.email }).lean();
    expect(auth!.userId).toBe(user!._id.toString());
    expect(user!.auths).toEqual([auth!._id.toString()]);
  });

  it("always gives USER, whatever role fields the body carries", async () => {
    const god = await roleByName(DEFAULT_ROLES_NAMES.GOD);
    const body = {
      ...newSignUp(),
      roleId: god._id.toString(),
      role: { name: DEFAULT_ROLES_NAMES.GOD, accessResources: [] },
      auths: [],
    };

    const response = await request(app).post(SIGN_UP).send(body);

    expect(response.status).toBe(201);
    expect(decode(response.body.accessToken).role.name).toBe(
      DEFAULT_ROLES_NAMES.USER
    );
    const userRole = await roleByName(DEFAULT_ROLES_NAMES.USER);
    const stored = await User.findOne({ email: body.email }).lean();
    expect(stored!.roleId).toBe(userRole._id.toString());
  });

  it("answers 400 naming email when the email already has an account", async () => {
    const account = await createAccount();

    const response = await request(app)
      .post(SIGN_UP)
      .send({ ...newSignUp(), email: account.email });

    expect(response.status).toBe(400);
    expect(response.body.fields).toEqual([
      expect.objectContaining({ path: "email" }),
    ]);
  });

  it("answers 400 naming username when the username is taken, and leaves nothing behind", async () => {
    const existing = await createUser();
    const body = { ...newSignUp(), username: existing.username };

    const response = await request(app).post(SIGN_UP).send(body);

    expect(response.status).toBe(400);
    expect(response.body.fields).toEqual([
      expect.objectContaining({ path: "username" }),
    ]);
    expect(await Auth.exists({ email: body.email })).toBeNull();
    expect(await User.exists({ email: body.email })).toBeNull();
  });

  it.each([DEFAULT_ROLES_NAMES.DOCTOR, DEFAULT_ROLES_NAMES.GOD])(
    "refuses the email of a %s user an admin created without an auth, like any taken email",
    async (roleName) => {
      const preCreated = await createUser(roleName);
      const taken = await request(app)
        .post(SIGN_UP)
        .send({ ...newSignUp(), email: (await createAccount()).email });

      const response = await request(app)
        .post(SIGN_UP)
        .send({ ...newSignUp(), email: preCreated.email });

      expect(response.status).toBe(400);
      expect(response.status).toBe(taken.status);
      expect(Object.keys(response.body).sort()).toEqual(
        Object.keys(taken.body).sort()
      );
      expect(response.body).toEqual({
        message: "Duplicate keys",
        timestamp: expect.any(String),
        fields: [
          expect.objectContaining({
            path: "email",
            value: preCreated.email,
            location: "body",
          }),
        ],
      });
      expect(response.body).not.toHaveProperty("accessToken");
    }
  );

  it("leaves a pre-created user and the auths untouched when refusing", async () => {
    const preCreated = await createUser(DEFAULT_ROLES_NAMES.DOCTOR);
    const before = await User.findById(preCreated._id).lean();
    const authsBefore = await Auth.countDocuments();
    const usersBefore = await User.countDocuments();

    await request(app)
      .post(SIGN_UP)
      .send({ ...newSignUp(), email: preCreated.email });

    const after = await User.findById(preCreated._id).lean();
    expect(after).toEqual(before);
    expect(after!.auths).toEqual([]);
    expect(await Auth.exists({ email: preCreated.email })).toBeNull();
    expect(await Auth.countDocuments()).toBe(authsBefore);
    expect(await User.countDocuments()).toBe(usersBefore);
  });

  it("does not let the refused password log in as the pre-created user", async () => {
    const preCreated = await createUser(DEFAULT_ROLES_NAMES.DOCTOR);
    const body = { ...newSignUp(), email: preCreated.email };

    await request(app).post(SIGN_UP).send(body);
    const loggedIn = await login(body.email, body.password);

    expect(loggedIn.status).toBe(401);
  });

  it.each([
    ["email is invalid", { email: "nope" }, "email"],
    ["password is missing", { password: undefined }, "password"],
    ["username is missing", { username: undefined }, "username"],
    ["username is blank", { username: "   " }, "username"],
    ["username is too long", { username: "u".repeat(65) }, "username"],
  ])("answers 422 naming the field when %s", async (_case, change, field) => {
    const response = await request(app)
      .post(SIGN_UP)
      .send({ ...newSignUp(), ...change });

    expect(response.status).toBe(422);
    expect(response.body.fields.map((f: { path: string }) => f.path)).toContain(
      field
    );
  });

  it("never returns the password or its hash", async () => {
    const body = newSignUp();

    const response = await request(app).post(SIGN_UP).send(body);

    expect(JSON.stringify(response.body)).not.toMatch(/password|scrypt/i);
    expect(JSON.stringify(response.body)).not.toContain(body.password);
  });
});

describe("GET /auth/refresh-access-token", () => {
  it.each(Object.values(DEFAULT_ROLES_NAMES))(
    "answers a new token to a %s account",
    async (roleName) => {
      const { user, auth } = await actAs(roleName);

      const response = await request(app).get(REFRESH).set("Authorization", auth);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        accessToken: expect.any(String),
        email: user.email,
        username: user.username,
      });
    }
  );

  it("re-reads the role from the database", async () => {
    const { user, auth } = await actAs(DEFAULT_ROLES_NAMES.USER);
    const doctor = await roleByName(DEFAULT_ROLES_NAMES.DOCTOR);
    await User.updateOne({ _id: user._id }, { roleId: doctor._id.toString() });

    const response = await request(app).get(REFRESH).set("Authorization", auth);

    expect(decode(response.body.accessToken).role.name).toBe(
      DEFAULT_ROLES_NAMES.DOCTOR
    );
  });

  it("answers 401 when the account was deleted", async () => {
    const { user, auth } = await actAs();
    await User.deleteOne({ _id: user._id });

    const response = await request(app).get(REFRESH).set("Authorization", auth);

    expect(response.status).toBe(401);
  });

  it("answers 401 to a service token, which is not an account", async () => {
    const response = await request(app)
      .get(REFRESH)
      .set("Authorization", bearer(createServiceToken("patients", [])));

    expect(response.status).toBe(401);
  });
});

describe("sign-up, login, refresh and me", () => {
  it("works end to end for a new account", async () => {
    const body = newSignUp();

    const signUp = await request(app).post(SIGN_UP).send(body);
    const loggedIn = await login(body.email, body.password);
    const refreshed = await request(app)
      .get(REFRESH)
      .set("Authorization", bearer(loggedIn.body.accessToken));
    const me = await request(app)
      .get(ME)
      .set("Authorization", bearer(refreshed.body.accessToken));

    expect([signUp.status, loggedIn.status, refreshed.status, me.status]).toEqual(
      [201, 200, 200, 200]
    );
    expect(me.body).toMatchObject({
      email: body.email,
      username: body.username,
      role: { name: DEFAULT_ROLES_NAMES.USER },
    });
  });

  it.each(Object.values(DEFAULT_ROLES_NAMES))(
    "works end to end for a %s account",
    async (roleName) => {
      const account = await createAccount({ roleName });

      const loggedIn = await login(account.email, account.password);
      const refreshed = await request(app)
        .get(REFRESH)
        .set("Authorization", bearer(loggedIn.body.accessToken));
      const me = await request(app)
        .get(ME)
        .set("Authorization", bearer(refreshed.body.accessToken));

      expect([loggedIn.status, refreshed.status, me.status]).toEqual([
        200, 200, 200,
      ]);
      expect(me.body).toMatchObject({
        _id: account.user._id.toString(),
        role: { name: roleName },
      });
    }
  );

  it("a role assigned by an admin shows in the token after refresh", async () => {
    const account = await createAccount();
    const loggedIn = await login(account.email, account.password);
    const { auth: admin } = await actAs(DEFAULT_ROLES_NAMES.GOD);
    const doctor = await roleByName(DEFAULT_ROLES_NAMES.DOCTOR);

    const assigned = await request(app)
      .post(`${BASE}/roles/assign-role`)
      .set("Authorization", admin)
      .send({ userId: account.user._id.toString(), roleId: doctor._id.toString() });
    const before = decode(loggedIn.body.accessToken);
    const refreshed = await request(app)
      .get(REFRESH)
      .set("Authorization", bearer(loggedIn.body.accessToken));

    expect(assigned.status).toBe(200);
    expect(before.role.name).toBe(DEFAULT_ROLES_NAMES.USER);
    const after = decode(refreshed.body.accessToken);
    expect(after.role.name).toBe(DEFAULT_ROLES_NAMES.DOCTOR);
    // The dashboard's rule: GOD, or READ_ALL on PATIENTS.
    expect(after.role.accessResources).toContainEqual(
      expect.objectContaining({ resource: "PATIENTS", accessPrivilege: "READ_ALL" })
    );
  });

  it("the token from tokenFor matches what login issues", async () => {
    const account = await createAccount();
    const loggedIn = await login(account.email, account.password);

    const fromHelper = decode(await tokenFor(account.user._id.toString()));
    const fromLogin = decode(loggedIn.body.accessToken);

    expect({ ...fromHelper, iat: 0, exp: 0 }).toEqual({
      ...fromLogin,
      iat: 0,
      exp: 0,
    });
  });
});
