import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import Role from "models/roles";
import User from "models/users";
import {
  actAs,
  app,
  BASE,
  createUser,
  customRole,
  request,
  roleByName,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it, onTestFinished } from "vitest";

useTestDatabase();

const ROLES = `${BASE}/roles`;
const ASSIGN = `${ROLES}/assign-role`;
const { GOD, DOCTOR, USER } = DEFAULT_ROLES_NAMES;

const fieldPaths = (body: { fields?: { path: string }[] }) =>
  (body.fields ?? []).map((field) => field.path);

const readPatients = {
  resource: RESOURCE.PATIENTS,
  accessPrivilege: ACCESS_PRIVILEGE.READ,
};

/** A non-GOD administrator: every *_ALL privilege on ROLES. */
const actAsRoleAdmin = async () => {
  const role = await customRole({
    accessResources: [
      ACCESS_PRIVILEGE.READ_ALL,
      ACCESS_PRIVILEGE.WRITE_ALL,
      ACCESS_PRIVILEGE.DELETE_ALL,
    ].map((accessPrivilege) => ({ accessPrivilege, resource: RESOURCE.ROLES })),
  });
  return actAs(role.name);
};

const stripIds = (accessResources: { resource: string; accessPrivilege: string }[]) =>
  accessResources.map(({ resource, accessPrivilege }) => ({
    resource,
    accessPrivilege,
  }));

describe("GET /roles", () => {
  it("lists the default roles", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app).get(ROLES).set("Authorization", auth);

    expect(response.status).toBe(200);
    expect(response.body.map((role: { name: string }) => role.name)).toEqual(
      expect.arrayContaining([GOD, DOCTOR, USER])
    );
  });
});

describe("POST /roles", () => {
  it("creates a role", async () => {
    const { auth } = await actAs(GOD);
    const name = `nurse-${unique()}`;

    const response = await request(app)
      .post(ROLES)
      .set("Authorization", auth)
      .send({ name, accessResources: [readPatients] });

    expect(response.status).toBe(201);
    const role = await Role.findOne({ name }).lean();
    expect(stripIds(role!.accessResources)).toEqual([readPatients]);
  });

  it("ignores fields the route does not allow", async () => {
    const { auth } = await actAs(GOD);
    const name = `nurse-${unique()}`;

    await request(app)
      .post(ROLES)
      .set("Authorization", auth)
      .send({
        name,
        accessResources: [{ ...readPatients, extra: "x" }],
        createdAt: "2000-01-01",
      });

    const role = await Role.findOne({ name }).lean();
    expect(role!.accessResources[0]).not.toHaveProperty("extra");
    expect(new Date((role as unknown as { createdAt: string }).createdAt).getFullYear()).not.toBe(2000);
  });

  it("answers 400 naming name when it is taken", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app)
      .post(ROLES)
      .set("Authorization", auth)
      .send({ name: DOCTOR, accessResources: [] });

    expect(response.status).toBe(400);
    expect(fieldPaths(response.body)).toEqual(["name"]);
  });

  it.each([
    ["name is missing", { accessResources: [] }, "name"],
    ["name is blank", { name: " ", accessResources: [] }, "name"],
    ["accessResources is missing", { name: "x" }, "accessResources"],
    ["accessResources is not an array", { name: "x", accessResources: "all" }, "accessResources"],
    [
      "a privilege is unknown",
      { name: "x", accessResources: [{ resource: "PATIENTS", accessPrivilege: "ALL" }] },
      "accessResources[0].accessPrivilege",
    ],
    [
      "a resource is unknown",
      { name: "x", accessResources: [{ resource: "BILLING", accessPrivilege: "READ" }] },
      "accessResources[0].resource",
    ],
  ])("answers 422 naming the field when %s", async (_case, body, field) => {
    const { auth } = await actAs(GOD);

    const response = await request(app)
      .post(ROLES)
      .set("Authorization", auth)
      .send(body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });
});

