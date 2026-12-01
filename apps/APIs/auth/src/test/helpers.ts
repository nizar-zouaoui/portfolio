/**
 * Shared helpers for the auth API tests: a per-file test database with the
 * default roles seeded, account factories and tokens.
 */
import { IRole } from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { queueEmail } from "@nizar-repo/notifications-sdk";
import { createSecureToken } from "@nizar-repo/route-protection/secureJWT";
import { bearer } from "@nizar-repo/route-protection/testing";
import { connectTestDatabase, dropTestDatabase } from "@nizar-repo/test-utils";
import app from "app";
import AppliedMigration from "models/appliedMigrations";
import Auth from "models/auth";
import EmailToken from "models/emailTokens";
import RateLimit from "models/rateLimits";
import Role from "models/roles";
import Session from "models/sessions";
import User from "models/users";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { createSession } from "services/sessions";
import { findUserWithRole } from "services/users";
import request from "supertest";
import { afterAll, beforeAll, type Mock, vi } from "vitest";

import {
  browserDigest,
  hashBrowserDigestForTests,
  hashPassword,
} from "helpers/password";
import { seedDefaultRoles } from "helpers/seed";

export { app, request };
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
      Session.init(),
      EmailToken.init(),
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
    emailConfirmed: Boolean(user.emailConfirmedAt),
    // Login puts the session's id in every token; the APIs refuse a user
    // token without one.
    sid: new mongoose.Types.ObjectId().toString(),
  });
};

/** A user with `roleName` and the Authorization header to act as it. */
export const actAs = async (roleName: string = DEFAULT_ROLES_NAMES.USER) => {
  const user = await createUser(roleName);
  const token = await tokenFor(user._id.toString());
  return { user, token, auth: bearer(token) };
};

/**
 * What a browser tab loaded before the password was sent as typed sends:
 * the SHA-256 hex digest of the typed password.
 */
export const staleTabPassword = browserDigest;

/**
 * How an account's password is stored: the current scheme (scrypt of the
 * typed password), or one of the two older ones (scrypt of the browser's
 * SHA-256 digest; the bare digest).
 */
export type StoredPasswordScheme = "typed" | "digest-scrypt" | "digest";

const storedPassword = (password: string, scheme: StoredPasswordScheme) => {
  if (scheme === "digest") return Promise.resolve(browserDigest(password));
  if (scheme === "digest-scrypt") return hashBrowserDigestForTests(password);
  return hashPassword(password);
};

/**
 * An account that can log in: user + classic auth. `password` is the
 * password as typed (what the browsers send and what `login` takes);
 * `scheme` is how it is stored (the current scheme by default).
 */
export const createAccount = async ({
  roleName = DEFAULT_ROLES_NAMES.USER,
  password = `pw-${unique()}`,
  scheme = "typed",
}: {
  roleName?: string;
  password?: string;
  scheme?: StoredPasswordScheme;
} = {}) => {
  const user = await createUser(roleName);
  const auth = await Auth.create({
    email: user.email,
    password: await storedPassword(password, scheme),
    userId: user._id.toString(),
  });
  user.auths.push(auth._id.toString());
  await user.save();
  return { user, auth, email: user.email, password };
};

export const customRole = async (role: Partial<IRole> = {}) =>
  Role.create({ name: `custom-${unique()}`, accessResources: [], ...role });

export const DEFAULT_ROLE_NAMES = Object.values(DEFAULT_ROLES_NAMES);

/**
 * A session for `userId`, as login would create it, without a password
 * check: its first refresh token and its id.
 */
export const sessionFor = async (userId: string) => {
  const { session, refreshToken } = await createSession(userId);
  return { sessionId: session._id.toString(), refreshToken };
};

/** POST /auth/refresh with `refreshToken` in the body. */
export const refreshWith = (refreshToken: unknown, address?: string) => {
  const call = request(app).post(`${BASE}/auth/refresh`);
  if (address) call.set("X-Forwarded-For", address);
  return call.send({ refreshToken });
};

// ------------------------------------------------------------------ email ---

type QueuedBody = {
  template: string;
  to: { userId: string };
  data: Record<string, string | number>;
  idempotencyKey: string;
  notAfter?: string;
};

/** queueEmail as test/setup.ts replaced it (a recorder; nothing leaves the process). */
export const queueEmailMock = () => queueEmail as unknown as Mock<(service: string, body: QueuedBody) => Promise<unknown>>;

/** Every email queued so far for `userId` (optionally of one template), oldest first. */
export const queuedEmails = (userId: string, template?: string): QueuedBody[] =>
  queueEmailMock()
    .mock.calls.map(([, body]) => body)
    .filter((body) => body.to.userId === userId && (!template || body.template === template));

/** Waits until `count` emails of `template` were queued for `userId`, and returns them. */
export const waitForQueued = async (userId: string, template: string, count = 1) => {
  await vi.waitFor(() => {
    if (queuedEmails(userId, template).length < count)
      throw new Error(`expected ${count} ${template} email(s) for ${userId}`);
  });
  return queuedEmails(userId, template);
};

/** The token of the newest `template` email queued for `userId`. */
export const latestLinkToken = async (userId: string, template = "email-confirmation") => {
  const emails = await waitForQueued(userId, template);
  return String(emails[emails.length - 1].data.token);
};

/** An account whose address is confirmed (as after using its link). */
export const confirmAccount = async (userId: string) => {
  await User.updateOne({ _id: userId }, { $set: { emailConfirmedAt: new Date() } });
};
