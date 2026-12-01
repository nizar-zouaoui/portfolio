import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import Auth from "models/auth";
import Session from "models/sessions";
import User from "models/users";
import {
  actAs,
  app,
  BASE,
  bearer,
  createAccount,
  createUser,
  request,
  roleByName,
  tokenFor,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it, vi } from "vitest";

import { burnPasswordCheck, verifyPassword } from "helpers/password";

vi.mock("helpers/password", { spy: true });

useTestDatabase();

const LOGIN = `${BASE}/auth/classic/login`;
const SIGN_UP = `${BASE}/auth/classic/sign-up`;
const REFRESH = `${BASE}/auth/refresh`;
const OLD_REFRESH = `${BASE}/auth/refresh-access-token`;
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
    password: `Secret-${id}-9!`,
  };
};

describe("POST /auth/classic/login", () => {
  it("creates a session and puts its id in the access token (sid)", async () => {
    const account = await createAccount();

    const response = await login(account.email, account.password);

    const payload = decode(response.body.accessToken);
    const session = await Session.findById(payload.sid).lean();
    expect(session).toMatchObject({ userId: account.user._id.toString() });
    expect(response.body.refreshToken.startsWith(`${payload.sid}.`)).toBe(true);
  });

  it("answers both tokens, their expiry times, the email and the username", async () => {
    const account = await createAccount();

    const response = await login(account.email, account.password);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      accessToken: expect.any(String),
      accessTokenExpiresAt: expect.any(String),
      refreshToken: expect.stringMatching(/^[0-9a-f]{24}\.0\.[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/),
      refreshTokenExpiresAt: expect.any(String),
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

    const response = await login(account.email, "wrong-password");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
  });

  it("answers an unknown email exactly like a wrong password", async () => {
    const account = await createAccount();

    const wrongPassword = await login(account.email, "wrong-password");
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
    const password = "x-password";

    await login(`nobody-${unique()}@example.test`, password);

    expect(burnPasswordCheck).toHaveBeenCalledExactlyOnceWith(password);
  });

  it("does not run the throwaway check for a known email", async () => {
    const account = await createAccount();
    vi.mocked(burnPasswordCheck).mockClear();

    await login(account.email, "wrong-password");

    expect(burnPasswordCheck).not.toHaveBeenCalled();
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
      accessTokenExpiresAt: expect.any(String),
      refreshToken: expect.any(String),
      refreshTokenExpiresAt: expect.any(String),
      email: body.email,
      username: body.username,
    });
    const payload = decode(response.body.accessToken);
    expect(payload.role.name).toBe(DEFAULT_ROLES_NAMES.USER);
    expect(payload.role.accessResources).toEqual([]);
  });

  it("stores a salted scrypt hash of the typed password, in the current scheme", async () => {
    const body = newSignUp();

    await request(app).post(SIGN_UP).send(body);

    const auth = await Auth.findOne({ email: body.email }).lean();
    expect(auth!.password).not.toBe(body.password);
    expect(auth!.password).toMatch(/^scrypt-typed\$N=16384,r=8,p=5\$/);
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
    ["password is shorter than 8 characters", { password: "Abc-12!" }, "password"],
    ["password is too long", { password: "x".repeat(1025) }, "password"],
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

describe("GET /auth/refresh-access-token (removed)", () => {
  it("answers 404, even with a valid access token: an access token alone renews nothing", async () => {
    const { auth } = await actAs(DEFAULT_ROLES_NAMES.GOD);

    const response = await request(app).get(OLD_REFRESH).set("Authorization", auth);

    expect(response.status).toBe(404);
    expect(response.body).not.toHaveProperty("accessToken");
  });
});

describe("sign-up, login, refresh and me", () => {
  it("works end to end for a new account", async () => {
    const body = newSignUp();

    const signUp = await request(app).post(SIGN_UP).send(body);
    const loggedIn = await login(body.email, body.password);
    const refreshed = await request(app)
      .post(REFRESH)
      .send({ refreshToken: loggedIn.body.refreshToken });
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
        .post(REFRESH)
        .send({ refreshToken: loggedIn.body.refreshToken });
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
      .post(REFRESH)
      .send({ refreshToken: loggedIn.body.refreshToken });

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

    // The helper's token has no session; everything else is the same.
    expect({ ...fromHelper, iat: 0, exp: 0, sid: "s" }).toEqual({
      ...fromLogin,
      iat: 0,
      exp: 0,
      sid: "s",
    });
  });
});