describe("GET /roles/:id", () => {
  it("answers the role", async () => {
    const { auth } = await actAs(GOD);
    const doctor = await roleByName(DOCTOR);

    const response = await request(app)
      .get(`${ROLES}/${doctor._id}`)
      .set("Authorization", auth);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ name: DOCTOR });
  });

  it("answers 404 for an id that matches nothing", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app)
      .get(`${ROLES}/${fakeObjectId()}`)
      .set("Authorization", auth);

    expect(response.status).toBe(404);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app).get(`${ROLES}/nope`).set("Authorization", auth);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });
});

describe("PATCH /roles/:id", () => {
  it("renames a custom role and replaces its access resources", async () => {
    const { auth } = await actAs(GOD);
    const role = await customRole();
    const name = `renamed-${unique()}`;

    const response = await request(app)
      .patch(`${ROLES}/${role._id}`)
      .set("Authorization", auth)
      .send({ name, accessResources: [readPatients] });

    expect(response.status).toBe(200);
    const stored = await Role.findById(role._id).lean();
    expect(stored!.name).toBe(name);
    expect(stripIds(stored!.accessResources)).toEqual([readPatients]);
  });

  it("changes the DOCTOR role's access resources", async () => {
    const { auth } = await actAs(GOD);
    const doctor = await roleByName(DOCTOR);
    const accessResources = stripIds(doctor.accessResources);
    // Put it back for the other tests of this file, whatever happens.
    onTestFinished(async () => {
      await Role.updateOne({ _id: doctor._id }, { accessResources });
    });

    const response = await request(app)
      .patch(`${ROLES}/${doctor._id}`)
      .set("Authorization", auth)
      .send({ accessResources: accessResources.slice(1) });

    expect(response.status).toBe(200);
    const stored = await Role.findById(doctor._id).lean();
    expect(stored!.accessResources).toHaveLength(accessResources.length - 1);
  });

  it.each([DOCTOR, USER])("answers 409 when renaming the default role %s", async (name) => {
    const { auth } = await actAs(GOD);
    const role = await roleByName(name);

    const response = await request(app)
      .patch(`${ROLES}/${role._id}`)
      .set("Authorization", auth)
      .send({ name: `not-${name}` });

    expect(response.status).toBe(409);
    expect((await Role.findById(role._id).lean())!.name).toBe(name);
  });

  it("answers 409 for any change to the GOD role", async () => {
    const { auth } = await actAs(GOD);
    const god = await roleByName(GOD);

    const response = await request(app)
      .patch(`${ROLES}/${god._id}`)
      .set("Authorization", auth)
      .send({ accessResources: [] });

    expect(response.status).toBe(409);
  });

  it("answers 400 naming name when it is taken", async () => {
    const { auth } = await actAs(GOD);
    const role = await customRole();

    const response = await request(app)
      .patch(`${ROLES}/${role._id}`)
      .set("Authorization", auth)
      .send({ name: USER });

    expect(response.status).toBe(400);
    expect(fieldPaths(response.body)).toEqual(["name"]);
  });

  it("answers 404 for an id that matches nothing", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app)
      .patch(`${ROLES}/${fakeObjectId()}`)
      .set("Authorization", auth)
      .send({ name: `ghost-${unique()}` });

    expect(response.status).toBe(404);
  });

  it.each([
    ["id is not an object id", "nope", {}, "id"],
    [
      "a resource is unknown",
      undefined,
      { accessResources: [{ resource: "BILLING", accessPrivilege: "READ" }] },
      "accessResources[0].resource",
    ],
  ])("answers 422 naming the field when %s", async (_case, id, body, field) => {
    const { auth } = await actAs(GOD);
    const target = id ?? (await customRole())._id.toString();

    const response = await request(app)
      .patch(`${ROLES}/${target}`)
      .set("Authorization", auth)
      .send(body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });
});

