/**
 * The account's own patient profile (build step 5b): fullName, birthDate and
 * phoneNumber on PATCH and GET /users/me, never in a token, never writable
 * by the admin route, and /users/me still cannot change role or practice.
 */
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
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
import { describe, expect, it } from "vitest";

useTestDatabase();

const ME = `${BASE}/users/me`;
const USERS = `${BASE}/users`;
const { GOD, DOCTOR, USER } = DEFAULT_ROLES_NAMES;

const PROFILE = {
  fullName: "Amira Ben Salah",
  birthDate: "1990-04-17",
  phoneNumber: "+216 71 123 456",
};

const fieldPaths = (body: { fields?: { path: string }[] }) =>
  (body.fields ?? []).map((field) => field.path);

const patchMe = (auth: string, body: unknown) =>
  request(app).patch(ME).set("Authorization", auth).send(body as object);

const stored = async (id: unknown) => (await User.findById(id).lean())!;

describe("PATCH /users/me with the profile fields", () => {
  it.each([GOD, DOCTOR, USER])("lets a %s account set its name, birth date and phone", async (roleName) => {
    const { user, auth } = await actAs(roleName);

    const response = await patchMe(auth, PROFILE);

    expect(response.status).toBe(200);
    expect(await stored(user._id)).toMatchObject(PROFILE);
  });

  it("answers them on GET /users/me", async () => {
    const { auth } = await actAs();
    await patchMe(auth, PROFILE);

    const response = await request(app).get(ME).set("Authorization", auth);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject(PROFILE);
  });

  it("trims the values and joins runs of spaces in the name", async () => {
    const { user, auth } = await actAs();

    await patchMe(auth, {
      fullName: "  Amira   Ben  Salah ",
      phoneNumber: "  +216 71 123 456 ",
    });

    expect(await stored(user._id)).toMatchObject({
      fullName: "Amira Ben Salah",
      phoneNumber: "+216 71 123 456",
    });
  });

  it("changes only the fields sent", async () => {
    const { user, auth } = await actAs();
    await patchMe(auth, PROFILE);

    await patchMe(auth, { phoneNumber: "030 1234567" });

    expect(await stored(user._id)).toMatchObject({ ...PROFILE, phoneNumber: "030 1234567" });
  });

  it.each([null, ""])("clears a field sent as %j", async (empty) => {
    const { user, auth } = await actAs();
    await patchMe(auth, PROFILE);

    const response = await patchMe(auth, { fullName: empty, birthDate: empty, phoneNumber: empty });

    expect(response.status).toBe(200);
    const after = await stored(user._id);
    expect(after).not.toHaveProperty("fullName");
    expect(after).not.toHaveProperty("birthDate");
    expect(after).not.toHaveProperty("phoneNumber");
    const me = await request(app).get(ME).set("Authorization", auth);
    expect(me.body).not.toHaveProperty("fullName");
  });

  it.each([
    ["fullName", "A"],
    ["fullName", "x".repeat(101)],
    ["fullName", "R2-D2"],
    ["fullName", 42],
    ["birthDate", "2001-02-29"],
    ["birthDate", "1899-12-31"],
    ["birthDate", "2999-01-01"],
    ["birthDate", "17/04/1990"],
    ["birthDate", true],
    ["phoneNumber", "12"],
    ["phoneNumber", "call me maybe"],
    ["phoneNumber", 71123456],
  ])("answers 422 naming %s for %j and changes nothing", async (field, value) => {
    const { user, auth } = await actAs();
    await patchMe(auth, PROFILE);

    const response = await patchMe(auth, { ...PROFILE, username: `kept-${unique()}`, [field]: value });

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual([field]);
    const after = await stored(user._id);
    expect(after).toMatchObject(PROFILE);
    expect(after.username).toBe(user.username);
  });

  it("refuses a birth date of today (it must be in the past)", async () => {
    const { auth } = await actAs();
    const today = new Date().toISOString().slice(0, 10);

    const response = await patchMe(auth, { birthDate: today });

    expect(response.status).toBe(422);
  });

  it("still ignores role and practice sent with the profile", async () => {
    const practiceId = fakeObjectId();
    const user = await createUser(USER, { practiceId });
    const auth = bearer(await tokenFor(user._id.toString()));
    const god = await roleByName(GOD);

    const response = await patchMe(auth, {
      ...PROFILE,
      roleId: god._id.toString(),
      practiceId: null,
      role: { name: GOD },
    });

    expect(response.status).toBe(200);
    const after = await stored(user._id);
    expect(after.roleId).toBe(user.roleId);
    expect(after.practiceId).toBe(practiceId);
    expect(after).toMatchObject(PROFILE);
  });
});

describe("the profile is never part of a token", () => {
  const PROFILE_KEYS = ["fullName", "birthDate", "phoneNumber"];

  it("is not in a login token nor a refreshed one", async () => {
    const account = await createAccount();
    const auth = bearer(await tokenFor(account.user._id.toString()));
    await patchMe(auth, PROFILE);

    const login = await request(app)
      .post(`${BASE}/auth/classic/login`)
      .send({ email: account.email, password: account.password });
    const refresh = await request(app)
      .get(`${BASE}/auth/refresh-access-token`)
      .set("Authorization", auth);

    expect([login.status, refresh.status]).toEqual([200, 200]);
    for (const token of [login.body.accessToken, refresh.body.accessToken]) {
      const payload = validateTokenSecure(bearer(token)) as unknown as Record<string, unknown>;
      for (const key of PROFILE_KEYS) expect(payload).not.toHaveProperty(key);
      const text = JSON.stringify(payload);
      expect(text).not.toContain(PROFILE.fullName);
      expect(text).not.toContain(PROFILE.birthDate);
      expect(text).not.toContain(PROFILE.phoneNumber);
    }
  });
});

describe("the admin user routes", () => {
  it("answer the profile fields", async () => {
    const { auth: godAuth } = await actAs(GOD);
    const { user, auth } = await actAs(USER);
    await patchMe(auth, PROFILE);

    const one = await request(app).get(`${USERS}/${user._id}`).set("Authorization", godAuth);
    const all = await request(app).get(USERS).set("Authorization", godAuth);

    expect(one.body).toMatchObject(PROFILE);
    expect(all.body.find((entry: { _id: string }) => entry._id === user._id.toString())).toMatchObject(
      PROFILE
    );
  });

  it("never write them (PATCH /users/:id ignores them)", async () => {
    const { auth: godAuth } = await actAs(GOD);
    const { user, auth } = await actAs(USER);
    await patchMe(auth, PROFILE);

    const response = await request(app)
      .patch(`${USERS}/${user._id}`)
      .set("Authorization", godAuth)
      .send({ fullName: "Someone Else", birthDate: null, phoneNumber: "" });

    expect(response.status).toBe(200);
    expect(await stored(user._id)).toMatchObject(PROFILE);
  });
});
