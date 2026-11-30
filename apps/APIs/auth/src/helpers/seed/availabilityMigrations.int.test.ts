import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import {
  DEFAULT_ROLES_NAMES,
  doctorRole,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import AppliedMigration from "models/appliedMigrations";
import Role from "models/roles";
import { useTestDatabase } from "test/helpers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";

import { seed, seedDefaultRoles } from ".";
import {
  DOCTOR_ROLE_AVAILABILITY_ACCESS,
  migrateAvailabilityAccess,
} from "./availabilityMigrations";

useTestDatabase({ seedRoles: false });

const { DOCTOR, GOD, USER } = DEFAULT_ROLES_NAMES;

const accessKeys = (
  accessResources: { resource: string; accessPrivilege: string }[]
) =>
  accessResources
    .map((entry) => `${entry.resource}:${entry.accessPrivilege}`)
    .sort();

const keysOf = async (name: string) =>
  accessKeys((await Role.findOne({ name }).lean())!.accessResources);

/** The DOCTOR role as databases seeded before build step 5a have it. */
const preStep5DoctorRole = () => ({
  name: DOCTOR,
  accessResources: doctorRole.accessResources.filter(
    (entry) => entry.resource !== RESOURCE.AVAILABILITY
  ),
});

beforeEach(async () => {
  await Promise.all([Role.deleteMany({}), AppliedMigration.deleteMany({})]);
});

describe("DOCTOR role gains AVAILABILITY access on an existing database, once", () => {
  it("adds READ and WRITE on AVAILABILITY, keeping every other entry", async () => {
    await Role.create(preStep5DoctorRole());
    const before = await keysOf(DOCTOR);
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);

    const result = await migrateAvailabilityAccess();

    expect(result).toEqual({ doctorRole: true });
    const after = await keysOf(DOCTOR);
    expect(after).toEqual(
      [...before, "AVAILABILITY:READ", "AVAILABILITY:WRITE"].sort()
    );
    expect(after).toEqual(accessKeys(doctorRole.accessResources));
    expect(info).toHaveBeenCalledWith(
      "DOCTOR role gained AVAILABILITY:READ, AVAILABILITY:WRITE"
    );
    info.mockRestore();
  });

  it("keeps entries an admin added and adds only what is missing", async () => {
    await Role.create({
      name: DOCTOR,
      accessResources: [
        { resource: RESOURCE.USERS, accessPrivilege: ACCESS_PRIVILEGE.READ_ALL },
        { resource: RESOURCE.AVAILABILITY, accessPrivilege: ACCESS_PRIVILEGE.READ },
      ],
    });

    await migrateAvailabilityAccess();

    expect(await keysOf(DOCTOR)).toEqual([
      "AVAILABILITY:READ",
      "AVAILABILITY:WRITE",
      "USERS:READ_ALL",
    ]);
  });

  it("keeps the role's id and never touches GOD or USER", async () => {
    const role = await Role.create(preStep5DoctorRole());
    await Role.create({
      name: USER,
      accessResources: [],
    });
    await Role.create({
      name: GOD,
      accessResources: [{ resource: RESOURCE["*"], accessPrivilege: ACCESS_PRIVILEGE["*"] }],
    });

    await migrateAvailabilityAccess();

    expect((await Role.findOne({ name: DOCTOR }).lean())!._id).toEqual(role._id);
    expect(await keysOf(USER)).toEqual([]);
    expect(await keysOf(GOD)).toEqual(["*:*"]);
  });

  it("runs once: AVAILABILITY access an admin removed later does not come back", async () => {
    await Role.create(preStep5DoctorRole());
    await migrateAvailabilityAccess();
    await Role.updateOne(
      { name: DOCTOR },
      { $pull: { accessResources: { resource: RESOURCE.AVAILABILITY } } }
    );

    const second = await migrateAvailabilityAccess();

    expect(second).toEqual({ doctorRole: false });
    expect(
      (await keysOf(DOCTOR)).some((key) => key.startsWith("AVAILABILITY:"))
    ).toBe(false);
  });

  it("does not add an entry twice when two instances run it together", async () => {
    await Role.create(preStep5DoctorRole());

    await Promise.all([migrateAvailabilityAccess(), migrateAvailabilityAccess()]);

    const keys = await keysOf(DOCTOR);
    expect(keys.filter((key) => key === "AVAILABILITY:READ")).toHaveLength(1);
    expect(keys.filter((key) => key === "AVAILABILITY:WRITE")).toHaveLength(1);
  });

  it("finds nothing to add on a fresh database and still records the migration", async () => {
    await seedDefaultRoles();

    await migrateAvailabilityAccess();

    expect(await keysOf(DOCTOR)).toEqual(accessKeys(doctorRole.accessResources));
    expect(
      await AppliedMigration.exists({ _id: DOCTOR_ROLE_AVAILABILITY_ACCESS })
    ).toBeTruthy();
  });

  it("does nothing without a DOCTOR role", async () => {
    expect(await migrateAvailabilityAccess()).toEqual({ doctorRole: true });
    expect(await Role.countDocuments()).toBe(0);
  });

  it("runs as part of seed", async () => {
    await Role.create(preStep5DoctorRole());

    await seed({ USER_EMAIL: "", USER_PASSWORD: "", USER_USERNAME: "" });

    expect(await keysOf(DOCTOR)).toEqual(accessKeys(doctorRole.accessResources));
    expect(
      await AppliedMigration.exists({ _id: DOCTOR_ROLE_AVAILABILITY_ACCESS })
    ).toBeTruthy();
  });
});