describe("DELETE /roles/:id", () => {
  it("deletes a custom role nobody holds", async () => {
    const { auth } = await actAs(GOD);
    const role = await customRole();

    const response = await request(app)
      .delete(`${ROLES}/${role._id}`)
      .set("Authorization", auth);

    expect(response.status).toBe(200);
    expect(await Role.exists({ _id: role._id })).toBeNull();
  });

  it.each([GOD, DOCTOR, USER])("answers 409 for the default role %s", async (name) => {
    const { auth } = await actAs(GOD);
    const role = await roleByName(name);

    const response = await request(app)
      .delete(`${ROLES}/${role._id}`)
      .set("Authorization", auth);

    expect(response.status).toBe(409);
    expect(await Role.exists({ _id: role._id })).not.toBeNull();
  });

  it("answers 409 for a role still assigned to a user", async () => {
    const { auth } = await actAs(GOD);
    const role = await customRole();
    await createUser(role.name);

    const response = await request(app)
      .delete(`${ROLES}/${role._id}`)
      .set("Authorization", auth);

    expect(response.status).toBe(409);
  });

  it("answers 404 for an id that matches nothing", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app)
      .delete(`${ROLES}/${fakeObjectId()}`)
      .set("Authorization", auth);

    expect(response.status).toBe(404);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const { auth } = await actAs(GOD);

    const response = await request(app).delete(`${ROLES}/nope`).set("Authorization", auth);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });
});

describe("POST /roles/assign-role", () => {
  const assign = (auth: string, userId: unknown, roleId: unknown) =>
    request(app).post(ASSIGN).set("Authorization", auth).send({ userId, roleId });

  it("gives a user the DOCTOR role", async () => {
    const { auth } = await actAs(GOD);
    const target = await createUser(USER);
    const doctor = await roleByName(DOCTOR);

    const response = await assign(auth, target._id.toString(), doctor._id.toString());

    expect(response.status).toBe(200);
    expect((await User.findById(target._id).lean())!.roleId).toBe(
      doctor._id.toString()
    );
  });

  it("lets GOD give the GOD role", async () => {
    const { auth } = await actAs(GOD);
    const target = await createUser(USER);
    const god = await roleByName(GOD);

    const response = await assign(auth, target._id.toString(), god._id.toString());

    expect(response.status).toBe(200);
  });

  it("answers 403 when a non-GOD administrator gives the GOD role", async () => {
    const { auth } = await actAsRoleAdmin();
    const target = await createUser(USER);
    const god = await roleByName(GOD);

    const response = await assign(auth, target._id.toString(), god._id.toString());

    expect(response.status).toBe(403);
    expect((await User.findById(target._id).lean())!.roleId).toBe(target.roleId);
  });

  it("answers 404 when a non-GOD administrator changes a GOD account", async () => {
    const { auth } = await actAsRoleAdmin();
    const god = await createUser(GOD);
    const userRole = await roleByName(USER);

    const response = await assign(auth, god._id.toString(), userRole._id.toString());

    expect(response.status).toBe(404);
    expect((await User.findById(god._id).lean())!.roleId).toBe(god.roleId);
  });

  it("answers 409 when the caller changes its own role", async () => {
    const { user, auth } = await actAs(GOD);
    const userRole = await roleByName(USER);

    const response = await assign(auth, user._id.toString(), userRole._id.toString());

    expect(response.status).toBe(409);
  });

  it("answers 404 for a user that does not exist", async () => {
    const { auth } = await actAs(GOD);
    const doctor = await roleByName(DOCTOR);

    const response = await assign(auth, fakeObjectId(), doctor._id.toString());

    expect(response.status).toBe(404);
  });

  it("answers 404 for a role that does not exist", async () => {
    const { auth } = await actAs(GOD);
    const target = await createUser();

    const response = await assign(auth, target._id.toString(), fakeObjectId());

    expect(response.status).toBe(404);
  });

  it.each([
    ["userId is missing", undefined, fakeObjectId(), "userId"],
    ["roleId is not an id", fakeObjectId(), "nope", "roleId"],
    ["roleId is an array", fakeObjectId(), [fakeObjectId()], "roleId"],
  ])("answers 422 naming the field when %s", async (_case, userId, roleId, field) => {
    const { auth } = await actAs(GOD);

    const response = await assign(auth, userId, roleId);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });
});
