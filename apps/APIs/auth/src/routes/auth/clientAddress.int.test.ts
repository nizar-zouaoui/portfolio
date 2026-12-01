/**
 * Which client address the rate limits count, now that the Next server makes
 * login, sign-up and refresh calls for the browsers (P29).
 *
 * The chain: browser -> gateway (appends the address it saw to
 * X-Forwarded-For) -> Next server (forwards ONLY that last entry, as a
 * one-entry X-Forwarded-For, see apps/client/src/helpers/clientAddress.ts)
 * -> auth API, called directly (not through the gateway again). The auth API
 * trusts exactly one hop, and only from TRUSTED_PROXIES (loopback here, as
 * supertest connects from 127.0.0.1): req.ip is the last X-Forwarded-For
 * entry, the one the trusted hop wrote. Whatever a client writes itself into
 * X-Forwarded-For is earlier in the list and never counts.
 */
import { app, BASE, request, unique, uniqueAddress, useTestDatabase } from "test/helpers";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

useTestDatabase();

const SIGN_UP = `${BASE}/auth/classic/sign-up`;
const REFRESH = `${BASE}/auth/refresh`;

const signUp = (forwardedFor?: string) => {
  const id = unique();
  const call = request(app).post(SIGN_UP);
  return (forwardedFor === undefined ? call : call.set("X-Forwarded-For", forwardedFor)).send({
    email: `address-${id}@example.test`,
    username: `address-${id}`,
    password: `secret-${id}-long`,
  });
};

const refresh = (forwardedFor: string) =>
  request(app)
    .post(REFRESH)
    .set("X-Forwarded-For", forwardedFor)
    .send({ refreshToken: `${"a".repeat(24)}.${"b".repeat(43)}` });

const saved = { ...process.env };
beforeEach(() => {
  process.env.RATE_LIMIT_SIGN_UP_PER_ADDRESS = "2";
  process.env.RATE_LIMIT_REFRESH_PER_ADDRESS = "2";
});
afterEach(() => {
  process.env = { ...saved };
});

describe("the client address behind the Next server", () => {
  it("counts each forwarded client on its own: two clients no longer share one allowance", async () => {
    const first = uniqueAddress();
    const second = uniqueAddress();

    expect((await signUp(first)).status).toBe(201);
    expect((await signUp(first)).status).toBe(201);
    expect((await signUp(first)).status).toBe(429);
    // The same Next server (same connection address), another browser.
    expect((await signUp(second)).status).toBe(201);
  });

  it("counts failed refreshes per forwarded client too", async () => {
    const first = uniqueAddress();
    const second = uniqueAddress();

    expect((await refresh(first)).status).toBe(401);
    expect((await refresh(first)).status).toBe(401);
    expect((await refresh(first)).status).toBe(429);
    expect((await refresh(second)).status).toBe(401);
  });

  it("ignores every entry a client wrote itself: only the last one, added by the trusted hop, counts", async () => {
    const real = uniqueAddress();

    // A client sends its own X-Forwarded-For with a new made-up address each
    // time; the gateway (or the Next server) appends the real one.
    expect((await signUp(`${uniqueAddress()}, ${real}`)).status).toBe(201);
    expect((await signUp(`${uniqueAddress()}, 10.0.0.1, ${real}`)).status).toBe(201);
    const third = await signUp(`${uniqueAddress()}, ${real}`);

    expect(third.status).toBe(429);
  });

  it("cannot reset its allowance by claiming another client's address in front", async () => {
    const real = uniqueAddress();
    const victim = uniqueAddress();
    await signUp(real);
    await signUp(real);

    expect((await signUp(`${victim}, ${real}`)).status).toBe(429);
    // The victim's own allowance is untouched.
    expect((await signUp(victim)).status).toBe(201);
  });
});
