import RateLimit, { rateLimitCounters } from "models/rateLimits";
import { unique, uniqueAddress, useTestDatabase } from "test/helpers";
import { describe, expect, it } from "vitest";

import {
  beginLoginAttempt,
  beginSignUpAttempt,
  counterKey,
  currentCount,
  increment,
  loginLimits,
  signUpLimit,
} from ".";

useTestDatabase({ seedRoles: false });

const MINUTE = 60_000;
const T0 = new Date("2026-03-01T10:00:00.000Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * MINUTE);

/** Explicit defaults, whatever src/test/setup.ts raised. */
const env = {
  RATE_LIMIT_LOGIN_PER_EMAIL: "5",
  RATE_LIMIT_LOGIN_PER_ADDRESS: "30",
  RATE_LIMIT_LOGIN_WINDOW_MINUTES: "15",
  RATE_LIMIT_SIGN_UP_PER_ADDRESS: "10",
  RATE_LIMIT_SIGN_UP_WINDOW_MINUTES: "60",
};
const limits = loginLimits(env);
const emailKey = (email: string, address: string) =>
  counterKey(limits.perEmail, email, address);
const addressKey = (address: string) => counterKey(limits.perAddress, address);

const failLogins = async (times: number, address: string, email: string, now = T0) => {
  for (let i = 0; i < times; i++) {
    const attempt = await beginLoginAttempt(address, email, { env, now });
    if (!attempt.allowed) throw new Error(`attempt ${i + 1} was refused`);
    await attempt.settle("failed");
  }
};

describe("the counter collection", () => {
  it("has a TTL index on expiresAt, so MongoDB deletes expired counters", async () => {
    const indexes = await RateLimit.collection.indexes();
    expect(indexes).toContainEqual(
      expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 })
    );
  });

  it("stores hashed keys, a count, an expiry and (per email) a hashed group only: no email, no address", async () => {
    const email = `ann-${unique()}@example.test`;
    const address = uniqueAddress();
    await failLogins(1, address, email);

    const stored = await rateLimitCounters()
      .find({ _id: { $in: [emailKey(email, address), addressKey(address)] } })
      .toArray();
    expect(stored).toHaveLength(2);
    const byKey = new Map(stored.map((counter) => [String(counter._id), counter]));
    expect(Object.keys(byKey.get(emailKey(email, address))!).sort()).toEqual(["_id", "count", "expiresAt", "group"]);
    expect(byKey.get(emailKey(email, address))!.group).toMatch(/^[0-9a-f]{64}$/);
    expect(Object.keys(byKey.get(addressKey(address))!).sort()).toEqual(["_id", "count", "expiresAt"]);
    for (const counter of stored) {
      expect(JSON.stringify(counter)).not.toContain("ann-");
      expect(JSON.stringify(counter)).not.toContain(address);
    }
  });
});

describe("increment", () => {
  it("starts a window at the first count and keeps its end while it lasts", async () => {
    const key = `test-${unique()}`;
    const first = await increment(key, 15 * MINUTE, T0);
    const second = await increment(key, 15 * MINUTE, at(10));

    expect(first).toEqual({ key, count: 1, expiresAt: at(15) });
    expect(second).toEqual({ key, count: 2, expiresAt: at(15) });
  });

  it("starts a new window once the old one has ended, even before MongoDB deleted it", async () => {
    const key = `test-${unique()}`;
    await increment(key, 15 * MINUTE, T0);
    await increment(key, 15 * MINUTE, at(1));

    const later = await increment(key, 15 * MINUTE, at(15));

    expect(later).toEqual({ key, count: 1, expiresAt: at(30) });
    expect(await currentCount(key, at(16))).toBe(1);
  });

  it("is atomic: 50 simultaneous increments give 50 different counts", async () => {
    const key = `test-${unique()}`;

    const counts = await Promise.all(
      Array.from({ length: 50 }, () => increment(key, 15 * MINUTE, T0))
    );

    expect(counts.map(({ count }) => count).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 50 }, (_, i) => i + 1)
    );
    expect(await currentCount(key, T0)).toBe(50);
    expect(await RateLimit.countDocuments({ _id: key })).toBe(1);
  });
});

