/**
 * POST /users/:id/practice-membership: the practices API's service route
 * that makes an applicant a DOCTOR of its new practice when an administrator
 * approves the application. Only that API's service token may call it.
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import {
  createServiceToken,
  SERVICE_ONLY_MESSAGE,
} from "@nizar-repo/route-protection";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
import User from "models/users";
import {
  actAs,
  app,
  BASE,
  bearer,
  createAccount,
  createUser,
  customRole,
  refreshWith,
  request,
  roleByName,
  sessionFor,
  tokenFor,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const { GOD, DOCTOR, USER } = DEFAULT_ROLES_NAMES;
const USERS = `${BASE}/users`;
const LOGIN = `${BASE}/auth/classic/login`;

const MEMBERSHIPS = {
  accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL,
  resource: RESOURCE.PRACTICE_MEMBERSHIPS,
};

/** The token the practices API mints for this call. */
const serviceAuth = () => bearer(createServiceToken("practices", [MEMBERSHIPS]));

const grant = (userId: unknown, body: unknown, auth = serviceAuth()) =>
  request(app)
    .post(`${USERS}/${userId}/practice-membership`)
    .set("Authorization", auth)
    .send(body as object);

const stored = async (id: unknown) => {
  const user = await User.findById(id).lean();
  return { roleId: user!.roleId, practiceId: user!.practiceId };
};

const roleId = async (name: string) => (await roleByName(name))._id.toString();

const fieldPaths = (body: { fields?: { path: string }[] }) =>
  (body.fields ?? []).map((field) => field.path);

describe("who may call it", () => {
  it("lets the practices API's service token in", async () => {
    const target = await createUser(USER);

    const response = await grant(target._id, { practiceId: fakeObjectId() });

    expect(response.status).toBe(200);
    expect(response.text).toBe("OK");
  });

  it.each([GOD, DOCTOR, USER])("refuses a %s user token with 403", async (roleName) => {
    const target = await createUser(USER);
    const { auth } = await actAs(roleName);

    const response = await grant(target._id, { practiceId: fakeObjectId() }, auth);

    expect(response.status).toBe(403);
    expect(await stored(target._id)).toEqual({
      roleId: await roleId(USER),
      practiceId: undefined,
    });
  });

  it("refuses GOD with the service-only message: its wildcard passes the privilege check, not the service check", async () => {
    const target = await createUser(USER);
    const { auth } = await actAs(GOD);

    const response = await grant(target._id, { practiceId: fakeObjectId() }, auth);

    expect(response.body.message).toBe(SERVICE_ONLY_MESSAGE);
  });

  it("refuses an account whose custom role holds the privilege", async () => {
    const role = await customRole({ accessResources: [MEMBERSHIPS] });
    const holder = await createUser(role.name);
    const target = await createUser(USER);

    const response = await grant(
      target._id,
      { practiceId: fakeObjectId() },
      bearer(await tokenFor(holder._id.toString()))
    );

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(SERVICE_ONLY_MESSAGE);
  });

  it("refuses another service's token, even with the privilege", async () => {
    const target = await createUser(USER);

    const response = await grant(
      target._id,
      { practiceId: fakeObjectId() },
      bearer(createServiceToken("patients", [MEMBERSHIPS]))
    );

    expect(response.status).toBe(403);
  });

  it("refuses the practices service's token without the privilege", async () => {
    const target = await createUser(USER);

    const response = await grant(
      target._id,
      { practiceId: fakeObjectId() },
      bearer(
        createServiceToken("practices", [
          { accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL, resource: RESOURCE.USERS },
        ])
      )
    );

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Insufficient permissions for this resource");
  });

  it("answers 401 without a token", async () => {
    const response = await request(app)
      .post(`${USERS}/${fakeObjectId()}/practice-membership`)
      .send({ practiceId: fakeObjectId() });

    expect(response.status).toBe(401);
  });
});

