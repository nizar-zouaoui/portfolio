/**
 * The login and sign-up rate limits through the HTTP routes. Each test uses
 * its own client address (X-Forwarded-For from loopback, which the trust
 * proxy setting treats as the gateway), so tests do not share counters.
 */
import RateLimit from "models/rateLimits";
import User from "models/users";
import {
  app,
  BASE,
  browserPassword,
  createAccount,
  request,
  unique,
  uniqueAddress,
  useTestDatabase,
} from "test/helpers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  burnPasswordCheck,
  hashPassword,
  verifyPassword,
} from "helpers/password";

vi.mock("helpers/password", { spy: true });

// Every counted login here runs a real scrypt hash, on purpose: these tests
// are about what happens before and after it. A test with ten of them takes
// several seconds on a small CI runner, more than the default 5 s.
vi.setConfig({ testTimeout: 60_000 });

useTestDatabase();

const LOGIN = `${BASE}/auth/classic/login`;
const SIGN_UP = `${BASE}/auth/classic/sign-up`;
const WRONG = browserPassword("not-the-password");

const login = (address: string, email: string, password: string) =>
  request(app)
    .post(LOGIN)
    .set("X-Forwarded-For", address)
    .send({ email, password });

const signUp = (address: string) => {
  const id = unique();
  return request(app)
    .post(SIGN_UP)
    .set("X-Forwarded-For", address)
    .send({
      email: `new-${id}@example.test`,
      username: `new-${id}`,
      password: browserPassword(`secret-${id}`),
    });
};

const failLogins = async (times: number, address: string, email: string) => {
  for (let i = 0; i < times; i++) {
    const response = await login(address, email, WRONG);
    expect(response.status, `failed login ${i + 1}`).toBe(401);
  }
};

const passwordWork = () =>
  vi.mocked(verifyPassword).mock.calls.length +
  vi.mocked(burnPasswordCheck).mock.calls.length +
  vi.mocked(hashPassword).mock.calls.length;

const expectTooManyAttempts = (
  response: { status: number; headers: Record<string, string>; body: unknown },
  minutes: number
) => {
  expect(response.status).toBe(429);
  expect(response.headers["content-type"]).toMatch(/application\/json/);
  expect(response.body).toEqual({
    message: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    timestamp: expect.any(String),
  });
  const retryAfter = Number(response.headers["retry-after"]);
  expect(retryAfter).toBeGreaterThan((minutes - 1) * 60);
  expect(retryAfter).toBeLessThanOrEqual(minutes * 60);
};

