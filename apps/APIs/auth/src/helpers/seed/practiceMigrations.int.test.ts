import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import {
  DEFAULT_ROLES_NAMES,
  doctorRole,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
import AppliedMigration from "models/appliedMigrations";
import Auth from "models/auth";
import Role from "models/roles";
import User from "models/users";
import { createUser, unique, useTestDatabase } from "test/helpers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";

import { seed, seedDefaultRoles } from ".";
import {
  ASSIGN_FIRST_PRACTICE,
  DOCTOR_ROLE_PRACTICES_ACCESS,
  migratePractices,
} from "./practiceMigrations";
import { runOnce } from "./runOnce";

useTestDatabase({ seedRoles: false });

const { GOD, DOCTOR, USER } = DEFAULT_ROLES_NAMES;
const OTHER_PRACTICE = "0123456789abcdef01234567";

const accessKeys = (
  accessResources: { resource: string; accessPrivilege: string }[]
) =>
  accessResources
    .map((entry) => `${entry.resource}:${entry.accessPrivilege}`)
    .sort();

const doctorKeys = async () =>
  accessKeys((await Role.findOne({ name: DOCTOR }).lean())!.accessResources);

const practiceOf = async (id: unknown) =>
  (await User.findById(id).lean())!.practiceId;

/**
 * A DOCTOR role as databases seeded before practices existed have it (so
 * also without AVAILABILITY, which came later, in build step 5a).
 */
const preStep2DoctorRole = () => ({
  name: DOCTOR,
  accessResources: doctorRole.accessResources.filter(
    (entry) =>
      entry.resource !== RESOURCE.PRACTICES &&
      entry.resource !== RESOURCE.AVAILABILITY
  ),
});

// Every test starts from an empty database (this file only).
beforeEach(async () => {
  await Promise.all([
    Role.deleteMany({}),
    User.deleteMany({}),
    Auth.deleteMany({}),
    AppliedMigration.deleteMany({}),
  ]);
});

describe("runOnce", () => {
  it("runs a migration and records its name", async () => {
    const migrate = vi.fn(async () => undefined);

    expect(await runOnce("test-migration", migrate)).toBe(true);

    expect(migrate).toHaveBeenCalledOnce();
    expect(await AppliedMigration.findById("test-migration").lean()).toMatchObject({
      appliedAt: expect.any(Date),
    });
  });

  it("never runs a recorded migration again", async () => {
    const migrate = vi.fn(async () => undefined);
    await runOnce("test-migration", migrate);

    expect(await runOnce("test-migration", migrate)).toBe(false);

    expect(migrate).toHaveBeenCalledOnce();
  });

  it("records nothing when the migration fails, so the next start tries again", async () => {
    await expect(
      runOnce("failing", async () => {
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");

    expect(await AppliedMigration.exists({ _id: "failing" })).toBeNull();
  });

  it("is safe when two instances run it together", async () => {
    const migrate = vi.fn(async () => undefined);

    const results = await Promise.all([
      runOnce("concurrent", migrate),
      runOnce("concurrent", migrate),
    ]);

    expect(results.every((ran) => typeof ran === "boolean")).toBe(true);
    expect(await AppliedMigration.countDocuments({ _id: "concurrent" })).toBe(1);
  });
});

describe("DOCTOR role gains PRACTICES access on an existing database", () => {
  it("adds READ and WRITE on PRACTICES, keeping every other entry", async () => {
    await Role.create(preStep2DoctorRole());
    const before = await doctorKeys();

    await seedDefaultRoles();
    await migratePractices();

    const after = await doctorKeys();
    expect(after).toEqual([...before, "PRACTICES:READ", "PRACTICES:WRITE"].sort());
    expect(after).toEqual(
      accessKeys(doctorRole.accessResources).filter(
        (entry) => !entry.startsWith("AVAILABILITY:")
      )
    );
  });

  it("keeps entries an admin added and adds only what is missing", async () => {
    await Role.create({
      name: DOCTOR,
      accessResources: [
        { resource: RESOURCE.PATIENTS, accessPrivilege: ACCESS_PRIVILEGE.READ_ALL },
        { resource: RESOURCE.USERS, accessPrivilege: ACCESS_PRIVILEGE.READ_ALL },
        { resource: RESOURCE.PRACTICES, accessPrivilege: ACCESS_PRIVILEGE.READ },
      ],
    });

    await migratePractices();

    expect(await doctorKeys()).toEqual([
      "PATIENTS:READ_ALL",
      "PRACTICES:READ",
      "PRACTICES:WRITE",
      "USERS:READ_ALL",
    ]);
  });

  it("keeps the role's id", async () => {
    const role = await Role.create(preStep2DoctorRole());

    await migratePractices();

    expect((await Role.findOne({ name: DOCTOR }).lean())!._id).toEqual(role._id);
  });

  it("runs once: PRACTICES access an admin removed later does not come back", async () => {
    await Role.create(preStep2DoctorRole());
    await migratePractices();
    await Role.updateOne(
      { name: DOCTOR },
      { $pull: { accessResources: { resource: RESOURCE.PRACTICES } } }
    );

    const second = await migratePractices();

    expect(second.doctorRole).toBe(false);
    expect((await doctorKeys()).some((key) => key.startsWith("PRACTICES:"))).toBe(false);
  });

  it("finds nothing to add on a fresh database and still records the migration", async () => {
    await seedDefaultRoles();

    await migratePractices();

    expect(await doctorKeys()).toEqual(accessKeys(doctorRole.accessResources));
    expect(await AppliedMigration.exists({ _id: DOCTOR_ROLE_PRACTICES_ACCESS })).toBeTruthy();
  });
});

describe("existing GOD and DOCTOR accounts go into the first practice, once", () => {
  it("assigns GOD and DOCTOR, skips USER and accounts that already have a practice", async () => {
    await seedDefaultRoles();
    const god = await createUser(GOD);
    const doctor = await createUser(DOCTOR);
    const user = await createUser(USER);
    const placed = await createUser(DOCTOR, { practiceId: OTHER_PRACTICE });
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);

    const result = await migratePractices();

    expect(result.firstPractice).toBe(true);
    expect(await practiceOf(god._id)).toBe(FIRST_PRACTICE_ID);
    expect(await practiceOf(doctor._id)).toBe(FIRST_PRACTICE_ID);
    expect(await practiceOf(user._id)).toBeUndefined();
    expect(await practiceOf(placed._id)).toBe(OTHER_PRACTICE);
    expect(info).toHaveBeenCalledWith(
      `First practice migration: 2 GOD and DOCTOR accounts placed in ${FIRST_PRACTICE_ID}`
    );
    info.mockRestore();
  });

  it("does nothing at the second start, even after an admin cleared a doctor's practice", async () => {
    await seedDefaultRoles();
    const doctor = await createUser(DOCTOR);
    await migratePractices();
    await User.updateOne({ _id: doctor._id }, { $unset: { practiceId: "" } });
    const newDoctor = await createUser(DOCTOR);

    const second = await migratePractices();

    expect(second).toEqual({ doctorRole: false, firstPractice: false });
    expect(await practiceOf(doctor._id)).toBeUndefined();
    expect(await practiceOf(newDoctor._id)).toBeUndefined();
  });

  it("records the migration by name in appliedmigrations", async () => {
    await seedDefaultRoles();

    await migratePractices();

    const names = (await AppliedMigration.find().lean()).map(({ _id }) => _id).sort();
    expect(names).toEqual([ASSIGN_FIRST_PRACTICE, DOCTOR_ROLE_PRACTICES_ACCESS].sort());
    expect(AppliedMigration.collection.collectionName).toBe("appliedmigrations");
  });

  it("runs as part of seed, on each new database", async () => {
    await seedDefaultRoles();
    const doctor = await createUser(DOCTOR);

    await seed({ USER_EMAIL: "", USER_PASSWORD: "", USER_USERNAME: "" });
    expect(await practiceOf(doctor._id)).toBe(FIRST_PRACTICE_ID);
    await User.updateOne({ _id: doctor._id }, { $unset: { practiceId: "" } });
    await seed({ USER_EMAIL: "", USER_PASSWORD: "", USER_USERNAME: "" });

    expect(await practiceOf(doctor._id)).toBeUndefined();
    // The two practice migrations and the availability one (build step 5a).
    expect(await AppliedMigration.countDocuments()).toBe(3);
  });

  it("gives the root account seeded on a fresh database the first practice", async () => {
    const email = `root-${unique()}@example.test`;

    await seed({ USER_EMAIL: email, USER_PASSWORD: "pw", USER_USERNAME: `root-${unique()}` });

    expect((await User.findOne({ email }).lean())!.practiceId).toBe(FIRST_PRACTICE_ID);
  });
});
