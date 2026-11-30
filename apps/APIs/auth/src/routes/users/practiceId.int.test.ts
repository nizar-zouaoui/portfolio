/**
 * Practice membership on the account: only the admin route PATCH /users/:id
 * sets or clears `practiceId`, admins see it, and every token carries the
 * account's current practice.
 */
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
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
  tokenFor,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const USERS = `${BASE}/users`;
const LOGIN = `${BASE}/auth/classic/login`;
const SIGN_UP = `${BASE}/auth/classic/sign-up`;
const REFRESH = `${BASE}/auth/refresh-access-token`;
const { GOD, DOCTOR, USER } = DEFAULT_ROLES_NAMES;

const decode = (accessToken: string) => validateTokenSecure(bearer(accessToken));

const fieldPaths = (body: { fields?: { path: string }[] }) =>
  (body.fields ?? []).map((field) => field.path);

const practiceOf = async (id: unknown) =>
  (await User.findById(id).lean())!.practiceId;

const adminPatch = async (id: unknown, body: unknown) => {
  const { auth } = await actAs(GOD);
  return request(app)
    .patch(`${USERS}/${id}`)
    .set("Authorization", auth)
    .send(body as object);
};

describe("PATCH /users/:id with practiceId", () => {
  it("lets an admin set an account's practice", async () => {
    const target = await createUser(DOCTOR);
    const practiceId = fakeObjectId();

    const response = await adminPatch(target._id, { practiceId });

    expect(response.status).toBe(200);
    expect(await practiceOf(target._id)).toBe(practiceId);
  });

  it("stores the id lower-cased", async () => {
    const target = await createUser(DOCTOR);

    await adminPatch(target._id, { practiceId: "ABCDEF0123456789ABCDEF01" });

    expect(await practiceOf(target._id)).toBe("abcdef0123456789abcdef01");
  });

  it("lets an admin move an account to another practice", async () => {
    const target = await createUser(DOCTOR, { practiceId: FIRST_PRACTICE_ID });
    const other = fakeObjectId();

    await adminPatch(target._id, { practiceId: other });

    expect(await practiceOf(target._id)).toBe(other);
  });

  it("clears the practice with null", async () => {
    const target = await createUser(DOCTOR, { practiceId: FIRST_PRACTICE_ID });

    const response = await adminPatch(target._id, { practiceId: null });

    expect(response.status).toBe(200);
    const stored = await User.findById(target._id).lean();
    expect(stored).not.toHaveProperty("practiceId");
  });

  it("leaves the practice alone when the body has no practiceId", async () => {
    const target = await createUser(DOCTOR, { practiceId: FIRST_PRACTICE_ID });

    await adminPatch(target._id, { username: `renamed-${unique()}` });

    expect(await practiceOf(target._id)).toBe(FIRST_PRACTICE_ID);
  });

  it("changes username and practice in one request", async () => {
    const target = await createUser(USER);
    const username = `both-${unique()}`;

    await adminPatch(target._id, { username, practiceId: FIRST_PRACTICE_ID });

    expect(await User.findById(target._id).lean()).toMatchObject({
      username,
      practiceId: FIRST_PRACTICE_ID,
    });
  });

  it("lets GOD place another GOD account", async () => {
    const target = await createUser(GOD);

    await adminPatch(target._id, { practiceId: FIRST_PRACTICE_ID });

    expect(await practiceOf(target._id)).toBe(FIRST_PRACTICE_ID);
  });

  it.each([
    ["too short", "abc"],
    ["not hexadecimal", "zzzzzzzzzzzzzzzzzzzzzzzz"],
    ["a number", 42],
    ["an object", { id: FIRST_PRACTICE_ID }],
    ["an empty string", ""],
    ["false", false],
  ])("answers 422 naming practiceId for a value that is %s", async (_case, practiceId) => {
    const target = await createUser(DOCTOR, { practiceId: FIRST_PRACTICE_ID });

    const response = await adminPatch(target._id, { practiceId });

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["practiceId"]);
    expect(await practiceOf(target._id)).toBe(FIRST_PRACTICE_ID);
  });

  it.each([DOCTOR, USER])("answers 403 to a %s caller and changes nothing", async (roleName) => {
    const { auth } = await actAs(roleName);
    const target = await createUser(DOCTOR, { practiceId: FIRST_PRACTICE_ID });

    const response = await request(app)
      .patch(`${USERS}/${target._id}`)
      .set("Authorization", auth)
      .send({ practiceId: fakeObjectId() });

    expect(response.status).toBe(403);
    expect(await practiceOf(target._id)).toBe(FIRST_PRACTICE_ID);
  });
});