beforeEach(() => {
  // The defaults, whatever src/test/setup.ts raised for the other tests.
  vi.stubEnv("RATE_LIMIT_LOGIN_PER_ADDRESS", undefined);
  vi.stubEnv("RATE_LIMIT_SIGN_UP_PER_ADDRESS", undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("login rate limit per email and address", () => {
  it("refuses the 6th attempt after 5 wrong passwords with 429 and Retry-After, and the right password too", async () => {
    const account = await createAccount();
    const address = uniqueAddress();
    await failLogins(5, address, account.email);

    const sixth = await login(address, account.email, WRONG);
    const right = await login(address, account.email, account.password);

    expectTooManyAttempts(sixth, 15);
    expectTooManyAttempts(right, 15);
  });

  it("refuses before any password hashing or throwaway check runs", async () => {
    const account = await createAccount();
    const address = uniqueAddress();
    await failLogins(5, address, account.email);
    const unknown = `nobody-${unique()}@example.test`;
    await failLogins(5, address, unknown);
    vi.mocked(verifyPassword).mockClear();
    vi.mocked(burnPasswordCheck).mockClear();
    vi.mocked(hashPassword).mockClear();

    expect((await login(address, account.email, account.password)).status).toBe(429);
    expect((await login(address, unknown, WRONG)).status).toBe(429);
    expect(passwordWork()).toBe(0);
  });

  it("answers a known and an unknown email the same way", async () => {
    const account = await createAccount();
    const unknown = `nobody-${unique()}@example.test`;
    const address = uniqueAddress();
    const statuses = { known: [] as number[], unknown: [] as number[] };
    for (let i = 0; i < 6; i++) {
      statuses.known.push((await login(address, account.email, WRONG)).status);
      statuses.unknown.push((await login(address, unknown, WRONG)).status);
    }
    const known = await login(address, account.email, WRONG);
    const other = await login(address, unknown, WRONG);

    expect(statuses.known).toEqual([401, 401, 401, 401, 401, 429]);
    expect(statuses.unknown).toEqual(statuses.known);
    expect(other.status).toBe(known.status);
    expect({ ...other.body, timestamp: "" }).toEqual({ ...known.body, timestamp: "" });
    expect(Object.keys(other.headers).sort()).toEqual(Object.keys(known.headers).sort());
  });

  it("clears the counter after a successful login", async () => {
    const account = await createAccount();
    const address = uniqueAddress();
    await failLogins(4, address, account.email);

    expect((await login(address, account.email, account.password)).status).toBe(200);

    await failLogins(5, address, account.email);
    expect((await login(address, account.email, WRONG)).status).toBe(429);
  });

  it("counts the email whatever its capitalisation", async () => {
    const account = await createAccount();
    const address = uniqueAddress();
    await failLogins(5, address, account.email.toUpperCase());

    expect((await login(address, account.email, account.password)).status).toBe(429);
  });

  it("does not limit the same email from another address", async () => {
    const account = await createAccount();
    await failLogins(5, uniqueAddress(), account.email);

    expect((await login(uniqueAddress(), account.email, account.password)).status).toBe(200);
  });

  it("counts by the address the gateway added, not what the client put before it", async () => {
    const account = await createAccount();
    const address = uniqueAddress();
    for (let i = 0; i < 5; i++) {
      // A client trying to look like a new address on every attempt.
      const response = await login(`10.0.0.${i}, ${address}`, account.email, WRONG);
      expect(response.status).toBe(401);
    }

    expect((await login(`10.9.9.9, ${address}`, account.email, WRONG)).status).toBe(429);
  });

  it("allows attempts again once the window has ended", async () => {
    const account = await createAccount();
    const address = uniqueAddress();
    await failLogins(5, address, account.email);
    // Fifteen minutes later: the counters' windows have ended (the TTL
    // monitor may not have deleted them yet).
    await RateLimit.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });

    expect((await login(address, account.email, account.password)).status).toBe(200);
  });

  it("lets exactly 5 of 12 simultaneous wrong passwords be checked", async () => {
    const account = await createAccount();
    const address = uniqueAddress();
    vi.mocked(verifyPassword).mockClear();

    const responses = await Promise.all(
      Array.from({ length: 12 }, () => login(address, account.email, WRONG))
    );

    const statuses = responses.map(({ status }) => status).sort();
    expect(statuses).toEqual([...Array(5).fill(401), ...Array(7).fill(429)]);
    expect(vi.mocked(verifyPassword)).toHaveBeenCalledTimes(5);
  });

  it("does not count a request the validators refuse", async () => {
    const address = uniqueAddress();
    for (let i = 0; i < 8; i++) {
      const response = await request(app)
        .post(LOGIN)
        .set("X-Forwarded-For", address)
        .send({ email: "not-an-email", password: WRONG });
      expect(response.status).toBe(422);
    }
    const account = await createAccount();

    expect((await login(address, account.email, account.password)).status).toBe(200);
  });

  it("follows RATE_LIMIT_LOGIN_PER_EMAIL and RATE_LIMIT_LOGIN_WINDOW_MINUTES", async () => {
    vi.stubEnv("RATE_LIMIT_LOGIN_PER_EMAIL", "2");
    vi.stubEnv("RATE_LIMIT_LOGIN_WINDOW_MINUTES", "1");
    const account = await createAccount();
    const address = uniqueAddress();
    await failLogins(2, address, account.email);

    expectTooManyAttempts(await login(address, account.email, WRONG), 1);
  });
});

describe("login rate limit per address", () => {
  // 30 real password checks one after the other.
  it("refuses any email from an address after 30 failed logins in 15 minutes", { timeout: 60_000 }, async () => {
    const address = uniqueAddress();
    for (let i = 0; i < 30; i++)
      await failLogins(1, address, `nobody-${i}-${unique()}@example.test`);
    const account = await createAccount();

    expectTooManyAttempts(await login(address, account.email, account.password), 15);
    expect((await login(uniqueAddress(), account.email, account.password)).status).toBe(200);
  });

  it("follows RATE_LIMIT_LOGIN_PER_ADDRESS", async () => {
    vi.stubEnv("RATE_LIMIT_LOGIN_PER_ADDRESS", "3");
    const address = uniqueAddress();
    for (let i = 0; i < 3; i++) await failLogins(1, address, `nobody-${i}-${unique()}@example.test`);

    expect((await login(address, `other-${unique()}@example.test`, WRONG)).status).toBe(429);
  });
});

describe("sign-up rate limit per address", () => {
  it("refuses the 11th sign-up from an address in an hour, before hashing, and creates nothing", async () => {
    const address = uniqueAddress();
    for (let i = 0; i < 10; i++) expect((await signUp(address)).status, `sign-up ${i + 1}`).toBe(201);
    vi.mocked(hashPassword).mockClear();
    const users = await User.countDocuments();

    const eleventh = await signUp(address);

    expectTooManyAttempts(eleventh, 60);
    expect(vi.mocked(hashPassword)).not.toHaveBeenCalled();
    expect(await User.countDocuments()).toBe(users);
    expect((await signUp(uniqueAddress())).status).toBe(201);
  });

  it("counts refused sign-ups too (a taken email)", async () => {
    vi.stubEnv("RATE_LIMIT_SIGN_UP_PER_ADDRESS", "2");
    const account = await createAccount();
    const address = uniqueAddress();
    const taken = () =>
      request(app).post(SIGN_UP).set("X-Forwarded-For", address).send({
        email: account.email,
        username: `taken-${unique()}`,
        password: WRONG,
      });

    expect((await taken()).status).toBe(400);
    expect((await taken()).status).toBe(400);
    expect((await taken()).status).toBe(429);
  });
});
