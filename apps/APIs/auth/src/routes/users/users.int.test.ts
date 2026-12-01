import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import Auth from "models/auth";
import User from "models/users";
import {
  actAs,
  app,
  BASE,
  bearer,
  createAccount,
  createUser,
  customRole,
  latestLinkToken,
  request,
  roleByName,
  tokenFor,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const USERS = `${BASE}/users`;
const ME = `${USERS}/me`;
const { GOD, DOCTOR, USER } = DEFAULT_ROLES_NAMES;

const fieldPaths = (body: { fields?: { path: string }[] }) =>
  (body.fields ?? []).map((field) => field.path);

/** An administrator that is not GOD: a custom role with every *_ALL on USERS. */
const actAsUserAdmin = async () => {
  const role = await customRole({
    accessResources: [
      ACCESS_PRIVILEGE.READ_ALL,
      ACCESS_PRIVILEGE.WRITE_ALL,
      ACCESS_PRIVILEGE.DELETE_ALL,
    ].map((accessPrivilege) => ({ accessPrivilege, resource: RESOURCE.USERS })),
  });
  return actAs(role.name);
};

describe("GET /users", () => {
  it("lists accounts without GOD accounts and without passwords", async () => {
    const { auth } = await actAs(GOD);
    const doctor = await createAccount({ roleName: DOCTOR });
    const god = await createUser(GOD);

    const response = await request(app).get(USERS).set("Authorization", auth);

    expect(response.status).toBe(200);
    const ids = response.body.map((user: { _id: string }) => user._id);
    expect(ids).toContain(doctor.user._id.toString());
    expect(ids).not.toContain(god._id.toString());
    expect(JSON.stringify(response.body)).not.toMatch(/password|scrypt/);
  });
});

describe("POST /users", () => {
  const newUser = () => {
    const id = unique();
    return { username: `made-${id}`, email: `made-${id}@example.test` };
  };

  it("creates a USER account when no role is given", async () => {
    const { auth } = await actAs(GOD);
    const body = newUser();

    const response = await request(app)
      .post(USERS)
      .set("Authorization", auth)
      .send(body);

    expect(response.status).toBe(201);
    const user = await User.findOne({ email: body.email }).lean();
    const userRole = await roleByName(USER);
    expect(user!.roleId).toBe(userRole._id.toString());
  });

  it("creates an account with the role given", async () => {
    const { auth } = await actAs(GOD);
    const doctor = await roleByName(DOCTOR);
    const body = { ...newUser(), roleId: doctor._id.toString() };

    await request(app).post(USERS).set("Authorization", auth).send(body);

    const user = await User.findOne({ email: body.email }).lean();
    expect(user!.roleId).toBe(doctor._id.toString());
  });

  it("lets GOD create a GOD account", async () => {
    const { auth } = await actAs(GOD);
    const god = await roleByName(GOD);

    const response = await request(app)
      .post(USERS)
      .set("Authorization", auth)
      .send({ ...newUser(), roleId: god._id.toString() });

    expect(response.status).toBe(201);
  });

  it("answers 403 when a non-GOD administrator gives the GOD role", async () => {
    const { auth } = await actAsUserAdmin();
    const god = await roleByName(GOD);
    const body = { ...newUser(), roleId: god._id.toString() };

    const response = await request(app)
      .post(USERS)
      .set("Authorization", auth)
      .send(body);

    expect(response.status).toBe(403);
    expect(await User.exists({ email: body.email })).toBeNull();
  });

  it("answers 404 for a role that does not exist", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app)
      .post(USERS)
      .set("Authorization", auth)
      .send({ ...newUser(), roleId: fakeObjectId() });

    expect(response.status).toBe(404);
  });

  it("ignores fields the route does not allow", async () => {
    const { auth } = await actAs(GOD);
    const body = { ...newUser(), auths: ["x"], _id: fakeObjectId() };

    await request(app).post(USERS).set("Authorization", auth).send(body);

    const user = await User.findOne({ email: body.email }).lean();
    expect(user!.auths).toEqual([]);
    expect(user!._id.toString()).not.toBe(body._id);
  });

  it.each(["email", "username"] as const)(
    "answers 400 naming %s when it is already used",
    async (field) => {
      const { auth } = await actAs(GOD);
      const existing = await createUser();

      const response = await request(app)
        .post(USERS)
        .set("Authorization", auth)
        .send({ ...newUser(), [field]: existing[field] });

      expect(response.status).toBe(400);
      expect(fieldPaths(response.body)).toEqual([field]);
    }
  );

  it.each([
    ["username is missing", { username: undefined }, "username"],
    ["email is invalid", { email: "nope" }, "email"],
    ["roleId is not an id", { roleId: "nope" }, "roleId"],
  ])("answers 422 naming the field when %s", async (_case, change, field) => {
    const { auth } = await actAs(GOD);

    const response = await request(app)
      .post(USERS)
      .set("Authorization", auth)
      .send({ ...newUser(), ...change });

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });
});