describe("beginLoginAttempt", () => {
  it("allows 5 failed logins per email and address in 15 minutes, then refuses until the window ends", async () => {
    const email = `ann-${unique()}@example.test`;
    const address = uniqueAddress();
    await failLogins(5, address, email);

    const refused = await beginLoginAttempt(address, email, { env, now: at(5) });
    expect(refused).toEqual({ allowed: false, retryAfterSeconds: 10 * 60 });

    const afterWindow = await beginLoginAttempt(address, email, { env, now: at(15) });
    expect(afterWindow.allowed).toBe(true);
  });

  it("does not count a refused attempt", async () => {
    const email = `ann-${unique()}@example.test`;
    const address = uniqueAddress();
    await failLogins(5, address, email);
    for (let i = 0; i < 3; i++) await beginLoginAttempt(address, email, { env, now: at(1) });

    expect(await currentCount(emailKey(email, address), at(1))).toBe(5);
    expect(await currentCount(addressKey(address), at(1))).toBe(5);
  });

  it("counts the email case-insensitively and trimmed", async () => {
    const id = unique();
    const address = uniqueAddress();
    await failLogins(5, address, `Ann-${id}@Example.test`);

    const refused = await beginLoginAttempt(address, ` ann-${id}@example.TEST `, { env, now: T0 });
    expect(refused.allowed).toBe(false);
  });

  it("keeps separate counters per address and per email", async () => {
    const email = `ann-${unique()}@example.test`;
    const address = uniqueAddress();
    await failLogins(5, address, email);

    expect((await beginLoginAttempt(uniqueAddress(), email, { env, now: T0 })).allowed).toBe(true);
    expect(
      (await beginLoginAttempt(address, `bob-${unique()}@example.test`, { env, now: T0 })).allowed
    ).toBe(true);
  });

  it("allows 30 failed logins per address across all emails, then refuses any email", async () => {
    const address = uniqueAddress();
    for (let i = 0; i < 30; i++) await failLogins(1, address, `user-${i}-${unique()}@example.test`);

    const refused = await beginLoginAttempt(address, `new-${unique()}@example.test`, { env, now: at(2) });
    expect(refused).toEqual({ allowed: false, retryAfterSeconds: 13 * 60 });
    // Both counts the refused attempt took were given back.
    expect(await currentCount(addressKey(address), at(2))).toBe(30);
  });

  it("clears the email and address counter after a successful login", async () => {
    const email = `ann-${unique()}@example.test`;
    const address = uniqueAddress();
    await failLogins(4, address, email);

    const attempt = await beginLoginAttempt(address, email, { env, now: T0 });
    if (!attempt.allowed) throw new Error("refused");
    await attempt.settle("succeeded");

    expect(await currentCount(emailKey(email, address), T0)).toBe(0);
    // The success is not a failure for the address either; the 4 failures stay.
    expect(await currentCount(addressKey(address), T0)).toBe(4);
    await failLogins(5, address, email);
  });

  it("gives both counts back when the login ended in another way (a server error)", async () => {
    const email = `ann-${unique()}@example.test`;
    const address = uniqueAddress();
    await failLogins(2, address, email);

    const attempt = await beginLoginAttempt(address, email, { env, now: T0 });
    if (!attempt.allowed) throw new Error("refused");
    await attempt.settle("cancelled");

    expect(await currentCount(emailKey(email, address), T0)).toBe(2);
    expect(await currentCount(addressKey(address), T0)).toBe(2);
  });

  it("lets exactly 5 of 20 simultaneous attempts through (no read-then-write race)", async () => {
    const email = `ann-${unique()}@example.test`;
    const address = uniqueAddress();

    const attempts = await Promise.all(
      Array.from({ length: 20 }, () => beginLoginAttempt(address, email, { env, now: T0 }))
    );

    expect(attempts.filter(({ allowed }) => allowed)).toHaveLength(5);
    expect(await currentCount(emailKey(email, address), T0)).toBe(5);
  });

  it("reads the limits from the environment", async () => {
    const email = `ann-${unique()}@example.test`;
    const address = uniqueAddress();
    const strict = { ...env, RATE_LIMIT_LOGIN_PER_EMAIL: "2", RATE_LIMIT_LOGIN_WINDOW_MINUTES: "1" };
    for (let i = 0; i < 2; i++) {
      const attempt = await beginLoginAttempt(address, email, { env: strict, now: T0 });
      if (!attempt.allowed) throw new Error("refused");
      await attempt.settle("failed");
    }

    expect(await beginLoginAttempt(address, email, { env: strict, now: T0 })).toEqual({
      allowed: false,
      retryAfterSeconds: 60,
    });
  });
});

describe("beginSignUpAttempt", () => {
  it("allows 10 sign-ups per address in an hour, then refuses until the hour is over", async () => {
    const address = uniqueAddress();
    for (let i = 0; i < 10; i++)
      expect((await beginSignUpAttempt(address, { env, now: at(i) })).allowed).toBe(true);

    expect(await beginSignUpAttempt(address, { env, now: at(30) })).toEqual({
      allowed: false,
      retryAfterSeconds: 30 * 60,
    });
    expect(await currentCount(counterKey(signUpLimit(env), address), at(30))).toBe(10);
    expect((await beginSignUpAttempt(uniqueAddress(), { env, now: at(30) })).allowed).toBe(true);
    expect((await beginSignUpAttempt(address, { env, now: at(60) })).allowed).toBe(true);
  });
});