describe("practiceId in what admins read", () => {
  it("is in GET /users", async () => {
    const target = await createUser(DOCTOR, { practiceId: FIRST_PRACTICE_ID });
    const { auth } = await actAs(GOD);

    const response = await request(app).get(USERS).set("Authorization", auth);

    const listed = response.body.find(
      (user: { _id: string }) => user._id === target._id.toString()
    );
    expect(listed.practiceId).toBe(FIRST_PRACTICE_ID);
  });

  it("is in GET /users/:id", async () => {
    const target = await createUser(DOCTOR, { practiceId: FIRST_PRACTICE_ID });
    const { auth } = await actAs(GOD);

    const response = await request(app)
      .get(`${USERS}/${target._id}`)
      .set("Authorization", auth);

    expect(response.status).toBe(200);
    expect(response.body.practiceId).toBe(FIRST_PRACTICE_ID);
  });

  it("is absent for an account in no practice", async () => {
    const target = await createUser(USER);
    const { auth } = await actAs(GOD);

    const response = await request(app)
      .get(`${USERS}/${target._id}`)
      .set("Authorization", auth);

    expect(response.body).not.toHaveProperty("practiceId");
  });

  it("is in GET /users/me for the account itself", async () => {
    const user = await createUser(DOCTOR, { practiceId: FIRST_PRACTICE_ID });

    const response = await request(app)
      .get(`${USERS}/me`)
      .set("Authorization", bearer(await tokenFor(user._id.toString())));

    expect(response.body.practiceId).toBe(FIRST_PRACTICE_ID);
  });
});

describe("practiceId in access tokens", () => {
  it("is in the token login issues", async () => {
    const account = await createAccount({ roleName: DOCTOR });
    await User.updateOne({ _id: account.user._id }, { practiceId: FIRST_PRACTICE_ID });

    const response = await request(app)
      .post(LOGIN)
      .send({ email: account.email, password: account.password });

    expect(response.status).toBe(200);
    expect(decode(response.body.accessToken).practiceId).toBe(FIRST_PRACTICE_ID);
  });

  it("is absent from the token of an account in no practice", async () => {
    const account = await createAccount({ roleName: DOCTOR });

    const response = await request(app)
      .post(LOGIN)
      .send({ email: account.email, password: account.password });

    expect(decode(response.body.accessToken)).not.toHaveProperty("practiceId");
  });

  it("is absent from the token sign-up issues, whatever the body says", async () => {
    const id = unique();

    const response = await request(app)
      .post(SIGN_UP)
      .send({
        email: `new-${id}@example.test`,
        username: `new-${id}`,
        password: browserPassword(`secret-${id}`),
        practiceId: FIRST_PRACTICE_ID,
      });

    expect(response.status).toBe(201);
    expect(decode(response.body.accessToken)).not.toHaveProperty("practiceId");
    const stored = await User.findOne({ email: `new-${id}@example.test` }).lean();
    expect(stored).not.toHaveProperty("practiceId");
  });

  it("refresh picks up a practice an admin set, and drops one an admin cleared", async () => {
    const { user, auth } = await actAs(DOCTOR);
    const before = decode(auth.replace("Bearer ", ""));

    await adminPatch(user._id, { practiceId: FIRST_PRACTICE_ID });
    const set = await request(app).get(REFRESH).set("Authorization", auth);
    await adminPatch(user._id, { practiceId: null });
    const cleared = await request(app).get(REFRESH).set("Authorization", auth);

    expect(before).not.toHaveProperty("practiceId");
    expect(decode(set.body.accessToken).practiceId).toBe(FIRST_PRACTICE_ID);
    expect(decode(cleared.body.accessToken)).not.toHaveProperty("practiceId");
  });
});