describe("GET /users/me", () => {
  it.each([GOD, DOCTOR, USER])(
    "answers the %s caller's own profile with its role",
    async (roleName) => {
      const account = await createAccount({ roleName });
      const token = await tokenFor(account.user._id.toString());

      const response = await request(app)
        .get(ME)
        .set("Authorization", bearer(token));

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        _id: account.user._id.toString(),
        email: account.email,
        username: account.user.username,
        role: { name: roleName },
        auths: [
          expect.objectContaining({
            _id: account.auth._id.toString(),
            email: account.email,
          }),
        ],
      });
    }
  );

  it("never includes a password or its hash", async () => {
    const account = await createAccount();
    const token = await tokenFor(account.user._id.toString());

    const response = await request(app).get(ME).set("Authorization", bearer(token));

    expect(response.body.auths[0]).not.toHaveProperty("password");
    expect(JSON.stringify(response.body)).not.toMatch(/scrypt/);
  });

  it("answers 404 when the account no longer exists", async () => {
    const { user, auth } = await actAs();
    await User.deleteOne({ _id: user._id });

    const response = await request(app).get(ME).set("Authorization", auth);

    expect(response.status).toBe(404);
  });
});

describe("PATCH /users/me", () => {
  it.each([GOD, DOCTOR, USER])("lets a %s caller change its username", async (roleName) => {
    const { user, auth } = await actAs(roleName);
    const username = `renamed-${unique()}`;

    const response = await request(app)
      .patch(ME)
      .set("Authorization", auth)
      .send({ username });

    expect(response.status).toBe(200);
    expect((await User.findById(user._id).lean())!.username).toBe(username);
  });

  it("ignores a roleId in the body (no self-promotion)", async () => {
    const { user, auth } = await actAs(USER);
    const god = await roleByName(GOD);

    const response = await request(app)
      .patch(ME)
      .set("Authorization", auth)
      .send({ roleId: god._id.toString(), auths: [] });

    expect(response.status).toBe(200);
    const stored = await User.findById(user._id).lean();
    expect(stored!.roleId).toBe(user.roleId);
  });

  it.each([GOD, DOCTOR, USER])(
    "ignores a practiceId in the body of a %s caller (no self-placement)",
    async (roleName) => {
      const { user, auth } = await actAs(roleName);

      const set = await request(app)
        .patch(ME)
        .set("Authorization", auth)
        .send({ practiceId: fakeObjectId() });
      const cleared = await request(app)
        .patch(ME)
        .set("Authorization", auth)
        .send({ practiceId: null });

      expect([set.status, cleared.status]).toEqual([200, 200]);
      const stored = await User.findById(user._id).lean();
      expect(stored).not.toHaveProperty("practiceId");
      expect(stored!.roleId).toBe(user.roleId);
    }
  );

  it("does not clear the caller's own practiceId either", async () => {
    const practiceId = fakeObjectId();
    const user = await createUser(DOCTOR, { practiceId });
    const auth = bearer(await tokenFor(user._id.toString()));

    const response = await request(app)
      .patch(ME)
      .set("Authorization", auth)
      .send({ practiceId: null, username: `kept-practice-${unique()}` });

    expect(response.status).toBe(200);
    expect((await User.findById(user._id).lean())!.practiceId).toBe(practiceId);
  });

  it("changes the login email along with the profile email once the new address is confirmed", async () => {
    const account = await createAccount();
    const userId = account.user._id.toString();
    const token = await tokenFor(userId);
    const email = `moved-${unique()}@example.test`;

    await request(app)
      .patch(ME)
      .set("Authorization", bearer(token))
      .send({ email, currentPassword: account.password });
    const linkToken = await latestLinkToken(userId, "email-change-confirmation");
    await request(app).post(`${BASE}/auth/email/confirm`).send({ token: linkToken });
    const login = await request(app)
      .post(`${BASE}/auth/classic/login`)
      .send({ email, password: account.password });

    expect(login.status).toBe(200);
    expect((await Auth.findById(account.auth._id).lean())!.email).toBe(email);
  });

  it("refuses the email of a pre-created user without an auth and changes nothing", async () => {
    const account = await createAccount();
    const token = await tokenFor(account.user._id.toString());
    const preCreated = await createUser(DOCTOR);
    const preBefore = await User.findById(preCreated._id).lean();
    const callerBefore = await User.findById(account.user._id).lean();

    const response = await request(app)
      .patch(ME)
      .set("Authorization", bearer(token))
      .send({ email: preCreated.email, currentPassword: account.password });

    expect(response.status).toBe(400);
    expect(fieldPaths(response.body)).toEqual(["email"]);
    expect(await User.findById(preCreated._id).lean()).toEqual(preBefore);
    expect(await User.findById(account.user._id).lean()).toEqual(callerBefore);
    expect((await Auth.findById(account.auth._id).lean())!.email).toBe(
      account.email
    );
    expect(await Auth.exists({ email: preCreated.email })).toBeNull();
  });

  it("answers 400 naming email when another account uses it", async () => {
    const account = await createAccount();
    const auth = bearer(await tokenFor(account.user._id.toString()));
    const other = await createAccount();

    const response = await request(app)
      .patch(ME)
      .set("Authorization", auth)
      .send({ email: other.email, currentPassword: account.password });

    expect(response.status).toBe(400);
    expect(fieldPaths(response.body)).toEqual(["email"]);
  });

  it("answers 400 naming username when another account uses it", async () => {
    const { auth } = await actAs();
    const other = await createUser();

    const response = await request(app)
      .patch(ME)
      .set("Authorization", auth)
      .send({ username: other.username });

    expect(response.status).toBe(400);
    expect(fieldPaths(response.body)).toEqual(["username"]);
  });

  it.each([
    ["email is invalid", { email: "nope" }, "email"],
    ["username is blank", { username: "" }, "username"],
    ["username is not a string", { username: { $gt: "" } }, "username"],
  ])("answers 422 naming the field when %s", async (_case, body, field) => {
    const { auth } = await actAs();

    const response = await request(app)
      .patch(ME)
      .set("Authorization", auth)
      .send(body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });
});

describe("GET /users/:id", () => {
  it("answers the user with its role and auths, without passwords", async () => {
    const { auth } = await actAs(GOD);
    const account = await createAccount({ roleName: DOCTOR });

    const response = await request(app)
      .get(`${USERS}/${account.user._id}`)
      .set("Authorization", auth);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      _id: account.user._id.toString(),
      role: { name: DOCTOR },
      auths: [expect.objectContaining({ email: account.email })],
    });
    expect(response.body.auths[0]).not.toHaveProperty("password");
  });

  it("shows a GOD account to a GOD caller", async () => {
    const { auth } = await actAs(GOD);
    const god = await createUser(GOD);

    const response = await request(app)
      .get(`${USERS}/${god._id}`)
      .set("Authorization", auth);

    expect(response.status).toBe(200);
  });

  it("hides a GOD account from a non-GOD administrator", async () => {
    const { auth } = await actAsUserAdmin();
    const god = await createUser(GOD);

    const response = await request(app)
      .get(`${USERS}/${god._id}`)
      .set("Authorization", auth);

    expect(response.status).toBe(404);
  });

  it("answers 404 for an id that matches nothing", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app)
      .get(`${USERS}/${fakeObjectId()}`)
      .set("Authorization", auth);

    expect(response.status).toBe(404);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app).get(`${USERS}/nope`).set("Authorization", auth);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });
});

