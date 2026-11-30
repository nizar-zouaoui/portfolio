/**
 * One-off start-up migration of build step 5a (working hours and booking
 * settings), run once per database through `runOnce` (recorded in the
 * `appliedmigrations` collection), exactly like `doctor-role-practices-access`:
 *
 * - `doctor-role-availability-access`: the DOCTOR role of a database seeded
 *   before step 5a gains READ and WRITE on AVAILABILITY. Entries an admin
 *   added are kept; nothing is removed.
 *
 * Because it runs only once, an admin who later removes AVAILABILITY access
 * from DOCTOR does not see it come back at the next start.
 */
import { IAccessResource } from "@nizar-repo/auth-types";
import {
  DEFAULT_ROLES_NAMES,
  doctorAvailabilityAccessResources,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import Role from "models/roles";

import logger from "helpers/logger";

import { runOnce } from "./runOnce";

export const DOCTOR_ROLE_AVAILABILITY_ACCESS = "doctor-role-availability-access";

const key = ({ resource, accessPrivilege }: IAccessResource) =>
  `${resource}:${accessPrivilege}`;

/** Adds the AVAILABILITY entries the DOCTOR role is missing. Returns how many. */
export const addAvailabilityAccessToDoctorRole = async (): Promise<number> => {
  const doctor = await Role.findOne({ name: DEFAULT_ROLES_NAMES.DOCTOR });
  if (!doctor) return 0;
  const current = new Set(
    (doctor.accessResources as IAccessResource[]).map(key)
  );
  const missing = doctorAvailabilityAccessResources.filter(
    (entry) => !current.has(key(entry))
  );
  if (missing.length === 0) return 0;
  // Pushed only while the role still lacks the entry, so a concurrent run
  // cannot add it twice.
  for (const entry of missing)
    await Role.updateOne(
      { _id: doctor._id, accessResources: { $not: { $elemMatch: entry } } },
      { $push: { accessResources: entry } }
    );
  logger.info(`DOCTOR role gained ${missing.map(key).join(", ")}`);
  return missing.length;
};

/** Runs the availability migration if it has not run on this database yet. */
export const migrateAvailabilityAccess = async () => ({
  doctorRole: await runOnce(
    DOCTOR_ROLE_AVAILABILITY_ACCESS,
    addAvailabilityAccessToDoctorRole
  ),
});
