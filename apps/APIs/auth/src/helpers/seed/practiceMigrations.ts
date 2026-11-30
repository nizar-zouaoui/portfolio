/**
 * One-off start-up migrations of build step 2a (practices), each run once per
 * database through `runOnce` (recorded in the `appliedmigrations`
 * collection):
 *
 * - `doctor-role-practices-access`: the DOCTOR role of a database seeded
 *   before practices existed gains READ and WRITE on PRACTICES. Entries an
 *   admin added are kept; nothing is removed.
 * - `assign-first-practice`: every existing GOD or DOCTOR account without a
 *   practiceId is placed in the first practice (FIRST_PRACTICE_ID). USER
 *   accounts and accounts that already have a practice are left alone.
 *
 * Because each runs only once, an admin who later removes PRACTICES access
 * from DOCTOR, or clears a doctor's practiceId, does not see it come back at
 * the next start.
 */
import { IAccessResource } from "@nizar-repo/auth-types";
import {
  DEFAULT_ROLES_NAMES,
  doctorPracticeAccessResources,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
import Role from "models/roles";
import User from "models/users";

import logger from "helpers/logger";

import { runOnce } from "./runOnce";

export const DOCTOR_ROLE_PRACTICES_ACCESS = "doctor-role-practices-access";
export const ASSIGN_FIRST_PRACTICE = "assign-first-practice";

const key = ({ resource, accessPrivilege }: IAccessResource) =>
  `${resource}:${accessPrivilege}`;

/** Adds the PRACTICES entries the DOCTOR role is missing. Returns how many. */
export const addPracticesAccessToDoctorRole = async (): Promise<number> => {
  const doctor = await Role.findOne({ name: DEFAULT_ROLES_NAMES.DOCTOR });
  if (!doctor) return 0;
  const current = new Set(
    (doctor.accessResources as IAccessResource[]).map(key)
  );
  const missing = doctorPracticeAccessResources.filter(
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

/** Gives FIRST_PRACTICE_ID to GOD and DOCTOR accounts without a practice. */
export const assignFirstPractice = async (): Promise<number> => {
  const roles = await Role.find(
    { name: { $in: [DEFAULT_ROLES_NAMES.GOD, DEFAULT_ROLES_NAMES.DOCTOR] } },
    { _id: 1 }
  ).lean();
  if (roles.length === 0) return 0;
  const { modifiedCount } = await User.updateMany(
    {
      roleId: { $in: roles.map(({ _id }) => _id.toString()) },
      practiceId: null,
    },
    { $set: { practiceId: FIRST_PRACTICE_ID } }
  );
  logger.info(
    `First practice migration: ${modifiedCount} GOD and DOCTOR accounts placed in ${FIRST_PRACTICE_ID}`
  );
  return modifiedCount;
};

/** Runs the practice migrations that have not run on this database yet. */
export const migratePractices = async () => ({
  doctorRole: await runOnce(DOCTOR_ROLE_PRACTICES_ACCESS, addPracticesAccessToDoctorRole),
  firstPractice: await runOnce(ASSIGN_FIRST_PRACTICE, assignFirstPractice),
});