describe("PATCH /users/:id", () => {
  it("updates the username and email", async () => {
    const { auth } = await actAs(GOD);
    const target = await createAccount();
    const changes = {
      username: `edited-${unique()}`,
      email: `edited-${unique()}@example.test`,
    };

    const response = await request(app)
      .patch(`${USERS}/${target.user._id}`)
      .set("Authorization", auth)
      .send(changes);

    expect(response.status).toBe(200);
    expect(await User.findById(target.user._id).lean()).toMatchObject(changes);
    expect((await Auth.findById(target.auth._id).lean())!.email).toBe(
      changes.email
    );
  });

  it("ignores a roleId in the body", async () => {
    const { auth } = await actAs(GOD);
    const target = await createUser(USER);
    const god = await roleByName(GOD);

    await request(app)
      .patch(`${USERS}/${target._id}`)
      .set("Authorization", auth)
      .send({ roleId: god._id.toString() });

    expect((await User.findById(target._id).lean())!.roleId).toBe(target.roleId);
  });

  it("answers 404 for an id that matches nothing", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app)
      .patch(`${USERS}/${fakeObjectId()}`)
      .set("Authorization", auth)
      .send({ username: `ghost-${unique()}` });

    expect(response.status).toBe(404);
  });

  it("answers 404 when a non-GOD administrator edits a GOD account", async () => {
    const { auth } = await actAsUserAdmin();
    const god = await createUser(GOD);

    const response = await request(app)
      .patch(`${USERS}/${god._id}`)
      .set("Authorization", auth)
      .send({ username: `hijack-${unique()}` });

    expect(response.status).toBe(404);
    expect((await User.findById(god._id).lean())!.username).toBe(god.username);
  });

  it("answers 400 naming username when it is taken", async () => {
    const { auth } = await actAs(GOD);
    const target = await createUser();
    const other = await createUser();

    const response = await request(app)
      .patch(`${USERS}/${target._id}`)
      .set("Authorization", auth)
      .send({ username: other.username });

    expect(response.status).toBe(400);
    expect(fieldPaths(response.body)).toEqual(["username"]);
  });

  it.each([
    ["id is not an object id", "nope", {}, "id"],
    ["email is invalid", undefined, { email: "nope" }, "email"],
  ])("answers 422 naming the field when %s", async (_case, id, body, field) => {
    const { auth } = await actAs(GOD);
    const target = id ?? (await createUser())._id.toString();

    const response = await request(app)
      .patch(`${USERS}/${target}`)
      .set("Authorization", auth)
      .send(body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });
});

