/**
 * Shared helpers for the auth API tests: a per-file test database with the
 * default roles seeded, account factories and tokens.
 */
import { IRole } from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { createSecureToken } from "@nizar-repo/route-protection/secureJWT";
import { bearer } from "@nizar-repo/route-protection/testing";
import { connectTestDatabase, dropTestDatabase } from "@nizar-repo/test-utils";
import AppliedMigration from "models/appliedMigrations";
import Auth from "models/auth";
import RateLimit from "models/rateLimits";
import Role from "models/roles";
import User from "models/users";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { findUserWithRole } from "services/users";
import { afterAll, beforeAll } from "vitest";

import { hashPassword } from "helpers/password";
import { clientPasswordDigest, seedDefaultRoles } from "helpers/seed";

export { default as app } from "app";
export { default as request } from "supertest";
export { bearer };

export const BASE = "/api/v1/auth";

/** Connects this test file to its own database and seeds the default roles. */
export const useTestDatabase = ({ seedRoles = true } = {}) => {
  beforeAll(async () => {
    await connectTestDatabase(mongoose);
    await Promise.all([
      AppliedMigration.init(),
      Auth.init(),
      Role.init(),
      User.init(),
      RateLimit.init(),
    ]);
    if (seedRoles) await seedDefaultRoles();
  });
  afterAll(() => dropTestDatabase(mongoose));
};

export const unique = () => randomUUID().slice(0, 8);

/**
 * A client address no other test in the file uses (198.18.0.0/15, reserved
 * for tests), sent as X-Forwarded-For: supertest connects from loopback,
 * which the trust proxy setting treats as the gateway.
 */
let addressCounter = Math.floor(Math.random() * 60_000);
export const uniqueAddress = () => {
  addressCounter = (addressCounter + 1) % 65_536;
  return `198.${18 + (addressCounter >> 15)}.${(addressCounter >> 8) & 127}.${addressCounter & 255}`;
};

export const roleByName = async (name: string) => {
  const role = await Role.findOne({ name }).lean();
  if (!role) throw new Error(`role ${name} missing`);
  return role;
};

export type RoleName = `${DEFAULT_ROLES_NAMES}`;

/** A user with the given role and no auth (cannot log in). */
export const createUser = async (
  roleName: string = DEFAULT_ROLES_NAMES.USER,
  overrides: { email?: string; username?: string; practiceId?: string } = {}
) => {
  const id = unique();
  const role = await roleByName(roleName);
  return User.create({
    email: overrides.email ?? `user-${id}@example.test`,
    username: overrides.username ?? `user-${id}`,
    roleId: role._id.toString(),
    ...(overrides.practiceId && { practiceId: overrides.practiceId }),
  });
};

/** A token exactly as login would issue it for this user now. */
export const tokenFor = async (userId: string) => {
  const user = await findUserWithRole(userId);
  if (!user) throw new Error(`user ${userId} missing`);
  return createSecureToken({
    userId: user._id.toString(),
    email: user.email,
    role: user.role,
    ...(user.practiceId && { practiceId: user.practiceId }),
  });
};

/** A user with `roleName` and the Authorization header to act as it. */
export const actAs = async (roleName: string = DEFAULT_ROLES_NAMES.USER) => {
  const user = await createUser(roleName);
  const token = await tokenFor(user._id.toString());
  return { user, token, auth: bearer(token) };
};

/** What the browser sends for `password`. */
export const browserPassword = clientPasswordDigest;

/**
 * An account that can log in: user + classic auth. `storedPassword` is what
 * is written to the database (a scrypt hash by default, or a legacy digest).
 */
export const createAccount = async ({
  roleName = DEFAULT_ROLES_NAMES.USER,
  password = `pw-${unique()}`,
  legacy = false,
}: { roleName?: string; password?: string; legacy?: boolean } = {}) => {
  const user = await createUser(roleName);
  const sent = browserPassword(password);
  const auth = await Auth.create({
    email: user.email,
    password: legacy ? sent : await hashPassword(sent),
    userId: user._id.toString(),
  });
  user.auths.push(auth._id.toString());
  await user.save();
  return { user, auth, email: user.email, password: sent };
};

export const customRole = async (role: Partial<IRole> = {}) =>
  Role.create({ name: `custom-${unique()}`, accessResources: [], ...role });

export const DEFAULT_ROLE_NAMES = Object.values(DEFAULT_ROLES_NAMES);
