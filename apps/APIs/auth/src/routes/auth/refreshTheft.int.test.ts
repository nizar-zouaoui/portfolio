/**
 * P29 round 2: refresh tokens carry their session and generation under a
 * MAC, so a stolen token is caught at any age, a forged one changes nothing,
 * any genuine token of a session can end it, and no session lives past its
 * absolute lifetime.
 */
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import Session from "models/sessions";
import { createHmac } from "node:crypto";
import { app, BASE, bearer, createAccount, refreshWith, request, useTestDatabase } from "test/helpers";
import { afterEach, describe, expect, it, vi } from "vitest";

import { genuineRefreshToken, newRefreshToken, REFRESH_KEY_LABEL } from "helpers/refreshToken";

useTestDatabase();

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const LOGIN = `${BASE}/auth/classic/login`;
const LOGOUT = `${BASE}/auth/logout`;
const GRACE = 30_000;
const DAY = 24 * 60 * 60 * 1000;
const INVALID = "Session expired. Please sign in again.";

const loggedIn = async () => {
  const account = await createAccount({ roleName: DEFAULT_ROLES_NAMES.USER });
  const response = await request(app).post(LOGIN).send({ email: account.email, password: account.password });
  expect(response.status).toBe(200);
  const sessionId = validateTokenSecure(bearer(response.body.accessToken)).sid as string;
  return { sessionId, refreshToken: response.body.refreshToken as string };
};

const session = (id: string) => Session.findById(id).lean();

/** Moves the session's last rotation (or issue) `ms` into the past. */
const ageCurrentToken = (sessionId: string, ms: number) =>
  Session.updateOne(
    { _id: sessionId },
    [{ $set: { refreshTokenIssuedAt: { $subtract: ["$refreshTokenIssuedAt", ms] } } }],
    { updatePipeline: true }
  );

/** Renews once after the grace period: the next generation's token. */
const rotate = async (sessionId: string, refreshToken: string) => {
  await ageCurrentToken(sessionId, GRACE + 1_000);
  const response = await refreshWith(refreshToken);
  expect(response.status).toBe(200);
  expect(response.body.refreshToken).toEqual(expect.any(String));
  return response.body.refreshToken as string;
};

const expectRefused = (response: { status: number; body: { message?: unknown } }) => {
  expect(response.status).toBe(401);
  expect(response.body.message).toBe(INVALID);
};

describe("the refresh token format", () => {
  it("is <session id>.<generation>.<secret>.<MAC>, generation 0 at login and +1 per rotation", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    expect(refreshToken).toMatch(new RegExp(`^${sessionId}\\.0\\.[A-Za-z0-9_-]{43}\\.[A-Za-z0-9_-]{43}$`));
    const next = await rotate(sessionId, refreshToken);
    expect(next.split(".")[1]).toBe("1");
    expect((await session(sessionId))!.refreshGeneration).toBe(1);
  });

  it("has a MAC made with a key derived for this purpose, never the JWT secret itself", async () => {
    const token = newRefreshToken("0123456789abcdef01234567", 7);
    const [sessionId, generation, secret, mac] = token.split(".");
    const jwtSecret = process.env.JWT_SECRET_KEY!;
    const key = createHmac("sha256", jwtSecret).update(REFRESH_KEY_LABEL).digest();
    expect(createHmac("sha256", key).update(`${sessionId}.${generation}.${secret}`).digest("base64url")).toBe(mac);
    expect(createHmac("sha256", jwtSecret).update(`${sessionId}.${generation}.${secret}`).digest("base64url")).not.toBe(
      mac
    );
    expect(genuineRefreshToken(token)).toEqual({ sessionId, generation: 7 });
  });

  it("is not genuine with any part changed", () => {
    const token = newRefreshToken("0123456789abcdef01234567", 3);
    const [sessionId, generation, secret, mac] = token.split(".");
    for (const forged of [
      `${"f".repeat(24)}.${generation}.${secret}.${mac}`,
      `${sessionId}.4.${secret}.${mac}`,
      `${sessionId}.${generation}.${"B".repeat(43)}.${mac}`,
      `${sessionId}.${generation}.${secret}.${"A".repeat(43)}`,
      `${sessionId}.03.${secret}.${mac}`,
      `${sessionId}.${generation}.${secret}`,
      `${sessionId}.${secret}`,
    ])
      expect(genuineRefreshToken(forged), forged).toBeNull();
  });
});