describe("DELETE /users/:id", () => {
  it("deletes the user and its auths", async () => {
    const { auth } = await actAs(GOD);
    const target = await createAccount();

    const response = await request(app)
      .delete(`${USERS}/${target.user._id}`)
      .set("Authorization", auth);

    expect(response.status).toBe(200);
    expect(await User.exists({ _id: target.user._id })).toBeNull();
    expect(await Auth.exists({ _id: target.auth._id })).toBeNull();
  });

  it("answers 404 for an id that matches nothing", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app)
      .delete(`${USERS}/${fakeObjectId()}`)
      .set("Authorization", auth);

    expect(response.status).toBe(404);
  });

  it("answers 404 when a non-GOD administrator deletes a GOD account", async () => {
    const { auth } = await actAsUserAdmin();
    const god = await createUser(GOD);

    const response = await request(app)
      .delete(`${USERS}/${god._id}`)
      .set("Authorization", auth);

    expect(response.status).toBe(404);
    expect(await User.exists({ _id: god._id })).not.toBeNull();
  });

  it("answers 409 when the caller deletes its own account", async () => {
    const { user, auth } = await actAs(GOD);

    const response = await request(app)
      .delete(`${USERS}/${user._id}`)
      .set("Authorization", auth);

    expect(response.status).toBe(409);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app).delete(`${USERS}/nope`).set("Authorization", auth);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });
});
