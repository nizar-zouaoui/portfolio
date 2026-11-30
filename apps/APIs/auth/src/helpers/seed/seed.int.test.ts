import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import {
  DEFAULT_ROLES_NAMES,
  doctorRole,
  userRole,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
import AppliedMigration from "models/appliedMigrations";
import Auth from "models/auth";
import Role from "models/roles";
import User from "models/users";
import { app, BASE, request, unique, useTestDatabase } from "test/helpers";
import { beforeEach, describe, expect, it } from "vitest";

import { verifyPassword } from "helpers/password";

import { clientPasswordDigest, seed, seedDefaultRoles } from ".";

useTestDatabase({ seedRoles: false });

const { GOD, DOCTOR, USER } = DEFAULT_ROLES_NAMES;

const rootEnv = () => {
  const id = unique();
  return {
    USER_EMAIL: `root-${id}@example.test`,
    USER_PASSWORD: `root-password-${id}`,
    USER_USERNAME: `root-${id}`,
  };
};

const accessKeys = (
  accessResources: { resource: string; accessPrivilege: string }[]
) =>
  accessResources
    .map((entry) => `${entry.resource}:${entry.accessPrivilege}`)
    .sort();

const legacyUserRole = {
  name: USER,
  accessResources: [{ resource: RESOURCE["*"], accessPrivilege: ACCESS_PRIVILEGE.READ }],
};

const login = (email: string, password: string) =>
  request(app)
    .post(`${BASE}/auth/classic/login`)
    .send({ email, password: clientPasswordDigest(password) });

// Every test starts from an empty database (this file only).
beforeEach(async () => {
  await Promise.all([
    Role.deleteMany({}),
    User.deleteMany({}),
    Auth.deleteMany({}),
    AppliedMigration.deleteMany({}),
  ]);
});

describe("seedDefaultRoles", () => {
  it("creates GOD, DOCTOR and USER", async () => {
    await seedDefaultRoles();

    const names = (await Role.find().lean()).map((role) => role.name).sort();
    expect(names).toEqual([DOCTOR, GOD, USER]);
  });

  it("is idempotent", async () => {
    await seedDefaultRoles();
    await seedDefaultRoles();

    expect(await Role.countDocuments()).toBe(3);
  });

  it("gives DOCTOR every clinic privilege, its own practice and nothing on users or roles", async () => {
    await seedDefaultRoles();

    const doctor = await Role.findOne({ name: DOCTOR }).lean();
    const resources = new Set(
      doctor!.accessResources.map((entry) => entry.resource)
    );
    expect(resources).toEqual(
      new Set([
        RESOURCE.PATIENTS,
        RESOURCE.ACTS,
        RESOURCE.APPOINTMENTS,
        RESOURCE.MEDICAL_HISTORIES,
        RESOURCE.PRACTICES,
        RESOURCE.AVAILABILITY,
      ])
    );
    // Its own working hours and booking settings: READ and WRITE only.
    expect(
      accessKeys(doctor!.accessResources).filter((entry) =>
        entry.startsWith("AVAILABILITY:")
      )
    ).toEqual(["AVAILABILITY:READ", "AVAILABILITY:WRITE"]);
    // Only its own practice: no READ_ALL or WRITE_ALL on PRACTICES.
    expect(
      accessKeys(doctor!.accessResources).filter((entry) =>
        entry.startsWith("PRACTICES:")
      )
    ).toEqual(["PRACTICES:READ", "PRACTICES:WRITE"]);
    expect(doctor!.accessResources).toContainEqual(
      expect.objectContaining({
        resource: RESOURCE.PATIENTS,
        accessPrivilege: ACCESS_PRIVILEGE.READ_ALL,
      })
    );
  });

  it("gives USER no privilege at all", async () => {
    await seedDefaultRoles();

    const user = await Role.findOne({ name: USER }).lean();
    expect(user!.accessResources).toEqual([]);
  });

  it("adds DOCTOR to a database seeded before it existed", async () => {
    await Role.create({
      name: GOD,
      accessResources: [{ resource: RESOURCE["*"], accessPrivilege: ACCESS_PRIVILEGE["*"] }],
    });
    await Role.create(legacyUserRole);

    await seedDefaultRoles();

    const doctor = await Role.findOne({ name: DOCTOR }).lean();
    expect(accessKeys(doctor!.accessResources)).toEqual(
      accessKeys(doctorRole.accessResources)
    );
  });

  it("removes the legacy wildcard from an existing USER role, keeping its id", async () => {
    const legacy = await Role.create(legacyUserRole);

    await seedDefaultRoles();

    const user = await Role.findById(legacy._id).lean();
    expect(accessKeys(user!.accessResources)).toEqual(
      accessKeys(userRole.accessResources)
    );
  });

  it("keeps changes an admin made to the DOCTOR role", async () => {
    await Role.create({
      name: DOCTOR,
      accessResources: [{ resource: RESOURCE.PATIENTS, accessPrivilege: ACCESS_PRIVILEGE.READ_ALL }],
    });

    await seedDefaultRoles();

    const doctor = await Role.findOne({ name: DOCTOR }).lean();
    expect(accessKeys(doctor!.accessResources)).toEqual(["PATIENTS:READ_ALL"]);
  });

  it("restores the full access of GOD if it was changed", async () => {
    await Role.create({ name: GOD, accessResources: [] });

    await seedDefaultRoles();

    const god = await Role.findOne({ name: GOD }).lean();
    expect(accessKeys(god!.accessResources)).toEqual(["*:*"]);
  });

  it("leaves accounts alone when migrating roles", async () => {
    const legacy = await Role.create(legacyUserRole);
    const account = await User.create({
      email: `kept-${unique()}@example.test`,
      username: `kept-${unique()}`,
      roleId: legacy._id.toString(),
    });

    await seedDefaultRoles();

    expect(await User.findById(account._id).lean()).toMatchObject({
      roleId: legacy._id.toString(),
      email: account.email,
      username: account.username,
    });
  });
});

describe("seed (root account)", () => {
  it("creates a GOD root account storing a scrypt hash of the browser digest", async () => {
    const env = rootEnv();

    await seed(env);

    const user = await User.findOne({ email: env.USER_EMAIL }).lean();
    const god = await Role.findOne({ name: GOD }).lean();
    const auth = await Auth.findOne({ email: env.USER_EMAIL }).lean();
    expect(user!.roleId).toBe(god!._id.toString());
    expect(user!.practiceId).toBe(FIRST_PRACTICE_ID);
    expect(user!.auths).toEqual([auth!._id.toString()]);
    expect(auth!.password).toMatch(/^scrypt\$/);
    const check = await verifyPassword(
      clientPasswordDigest(env.USER_PASSWORD),
      auth!.password
    );
    expect(check.valid).toBe(true);
  });

  it("lets the root account log in with what the browser sends", async () => {
    const env = rootEnv();
    await seed(env);

    const response = await login(env.USER_EMAIL, env.USER_PASSWORD);

    expect(response.status).toBe(200);
  });

  it("puts the first practice in the root account's token", async () => {
    const env = rootEnv();
    await seed(env);

    const response = await login(env.USER_EMAIL, env.USER_PASSWORD);
    const payload = JSON.parse(
      Buffer.from(response.body.accessToken.split(".")[1], "base64url").toString()
    );

    expect(payload.practiceId).toBe(FIRST_PRACTICE_ID);
  });

  it("is idempotent and does not touch an existing root password", async () => {
    const env = rootEnv();
    await seed(env);
    const before = await Auth.findOne({ email: env.USER_EMAIL }).lean();

    await seed(env);

    expect(await User.countDocuments({ email: env.USER_EMAIL })).toBe(1);
    expect(await Auth.countDocuments({ email: env.USER_EMAIL })).toBe(1);
    const after = await Auth.findOne({ email: env.USER_EMAIL }).lean();
    expect(after!.password).toBe(before!.password);
  });

  it("keeps a root account made by the old seed working and upgrades it at login", async () => {
    const env = rootEnv();
    await seedDefaultRoles();
    const god = await Role.findOne({ name: GOD });
    // What the old seed wrote: the SHA-256 digest of USER_PASSWORD, as is.
    const user = await User.create({
      email: env.USER_EMAIL,
      username: env.USER_USERNAME,
      roleId: god!._id.toString(),
    });
    const auth = await Auth.create({
      email: env.USER_EMAIL,
      password: clientPasswordDigest(env.USER_PASSWORD),
      userId: user._id.toString(),
    });
    await User.updateOne({ _id: user._id }, { auths: [auth._id.toString()] });

    await seed(env);
    const response = await login(env.USER_EMAIL, env.USER_PASSWORD);

    expect(response.status).toBe(200);
    const stored = await Auth.findById(auth._id).lean();
    expect(stored!.password).toMatch(/^scrypt\$/);
  });

  it("seeds no account when the root variables are missing", async () => {
    await seed({ USER_EMAIL: "", USER_PASSWORD: "", USER_USERNAME: "" });

    expect(await User.countDocuments()).toBe(0);
    expect(await Role.countDocuments()).toBe(3);
  });
});