describe("a stolen refresh token (M1)", () => {
  it("the thief rotates twice; the victim's next renewal revokes the session and the thief's next renewal fails", async () => {
    const { sessionId, refreshToken: victims } = await loggedIn();
    const thief1 = await rotate(sessionId, victims);
    const thief2 = await rotate(sessionId, thief1);

    // The victim's token is now two generations behind: reuse.
    await ageCurrentToken(sessionId, GRACE + 1_000);
    expectRefused(await refreshWith(victims));
    expect(await session(sessionId)).toMatchObject({ revokedAt: expect.any(Date), revokedReason: "reuse" });

    expectRefused(await refreshWith(thief2));
  });

  it("revokes the session for a genuine token three generations old", async () => {
    const { sessionId, refreshToken: first } = await loggedIn();
    let token = first;
    for (let i = 0; i < 3; i++) token = await rotate(sessionId, token);
    expect((await session(sessionId))!.refreshGeneration).toBe(3);

    expectRefused(await refreshWith(first));

    expect((await session(sessionId))!.revokedReason).toBe("reuse");
    expectRefused(await refreshWith(token));
  });

  it("logs the reuse with the session id and never the token", async () => {
    const { sessionId, refreshToken: first } = await loggedIn();
    const second = await rotate(sessionId, first);
    await rotate(sessionId, second);
    const warn = vi.fn();
    const logger = (await import("helpers/logger")).default;
    vi.spyOn(logger, "warn").mockImplementation(warn as never);

    await refreshWith(first);

    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0][0]);
    expect(line).toContain(sessionId);
    for (const part of first.split(".").slice(2)) expect(line).not.toContain(part);
  });

  it("a forged token with a real session id and a wrong MAC changes nothing, however often it is sent", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    const next = await rotate(sessionId, refreshToken);
    const before = await session(sessionId);
    const [, , secret] = next.split(".");
    const forgeries = [
      `${sessionId}.0.${secret}.${"A".repeat(43)}`,
      `${sessionId}.1.${secret}.${"A".repeat(43)}`,
      `${sessionId}.0.${"C".repeat(43)}.${refreshToken.split(".")[3].replace(/^./, (c) => (c === "A" ? "B" : "A"))}`,
    ];

    for (let i = 0; i < 10; i++)
      for (const forged of forgeries) {
        await ageCurrentToken(sessionId, 0);
        expectRefused(await refreshWith(forged));
        expect((await request(app).post(LOGOUT).send({ refreshToken: forged })).status).toBe(204);
      }

    expect(await session(sessionId)).toEqual(before);
    await ageCurrentToken(sessionId, GRACE + 1_000);
    expect((await refreshWith(next)).status).toBe(200);
  });

  it("a genuine token of a newer generation than the session's changes nothing", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    const future = newRefreshToken(sessionId, 5);
    const before = await session(sessionId);

    expectRefused(await refreshWith(future));

    expect(await session(sessionId)).toEqual(before);
    expect((await refreshWith(refreshToken)).status).toBe(200);
  });

  it("the previous generation within the grace period still renews without rotating, after it is reuse", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    const next = await rotate(sessionId, refreshToken);

    const parallel = await refreshWith(refreshToken);
    expect(parallel.status).toBe(200);
    expect(parallel.body.refreshToken).toBeUndefined();

    await ageCurrentToken(sessionId, GRACE + 1_000);
    expectRefused(await refreshWith(refreshToken));
    expect((await session(sessionId))!.revokedReason).toBe("reuse");
    expectRefused(await refreshWith(next));
  });
});

describe("logout with any genuine token of the session", () => {
  it("a stale token ends the session the thief rotated away from its holder", async () => {
    const { sessionId, refreshToken: victims } = await loggedIn();
    const thief1 = await rotate(sessionId, victims);
    const thief2 = await rotate(sessionId, thief1);

    expect((await request(app).post(LOGOUT).send({ refreshToken: victims })).status).toBe(204);

    expect(await session(sessionId)).toMatchObject({ revokedReason: "logout" });
    await ageCurrentToken(sessionId, GRACE + 1_000);
    expectRefused(await refreshWith(thief2));
  });

  it("a token of another session ends only its own", async () => {
    const a = await loggedIn();
    const b = await loggedIn();

    await request(app).post(LOGOUT).send({ refreshToken: a.refreshToken });

    expect((await session(a.sessionId))!.revokedAt).toBeInstanceOf(Date);
    expect((await session(b.sessionId))!.revokedAt).toBeUndefined();
  });
});

describe("the absolute session lifetime (SESSION_MAX_LIFETIME_DAYS)", () => {
  const createdDaysAgo = (sessionId: string, days: number, extraMs = 0) =>
    Session.updateOne(
      { _id: sessionId },
      {
        $set: {
          createdAt: new Date(Date.now() - days * DAY - extraMs),
          // Used every day: the sliding expiry alone would keep it alive.
          expiresAt: new Date(Date.now() + 20 * DAY),
        },
      }
    );

  it("renews a session used every day until 90 days after its login, never past it", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    await createdDaysAgo(sessionId, 89);

    const response = await refreshWith(refreshToken);

    expect(response.status).toBe(200);
    const stored = (await session(sessionId))!;
    const end = stored.createdAt.getTime() + 90 * DAY;
    expect(stored.expiresAt.getTime()).toBe(end);
    expect(response.body.refreshTokenExpiresAt).toBe(new Date(end).toISOString());
  });

  it("refuses a renewal once the session is 90 days old, however recently it was used", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    await createdDaysAgo(sessionId, 90, 1_000);

    expectRefused(await refreshWith(refreshToken));
  });

  it("follows the variable, bounded from 1 to 365 days", async () => {
    vi.stubEnv("SESSION_MAX_LIFETIME_DAYS", "10");
    const { sessionId, refreshToken } = await loggedIn();
    expect((await session(sessionId))!.expiresAt.getTime() - (await session(sessionId))!.createdAt.getTime()).toBe(
      10 * DAY
    );
    await createdDaysAgo(sessionId, 10, 1_000);
    expectRefused(await refreshWith(refreshToken));

    vi.stubEnv("SESSION_MAX_LIFETIME_DAYS", "100000");
    const other = await loggedIn();
    await createdDaysAgo(other.sessionId, 89);
    expect((await refreshWith(other.refreshToken)).status).toBe(200);
  });

  it("caps a new session's expiry at it", async () => {
    vi.stubEnv("SESSION_MAX_LIFETIME_DAYS", "3");
    const { sessionId } = await loggedIn();
    const stored = (await session(sessionId))!;
    expect(stored.expiresAt.getTime() - stored.createdAt.getTime()).toBe(3 * DAY);
  });
});

describe("sessions from before generations (e)", () => {
  it("cannot be renewed, nor can a token in the old format", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    await Session.updateOne({ _id: sessionId }, { $unset: { refreshGeneration: "" } });

    expectRefused(await refreshWith(refreshToken));
    expectRefused(await refreshWith(`${sessionId}.${"A".repeat(43)}`));
  });
});
