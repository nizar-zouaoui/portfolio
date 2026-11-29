import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import Auth from "models/auth";
import User from "models/users";
import { Types } from "mongoose";
import {
  app,
  BASE,
  browserPassword,
  request,
  roleByName,
  unique,
  useTestDatabase,
} from "test/helpers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";
import { hashPassword } from "helpers/password";

import { migrateAccountEmails, seed } from ".";

useTestDatabase();

/**
 * An account as an older version stored it: written past the schema, so the
 * email keeps its capitalisation.
 */
const oldAccount = async (email: string, password = `pw-${unique()}`) => {
  const role = await roleByName(DEFAULT_ROLES_NAMES.USER);
  const userId = new Types.ObjectId();
  const authId = new Types.ObjectId();
  await User.collection.insertOne({
    _id: userId,
    email,
    username: `old-${unique()}`,
    roleId: role._id.toString(),
    auths: [authId.toString()],
  });
  await Auth.collection.insertOne({
    _id: authId,
    email,
    password: await hashPassword(browserPassword(password)),
    authMethod: "CLASSIC",
    userId: userId.toString(),
  });
  return { userId: userId.toString(), authId: authId.toString(), email, password };
};

const stored = async ({ userId, authId }: { userId: string; authId: string }) => ({
  user: (await User.collection.findOne({ _id: new Types.ObjectId(userId) }))!.email,
  auth: (await Auth.collection.findOne({ _id: new Types.ObjectId(authId) }))!.email,
});

const snapshot = async () => ({
  users: await User.collection.find({}, { projection: { email: 1 } }).sort({ _id: 1 }).toArray(),
  auths: await Auth.collection.find({}, { projection: { email: 1 } }).sort({ _id: 1 }).toArray(),
});

const loginAs = async (email: string, password: string) => {
  const response = await request(app)
    .post(`${BASE}/auth/classic/login`)
    .send({ email, password: browserPassword(password) });
  if (response.status !== 200) return { status: response.status };
  const payload = JSON.parse(
    Buffer.from(response.body.accessToken.split(".")[1], "base64url").toString()
  ) as { userId: string };
  return { status: response.status, userId: payload.userId };
};