describe("what it does", () => {
  it("sets the DOCTOR role and the practice in one step", async () => {
    const target = await createUser(USER);
    const practiceId = fakeObjectId();

    await grant(target._id, { practiceId });

    expect(await stored(target._id)).toEqual({
      roleId: await roleId(DOCTOR),
      practiceId,
    });
  });

  it("stores the practice id lower-cased", async () => {
    const target = await createUser(USER);

    await grant(target._id, { practiceId: "ABCDEF0123456789ABCDEF01" });

    expect((await stored(target._id)).practiceId).toBe("abcdef0123456789abcdef01");
  });

  it("is repeatable for the same practice", async () => {
    const target = await createUser(USER);
    const practiceId = fakeObjectId();

    const first = await grant(target._id, { practiceId });
    const second = await grant(target._id, { practiceId });

    expect([first.status, second.status]).toEqual([200, 200]);
    expect(await stored(target._id)).toEqual({
      roleId: await roleId(DOCTOR),
      practiceId,
    });
  });

  it("accepts two concurrent calls for the same practice", async () => {
    const target = await createUser(USER);
    const practiceId = fakeObjectId();

    const responses = await Promise.all([
      grant(target._id, { practiceId }),
      grant(target._id, { practiceId }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect((await stored(target._id)).practiceId).toBe(practiceId);
  });

  it("makes a DOCTOR without a practice a member", async () => {
    const target = await createUser(DOCTOR);
    const practiceId = fakeObjectId();

    const response = await grant(target._id, { practiceId });

    expect(response.status).toBe(200);
    expect((await stored(target._id)).practiceId).toBe(practiceId);
  });

  it("refuses an account of another practice with 409 and changes nothing", async () => {
    const target = await createUser(DOCTOR, { practiceId: FIRST_PRACTICE_ID });

    const response = await grant(target._id, { practiceId: fakeObjectId() });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("The account already belongs to another practice");
    expect(await stored(target._id)).toEqual({
      roleId: await roleId(DOCTOR),
      practiceId: FIRST_PRACTICE_ID,
    });
  });

  it("refuses a USER that already has another practice with 409 and keeps its role", async () => {
    const target = await createUser(USER, { practiceId: FIRST_PRACTICE_ID });

    const response = await grant(target._id, { practiceId: fakeObjectId() });

    expect(response.status).toBe(409);
    expect((await stored(target._id)).roleId).toBe(await roleId(USER));
  });

  it("refuses a GOD account with 409 and changes nothing", async () => {
    const target = await createUser(GOD);

    const response = await grant(target._id, { practiceId: fakeObjectId() });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "A GOD account cannot be made a doctor of a practice"
    );
    expect(await stored(target._id)).toEqual({
      roleId: await roleId(GOD),
      practiceId: undefined,
    });
  });

  it("refuses a GOD account even for the practice it is in", async () => {
    const target = await createUser(GOD, { practiceId: FIRST_PRACTICE_ID });

    const response = await grant(target._id, { practiceId: FIRST_PRACTICE_ID });

    expect(response.status).toBe(409);
    expect((await stored(target._id)).roleId).toBe(await roleId(GOD));
  });

  it("answers 404 for an unknown account", async () => {
    const response = await grant(fakeObjectId(), { practiceId: fakeObjectId() });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("User Not Found!");
  });

  it.each([
    ["missing", {}],
    ["null", { practiceId: null }],
    ["a number", { practiceId: 12 }],
    ["empty", { practiceId: "" }],
    ["too short", { practiceId: "abc" }],
    ["not hexadecimal", { practiceId: "zzzzzzzzzzzzzzzzzzzzzzzz" }],
  ])("answers 422 naming practiceId when it is %s", async (_case, body) => {
    const target = await createUser(USER);

    const response = await grant(target._id, body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["practiceId"]);
    expect((await stored(target._id)).roleId).toBe(await roleId(USER));
  });

  it("answers 422 naming id for a malformed user id", async () => {
    const response = await grant("not-an-id", { practiceId: fakeObjectId() });

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });

  it("writes nothing but the role and the practice", async () => {
    const target = await createUser(USER);
    const before = await User.findById(target._id).lean();

    await grant(target._id, {
      practiceId: fakeObjectId(),
      email: "changed@example.test",
      username: "changed",
      roleId: await roleId(GOD),
    });

    const after = await User.findById(target._id).lean();
    expect(after!.email).toBe(before!.email);
    expect(after!.username).toBe(before!.username);
    expect(after!.roleId).toBe(await roleId(DOCTOR));
  });
});

describe("the account's next token", () => {
  it("carries DOCTOR and the practice at the next login", async () => {
    const account = await createAccount();
    const practiceId = fakeObjectId();

    await grant(account.user._id, { practiceId });
    const login = await request(app)
      .post(LOGIN)
      .send({ email: account.email, password: account.password });

    expect(login.status).toBe(200);
    const payload = validateTokenSecure(bearer(login.body.accessToken));
    expect(payload.role.name).toBe(DOCTOR);
    expect(payload.practiceId).toBe(practiceId);
  });

  it("carries DOCTOR and the practice at the next refresh of a token issued before", async () => {
    const account = await createAccount();
    const before = await tokenFor(account.user._id.toString());
    const { refreshToken } = await sessionFor(account.user._id.toString());
    const practiceId = fakeObjectId();

    await grant(account.user._id, { practiceId });
    const refresh = await refreshWith(refreshToken);

    expect(refresh.status).toBe(200);
    const payload = validateTokenSecure(bearer(refresh.body.accessToken));
    expect(payload.role.name).toBe(DOCTOR);
    expect(payload.practiceId).toBe(practiceId);
    expect(validateTokenSecure(bearer(before)).role.name).toBe(USER);
  });
});
