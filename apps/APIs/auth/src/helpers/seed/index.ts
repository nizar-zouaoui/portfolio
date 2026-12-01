import { AuthMethods, IAccessResource } from "@nizar-repo/auth-types";
import {
  DEFAULT_ROLES_NAMES,
  defaultRoles,
  legacyUserRoleAccessResources,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
import Auth from "models/auth";
import Role from "models/roles";
import User from "models/users";

import { normaliseEmail } from "helpers/email";
import logger from "helpers/logger";
import { hashPassword } from "helpers/password";

import { migrateAvailabilityAccess } from "./availabilityMigrations";
import { migrateAccountEmails } from "./migrateAccountEmails";
import { migratePractices } from "./practiceMigrations";

export { migrateAccountEmails, migrateAvailabilityAccess, migratePractices };

const sameAccessResources = (a: IAccessResource[], b: IAccessResource[]) => {
  const key = ({ resource, accessPrivilege }: IAccessResource) =>
    `${resource}:${accessPrivilege}`;
  const left = a.map(key).sort();
  const right = b.map(key).sort();
  return (
    left.length === right.length &&
    left.every((entry, index) => entry === right[index])
  );
};

/**
 * Creates the default roles that are missing (GOD, DOCTOR, USER) and brings
 * existing ones in line where the old definition was wrong: GOD always has
 * every privilege, and a USER role still holding the legacy `* / READ`
 * entry gets the current USER permissions. Other edits made by an admin
 * (for example to DOCTOR) are kept. Accounts are never touched.
 */
export const seedDefaultRoles = async () => {
  for (const definition of defaultRoles) {
    const existing = await Role.findOne({ name: definition.name });
    if (!existing) {
      try {
        await Role.create(definition);
        logger.info(`${definition.name} role created`);
      } catch (error) {
        // Created concurrently by another instance: fine.
        if ((error as { code?: number }).code !== 11000) throw error;
      }
      continue;
    }

    const current = existing.accessResources as IAccessResource[];
    const needsReset =
      (definition.name === DEFAULT_ROLES_NAMES.GOD &&
        !sameAccessResources(current, definition.accessResources)) ||
      (definition.name === DEFAULT_ROLES_NAMES.USER &&
        current.some((entry) =>
          legacyUserRoleAccessResources.some(
            (legacy) =>
              legacy.resource === entry.resource &&
              legacy.accessPrivilege === entry.accessPrivilege
          )
        ));
    if (needsReset) {
      existing.set("accessResources", definition.accessResources);
      await existing.save();
      logger.info(`${definition.name} role permissions updated`);
    }
  }
};

export interface RootAccount {
  email?: string;
  password?: string;
  username?: string;
}

/**
 * Creates the root (GOD) account from USER_EMAIL, USER_PASSWORD and
 * USER_USERNAME when no auth exists for that email, in the first practice
 * (FIRST_PRACTICE_ID). The password is stored in the current scheme (scrypt
 * of USER_PASSWORD as typed). An existing account is left as it is (a
 * password in an older scheme is moved to the current one at its next login).
 *
 * A root account created here starts with a confirmed address
 * (emailConfirmedAt): it is the developer's own account from their own
 * configuration, whose mailbox may not even exist, and no email is sent for
 * it. An account that already exists is not marked: accounts from before
 * email confirmation stay unconfirmed until they confirm (A31).
 */
export const seedRootAccount = async ({
  email: rawEmail,
  password,
  username,
}: RootAccount) => {
  const email = rawEmail ? normaliseEmail(rawEmail) : rawEmail;
  if (!email || !password || !username) {
    logger.warn(
      "USER_EMAIL, USER_PASSWORD or USER_USERNAME is not set: root account not seeded"
    );
    return;
  }
  if (await Auth.exists({ email })) {
    logger.info("Root account already seeded");
    return;
  }

  const godRole = await Role.findOne({ name: DEFAULT_ROLES_NAMES.GOD });
  if (!godRole) throw new Error("GOD role is missing");

  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      email,
      username,
      roleId: godRole._id.toString(),
      practiceId: FIRST_PRACTICE_ID,
      emailConfirmedAt: new Date(),
    });
  }
  const auth = await Auth.create({
    email,
    // The browsers send the password as typed.
    password: await hashPassword(password),
    authMethod: AuthMethods.CLASSIC,
    userId: user._id.toString(),
  });
  await User.updateOne(
    { _id: user._id },
    { $push: { auths: auth._id.toString() } }
  );
  logger.info("Root account seeded");
};

export const seed = async (env: NodeJS.ProcessEnv = process.env) => {
  await seedDefaultRoles();
  // Before the root account, so an old mixed-case root email is found.
  await migrateAccountEmails();
  // One-off, recorded in appliedmigrations: DOCTOR gains PRACTICES access and
  // existing GOD and DOCTOR accounts go into the first practice. Before the
  // root account, which gets the first practice when it is created.
  await migratePractices();
  // One-off, recorded in appliedmigrations: DOCTOR gains READ and WRITE on
  // AVAILABILITY (working hours and booking settings, build step 5a).
  await migrateAvailabilityAccess();
  await seedRootAccount({
    email: env.USER_EMAIL,
    password: env.USER_PASSWORD,
    username: env.USER_USERNAME,
  });
};