const warn = () => vi.mocked(logger.warn);
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Auth.deleteMany({})]);
  vi.spyOn(logger, "warn").mockImplementation(() => logger);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("migrateAccountEmails", () => {
  it("lower-cases (and trims) the emails of users and auths", async () => {
    const id = unique();
    const ann = await oldAccount(`Ann-${id}@Example.TEST`);
    const spaced = await oldAccount(` spaced-${id}@example.test `);
    const fine = await oldAccount(`fine-${id}@example.test`);

    const result = await migrateAccountEmails();

    expect(result).toEqual({ users: 2, auths: 2, collisions: [] });
    expect(await stored(ann)).toEqual({ user: `ann-${id}@example.test`, auth: `ann-${id}@example.test` });
    expect(await stored(spaced)).toEqual({
      user: `spaced-${id}@example.test`,
      auth: `spaced-${id}@example.test`,
    });
    expect(await stored(fine)).toEqual({ user: fine.email, auth: fine.email });
    expect(warn()).not.toHaveBeenCalled();
  });

  it("changes neither account of a collision and warns with the ids only", async () => {
    const id = unique();
    const mixed = await oldAccount(`Bob-${id}@example.test`, "mixed-password");
    const lower = await oldAccount(`bob-${id}@example.test`, "lower-password");

    const result = await migrateAccountEmails();

    expect(result.users + result.auths).toBe(0);
    expect(result.collisions).toEqual([
      { collection: "users", ids: [mixed.userId, lower.userId] },
      { collection: "auths", ids: [mixed.authId, lower.authId] },
    ]);
    expect(await stored(mixed)).toEqual({ user: mixed.email, auth: mixed.email });
    expect(await stored(lower)).toEqual({ user: lower.email, auth: lower.email });
    expect(warn()).toHaveBeenCalledTimes(2);
    const messages = warn().mock.calls.map((call) => String(call[0])).join("\n");
    for (const value of [mixed.userId, lower.userId, mixed.authId, lower.authId])
      expect(messages).toContain(value);
    expect(messages).not.toMatch(/bob-/i);
    expect(messages).not.toMatch(/password|scrypt/i);
  });

  it("treats two mixed-case spellings of one email as a collision too", async () => {
    const id = unique();
    const first = await oldAccount(`Cat-${id}@example.test`);
    const second = await oldAccount(`CAT-${id}@example.test`);

    const { collisions } = await migrateAccountEmails();

    expect(collisions.map(({ ids }) => ids.sort())).toEqual([
      [first.userId, second.userId].sort(),
      [first.authId, second.authId].sort(),
    ]);
    expect(await stored(first)).toEqual({ user: first.email, auth: first.email });
    expect(await stored(second)).toEqual({ user: second.email, auth: second.email });
  });

  it("leaves a whole account alone when only its user collides", async () => {
    const id = unique();
    const role = await roleByName(DEFAULT_ROLES_NAMES.USER);
    // A user an administrator created with the lower-case address, no auth.
    await User.collection.insertOne({
      email: `dan-${id}@example.test`,
      username: `admin-made-${id}`,
      roleId: role._id.toString(),
      auths: [],
    });
    const mixed = await oldAccount(`Dan-${id}@example.test`);

    const result = await migrateAccountEmails();

    expect(result).toMatchObject({ users: 0, auths: 0 });
    expect(await stored(mixed)).toEqual({ user: mixed.email, auth: mixed.email });
  });

  it("migrates the other accounts of a database that also has a collision", async () => {
    const id = unique();
    await oldAccount(`Eve-${id}@example.test`);
    await oldAccount(`eve-${id}@example.test`);
    const other = await oldAccount(`Other-${id}@example.test`);

    const result = await migrateAccountEmails();

    expect(result).toMatchObject({ users: 1, auths: 1 });
    expect(await stored(other)).toEqual({
      user: `other-${id}@example.test`,
      auth: `other-${id}@example.test`,
    });
  });

  it("changes nothing when run a second time", async () => {
    const id = unique();
    await oldAccount(`Fay-${id}@example.test`);
    await oldAccount(`Gus-${id}@example.test`);
    await oldAccount(`gus-${id}@example.test`);
    const first = await migrateAccountEmails();
    const afterFirst = await snapshot();

    const second = await migrateAccountEmails();

    expect(first).toMatchObject({ users: 1, auths: 1 });
    expect(second).toEqual({ users: 0, auths: 0, collisions: first.collisions });
    expect(await snapshot()).toEqual(afterFirst);
  });

  it("runs as part of the start-up seed, before the root account", async () => {
    const id = unique();
    const root = await oldAccount(`Root-${id}@Example.test`, "root-password");

    await seed({
      USER_EMAIL: `root-${id}@example.test`,
      USER_PASSWORD: "root-password",
      USER_USERNAME: `root-${id}`,
    });

    expect(await stored(root)).toEqual({
      user: `root-${id}@example.test`,
      auth: `root-${id}@example.test`,
    });
    // The old root account was found, not seeded a second time.
    expect(await Auth.countDocuments()).toBe(1);
  });

  it("does not stop the unique email indexes from being built", async () => {
    const id = unique();
    await oldAccount(`Hal-${id}@example.test`);
    await oldAccount(`hal-${id}@example.test`);

    await expect(Promise.all([User.createIndexes(), Auth.createIndexes()])).resolves.toBeDefined();
  });
});

describe("logging in after the migration", () => {
  it("logs a migrated account in with any capitalisation", async () => {
    const id = unique();
    const account = await oldAccount(`Ivy-${id}@Example.TEST`);
    await migrateAccountEmails();

    for (const email of [account.email, `ivy-${id}@example.test`, `IVY-${id}@EXAMPLE.TEST`])
      expect((await loginAs(email, account.password)).userId, email).toBe(account.userId);
  });

  it("keeps both colliding accounts able to log in, each only with its own password", async () => {
    const id = unique();
    const mixed = await oldAccount(`Jo-${id}@example.test`, "mixed-password");
    const lower = await oldAccount(`jo-${id}@example.test`, "lower-password");
    await migrateAccountEmails();

    // The exact stored spelling finds its own account.
    expect(await loginAs(mixed.email, "mixed-password")).toEqual({ status: 200, userId: mixed.userId });
    expect(await loginAs(lower.email, "lower-password")).toEqual({ status: 200, userId: lower.userId });
    // Any other spelling is the lower-case account's.
    expect(await loginAs(`JO-${id}@example.test`, "lower-password")).toEqual({
      status: 200,
      userId: lower.userId,
    });
    // No spelling opens one account with the other's password.
    expect((await loginAs(mixed.email, "lower-password")).status).toBe(401);
    expect((await loginAs(lower.email, "mixed-password")).status).toBe(401);
    expect((await loginAs(`JO-${id}@example.test`, "mixed-password")).status).toBe(401);
  });

  it("lets two mixed-case colliding accounts log in with their exact spellings only", async () => {
    const id = unique();
    const first = await oldAccount(`Kim-${id}@example.test`, "first-password");
    const second = await oldAccount(`KIM-${id}@example.test`, "second-password");
    await migrateAccountEmails();

    expect((await loginAs(first.email, "first-password")).userId).toBe(first.userId);
    expect((await loginAs(second.email, "second-password")).userId).toBe(second.userId);
    expect((await loginAs(`kim-${id}@example.test`, "first-password")).status).toBe(401);
  });
});
