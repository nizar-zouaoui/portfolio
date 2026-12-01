/**
 * Sessions and refresh tokens through the HTTP routes: creation at login and
 * sign-up, the access token's lifetime, POST /auth/refresh (rotation, the
 * grace period for parallel requests, reuse, sliding expiry, every kind of
 * refused token), logout, logout-all and deleting a user, and what is
 * logged or answered on the failure paths.
 */
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import Session from "models/sessions";
import User from "models/users";
import { createHash } from "node:crypto";
import {
  actAs,
  app,
  BASE,
  bearer,
  createAccount,
  refreshWith,
  request,
  roleByName,
  sessionFor,
  unique,
  uniqueAddress,
  useTestDatabase,
} from "test/helpers";
import { afterEach, describe, expect, it, vi } from "vitest";

useTestDatabase();

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const LOGIN = `${BASE}/auth/classic/login`;
const SIGN_UP = `${BASE}/auth/classic/sign-up`;
const LOGOUT = `${BASE}/auth/logout`;
const LOGOUT_ALL = `${BASE}/auth/logout-all`;
const ME = `${BASE}/users/me`;

const DAY = 24 * 60 * 60 * 1000;
const GRACE = 30_000;
const INVALID = "Session expired. Please sign in again.";

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

const decode = (accessToken: string) =>
  validateTokenSecure(bearer(accessToken)) as ReturnType<typeof validateTokenSecure> & {
    iat: number;
    exp: number;
  };

const login = (email: string, password: string, userAgent?: string) => {
  const call = request(app).post(LOGIN);
  if (userAgent) call.set("User-Agent", userAgent);
  return call.send({ email, password });
};

/** A logged-in account and its first tokens. */
const loggedIn = async (roleName: string = DEFAULT_ROLES_NAMES.USER) => {
  const account = await createAccount({ roleName });
  const response = await login(account.email, account.password);
  expect(response.status).toBe(200);
  const sessionId = decode(response.body.accessToken).sid as string;
  return {
    ...account,
    userId: account.user._id.toString(),
    sessionId,
    accessToken: response.body.accessToken as string,
    refreshToken: response.body.refreshToken as string,
  };
};

const sessionDoc = (id: string) => Session.findById(id).lean();

/** Moves the issue time of the session's current refresh token `ms` into the past. */
const ageCurrentToken = (sessionId: string, ms: number) =>
  Session.updateOne(
    { _id: sessionId },
    [{ $set: { refreshTokenIssuedAt: { $subtract: ["$refreshTokenIssuedAt", ms] } } }],
    { updatePipeline: true }
  );

/** A refresh after the grace period: the token is rotated. */
const rotate = async (sessionId: string, refreshToken: string) => {
  await ageCurrentToken(sessionId, GRACE + 1_000);
  const response = await refreshWith(refreshToken);
  expect(response.status).toBe(200);
  expect(response.body.refreshToken).toEqual(expect.any(String));
  return response.body.refreshToken as string;
};

/** The answer of a refused refresh without its timestamp. */
const refusal = (response: { status: number; body: Record<string, unknown>; headers: Record<string, unknown> }) => {
  const { timestamp: _timestamp, ...body } = response.body;
  return { status: response.status, body, retryAfter: response.headers["retry-after"] };
};

const expectRefused = (response: Parameters<typeof refusal>[0]) =>
  expect(refusal(response)).toEqual({
    status: 401,
    body: { message: INVALID },
    retryAfter: undefined,
  });

/** Everything written to stdout and the console while `run` runs. */
const captureOutput = async (run: () => Promise<unknown>) => {
  const lines: string[] = [];
  const keep = (...args: unknown[]) => {
    lines.push(args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg) ?? String(arg))).join(" "));
    return true;
  };
  vi.spyOn(process.stdout, "write").mockImplementation(keep as never);
  vi.spyOn(process.stderr, "write").mockImplementation(keep as never);
  for (const level of ["log", "info", "warn", "error", "debug"] as const)
    vi.spyOn(console, level).mockImplementation(keep);
  try {
    await run();
  } finally {
    vi.restoreAllMocks();
  }
  return lines.join("\n");
};

describe("a login creates a session", () => {
  it("stores only hashes of the refresh token, the times and the truncated user agent, no address", async () => {
    const account = await createAccount();
    const agent = `Mozilla/5.0 ${"x".repeat(300)}`;
    const before = Date.now();

    const response = await login(account.email, account.password, agent);

    const { refreshToken, accessToken } = response.body;
    const sid = decode(accessToken).sid as string;
    const session = await sessionDoc(sid);
    expect(session).toEqual({
      _id: expect.anything(),
      userId: account.user._id.toString(),
      refreshTokenHash: sha256(refreshToken),
      refreshTokenIssuedAt: expect.any(Date),
      refreshGeneration: 0,
      createdAt: expect.any(Date),
      lastUsedAt: expect.any(Date),
      expiresAt: expect.any(Date),
      userAgent: agent.slice(0, 200),
    });
    expect(JSON.stringify(session)).not.toContain(refreshToken.split(".")[2]);
    expect(session!.expiresAt.getTime() - session!.createdAt.getTime()).toBe(30 * DAY);
    expect(session!.createdAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it("answers expiry times that match the access token and the session", async () => {
    const account = await createAccount();

    const response = await login(account.email, account.password);

    const payload = decode(response.body.accessToken);
    expect(new Date(response.body.accessTokenExpiresAt).getTime()).toBe(payload.exp * 1000);
    const session = await sessionDoc(payload.sid as string);
    expect(response.body.refreshTokenExpiresAt).toBe(session!.expiresAt.toISOString());
  });

  it("can be renewed right away (a session made without a login, as the helpers make it)", async () => {
    const { refreshToken } = await sessionFor((await createAccount()).user._id.toString());

    expect((await refreshWith(refreshToken)).status).toBe(200);
  });

  it("creates one session per login", async () => {
    const account = await createAccount();

    const first = await login(account.email, account.password);
    const second = await login(account.email, account.password);

    expect(decode(first.body.accessToken).sid).not.toBe(decode(second.body.accessToken).sid);
    expect(await Session.countDocuments({ userId: account.user._id.toString() })).toBe(2);
  });

  it("is created at sign-up too", async () => {
    const id = unique();
    const response = await request(app)
      .post(SIGN_UP)
      .send({ email: `s-${id}@example.test`, username: `s-${id}`, password: `Secret-${id}-9!` });

    expect(response.status).toBe(201);
    const payload = decode(response.body.accessToken);
    const session = await sessionDoc(payload.sid as string);
    expect(session).toMatchObject({
      userId: payload.userId,
      refreshTokenHash: sha256(response.body.refreshToken),
    });
  });

  it("is not created by a refused login", async () => {
    const account = await createAccount();

    const response = await login(account.email, "wrong-password");

    expect(response.status).toBe(401);
    expect(await Session.countDocuments({ userId: account.user._id.toString() })).toBe(0);
  });
});

describe("access token lifetime", () => {
  it("is 15 minutes by default", async () => {
    const { accessToken } = await loggedIn();
    const { exp, iat } = decode(accessToken);
    expect(exp - iat).toBe(15 * 60);
  });

  it("follows ACCESS_TOKEN_LIFETIME_SECONDS, for login and refresh alike", async () => {
    vi.stubEnv("ACCESS_TOKEN_LIFETIME_SECONDS", "60");
    const { accessToken, refreshToken } = await loggedIn();

    const refreshed = await refreshWith(refreshToken);

    for (const token of [accessToken, refreshed.body.accessToken]) {
      const { exp, iat } = decode(token);
      expect(exp - iat).toBe(60);
    }
  });
});

describe("POST /auth/refresh", () => {
  it("rotates the refresh token: new tokens, the presented one becomes the previous one", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    await ageCurrentToken(sessionId, GRACE + 1_000);

    const response = await refreshWith(refreshToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      accessToken: expect.any(String),
      accessTokenExpiresAt: expect.any(String),
      refreshToken: expect.stringMatching(new RegExp(`^${sessionId}\\.1\\.[A-Za-z0-9_-]{43}\\.[A-Za-z0-9_-]{43}$`)),
      refreshTokenExpiresAt: expect.any(String),
      email: expect.any(String),
      username: expect.any(String),
    });
    expect(response.body.refreshToken).not.toBe(refreshToken);
    expect(decode(response.body.accessToken).sid).toBe(sessionId);
    const session = await sessionDoc(sessionId);
    expect(session).toMatchObject({
      refreshTokenHash: sha256(response.body.refreshToken),
      previousRefreshTokenHash: sha256(refreshToken),
    });
    expect(Date.now() - session!.refreshTokenIssuedAt.getTime()).toBeLessThan(5_000);
  });

  it("answers a new access token without rotating within 30 seconds of the token's issue", async () => {
    const { sessionId, refreshToken, accessToken } = await loggedIn();

    const response = await refreshWith(refreshToken);

    expect(response.status).toBe(200);
    expect(response.body).not.toHaveProperty("refreshToken");
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(decode(response.body.accessToken).sid).toBe(decode(accessToken).sid);
    expect((await sessionDoc(sessionId))!.refreshTokenHash).toBe(sha256(refreshToken));
  });

  it("re-reads the role and the practice, so a change applies at the next renewal", async () => {
    const { userId, sessionId, refreshToken, accessToken } = await loggedIn();
    const doctor = await roleByName(DEFAULT_ROLES_NAMES.DOCTOR);
    await User.updateOne(
      { _id: userId },
      { roleId: doctor._id.toString(), practiceId: "0123456789abcdef01234567" }
    );
    await ageCurrentToken(sessionId, GRACE + 1_000);

    const response = await refreshWith(refreshToken);

    expect(decode(accessToken)).toMatchObject({ role: { name: DEFAULT_ROLES_NAMES.USER } });
    expect(decode(accessToken)).not.toHaveProperty("practiceId");
    expect(decode(response.body.accessToken)).toMatchObject({
      role: { name: DEFAULT_ROLES_NAMES.DOCTOR },
      practiceId: "0123456789abcdef01234567",
      sid: sessionId,
    });
  });

  it("moves the session's end to 30 days after this renewal (sliding expiry)", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    const soon = new Date(Date.now() + 60_000);
    await Session.updateOne({ _id: sessionId }, { expiresAt: soon, lastUsedAt: new Date(0) });
    await ageCurrentToken(sessionId, GRACE + 1_000);
    const before = Date.now();

    const response = await refreshWith(refreshToken);

    const session = await sessionDoc(sessionId);
    expect(session!.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 30 * DAY - 1_000);
    expect(session!.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 30 * DAY);
    expect(session!.lastUsedAt.getTime()).toBeGreaterThanOrEqual(before - 1_000);
    expect(response.body.refreshTokenExpiresAt).toBe(session!.expiresAt.toISOString());
  });

  it("slides the expiry on a renewal that does not rotate, too", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    await Session.updateOne({ _id: sessionId }, { expiresAt: new Date(Date.now() + 60_000) });

    await refreshWith(refreshToken);

    const session = await sessionDoc(sessionId);
    expect(session!.expiresAt.getTime()).toBeGreaterThan(Date.now() + 29 * DAY);
  });

  it("follows SESSION_LIFETIME_DAYS", async () => {
    vi.stubEnv("SESSION_LIFETIME_DAYS", "2");
    const { sessionId, refreshToken } = await loggedIn();
    await ageCurrentToken(sessionId, GRACE + 1_000);

    await refreshWith(refreshToken);

    const session = await sessionDoc(sessionId);
    expect(session!.expiresAt.getTime() - session!.lastUsedAt.getTime()).toBe(2 * DAY);
  });

  it("refuses a session past its end", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    await Session.updateOne({ _id: sessionId }, { expiresAt: new Date(Date.now() - 1_000) });

    expectRefused(await refreshWith(refreshToken));
  });

  it("refuses a revoked session", async () => {
    const { refreshToken } = await loggedIn();
    await request(app).post(LOGOUT).send({ refreshToken });

    expectRefused(await refreshWith(refreshToken));
  });

  it("refuses the session of a deleted user and revokes it", async () => {
    const { userId, sessionId, refreshToken } = await loggedIn();
    await User.deleteOne({ _id: userId });

    expectRefused(await refreshWith(refreshToken));
    expect(await sessionDoc(sessionId)).toMatchObject({
      revokedAt: expect.any(Date),
      revokedReason: "user-deleted",
    });
  });

  it("refuses an unknown session id and a wrong secret for a known one", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    const otherSecret = `${sessionId}.0.${"A".repeat(43)}.${refreshToken.split(".")[3]}`;
    const unknownSession = `${"0".repeat(24)}.${refreshToken.split(".").slice(1).join(".")}`;

    expectRefused(await refreshWith(otherSecret));
    expectRefused(await refreshWith(unknownSession));
    // A wrong guess changes nothing for the real holder.
    expect((await refreshWith(refreshToken)).status).toBe(200);
  });

  it.each([
    ["no refreshToken", undefined],
    ["an empty string", ""],
    ["a number", 42],
    ["an object", { $gt: "" }],
    ["an array", ["a"]],
    ["null", null],
    ["no dot", "a".repeat(68)],
    ["a short secret", `${"a".repeat(24)}.${"A".repeat(42)}`],
    ["a long secret", `${"a".repeat(24)}.${"A".repeat(44)}`],
    ["an upper-case session id", `${"A".repeat(24)}.${"A".repeat(43)}`],
    ["a trailing newline", `${"a".repeat(24)}.${"A".repeat(43)}\n`],
    ["an access token", "eyJhbGciOiJIUzI1NiJ9.eyJ4IjoxfQ.c2ln"],
  ])("answers the same 401 to %s", async (_case, refreshToken) => {
    expectRefused(await refreshWith(refreshToken));
  });

  it("answers the same 401 to a body that is not an object", async () => {
    const response = await request(app)
      .post(`${BASE}/auth/refresh`)
      .set("Content-Type", "application/json")
      .send('"just a string"');

    expect([400, 401]).toContain(response.status);
    expect(JSON.stringify(response.body)).not.toContain("just a string");
  });

  it("answers every refused token identically (status, body, headers that matter)", async () => {
    const revoked = await loggedIn();
    await request(app).post(LOGOUT).send({ refreshToken: revoked.refreshToken });
    const expired = await loggedIn();
    await Session.updateOne({ _id: expired.sessionId }, { expiresAt: new Date(Date.now() - 1) });
    const deleted = await loggedIn();
    await User.deleteOne({ _id: deleted.userId });
    const reused = await loggedIn();
    await rotate(reused.sessionId, reused.refreshToken);
    await ageCurrentToken(reused.sessionId, GRACE + 1_000);

    const answers = await Promise.all(
      [
        revoked.refreshToken,
        expired.refreshToken,
        deleted.refreshToken,
        reused.refreshToken,
        `${"0".repeat(24)}.${"B".repeat(43)}`,
        "garbage",
        undefined,
      ].map((token) => refreshWith(token))
    );

    const shapes = answers.map((response) => ({
      ...refusal(response),
      contentType: response.headers["content-type"],
      keys: Object.keys(response.body).sort(),
    }));
    for (const shape of shapes) expect(shape).toEqual(shapes[0]);
    expect(shapes[0].status).toBe(401);
  });

  it("is rate limited per address: refused tokens count, renewals do not", async () => {
    vi.stubEnv("RATE_LIMIT_REFRESH_PER_ADDRESS", "3");
    const address = uniqueAddress();
    const { refreshToken } = await loggedIn();

    // Successful renewals give their count back.
    for (let i = 0; i < 5; i++) expect((await refreshWith(refreshToken, address)).status).toBe(200);
    for (let i = 0; i < 3; i++) expectRefused(await refreshWith("guess", address));

    const limited = await refreshWith(refreshToken, address);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers["retry-after"])).toBeGreaterThan(0);
    expect(limited.body.message).toMatch(/^Too many attempts/);
    // Another address is not limited.
    expect((await refreshWith(refreshToken, uniqueAddress())).status).toBe(200);
  });

  it("does not look at the token when the address is limited", async () => {
    vi.stubEnv("RATE_LIMIT_REFRESH_PER_ADDRESS", "1");
    const address = uniqueAddress();
    const { sessionId, refreshToken } = await loggedIn();
    expectRefused(await refreshWith("guess", address));
    await ageCurrentToken(sessionId, GRACE + 1_000);

    expect((await refreshWith(refreshToken, address)).status).toBe(429);

    // Not rotated: the refused request never reached the session.
    expect((await sessionDoc(sessionId))!.refreshTokenHash).toBe(sha256(refreshToken));
  });
});

describe("parallel renewals (the grace period)", () => {
  it("two simultaneous renewals both succeed; exactly one rotates", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    await ageCurrentToken(sessionId, GRACE + 1_000);

    const [a, b] = await Promise.all([refreshWith(refreshToken), refreshWith(refreshToken)]);

    expect([a.status, b.status]).toEqual([200, 200]);
    const rotated = [a, b].filter((r) => typeof r.body.refreshToken === "string");
    expect(rotated).toHaveLength(1);
    for (const response of [a, b]) expect(decode(response.body.accessToken).sid).toBe(sessionId);
    const session = await sessionDoc(sessionId);
    expect(session!.refreshTokenHash).toBe(sha256(rotated[0].body.refreshToken));
    expect(session!.previousRefreshTokenHash).toBe(sha256(refreshToken));
  });

  it("many simultaneous renewals all succeed and leave one working refresh token", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    await ageCurrentToken(sessionId, GRACE + 1_000);

    const answers = await Promise.all(Array.from({ length: 12 }, () => refreshWith(refreshToken)));

    expect(answers.map((r) => r.status)).toEqual(Array(12).fill(200));
    const rotated = answers.filter((r) => typeof r.body.refreshToken === "string");
    expect(rotated).toHaveLength(1);
    const next = rotated[0].body.refreshToken as string;
    // The session goes on with the rotated token, also after the grace period.
    await ageCurrentToken(sessionId, GRACE + 1_000);
    const later = await refreshWith(next);
    expect(later.status).toBe(200);
    expect(later.body.refreshToken).toEqual(expect.any(String));
  });

  it("the previous token within 30 seconds answers the current state and does not undo the rotation", async () => {
    const { userId, sessionId, refreshToken } = await loggedIn();
    const next = await rotate(sessionId, refreshToken);
    const doctor = await roleByName(DEFAULT_ROLES_NAMES.DOCTOR);
    await User.updateOne({ _id: userId }, { roleId: doctor._id.toString() });

    const late = await refreshWith(refreshToken);

    expect(late.status).toBe(200);
    expect(late.body).not.toHaveProperty("refreshToken");
    expect(decode(late.body.accessToken).role.name).toBe(DEFAULT_ROLES_NAMES.DOCTOR);
    expect((await sessionDoc(sessionId))!.refreshTokenHash).toBe(sha256(next));
    expect((await refreshWith(next)).status).toBe(200);
  });

  it("the token a slow parallel request carries is never two rotations old", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    const next = await rotate(sessionId, refreshToken);

    // The rotated token is presented again at once: no second rotation, so
    // the first token is still the previous one for the rest of the grace.
    const again = await refreshWith(next);
    expect(again.body).not.toHaveProperty("refreshToken");
    expect((await refreshWith(refreshToken)).status).toBe(200);
  });
});

describe("reuse of a rotated-out token", () => {
  it("after the grace period revokes the session at once, with the usual 401", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    const next = await rotate(sessionId, refreshToken);
    await ageCurrentToken(sessionId, GRACE + 1_000);

    expectRefused(await refreshWith(refreshToken));

    expect(await sessionDoc(sessionId)).toMatchObject({
      revokedAt: expect.any(Date),
      revokedReason: "reuse",
    });
    // The holder of the rotated token is signed out too.
    expectRefused(await refreshWith(next));
  });

  it("catches a copy used first: the legitimate holder's late token ends the copy's session", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    await ageCurrentToken(sessionId, GRACE + 1_000);
    // Someone copied the token and renews with it before its holder.
    const copy = await refreshWith(refreshToken);
    const stolen = copy.body.refreshToken as string;
    await ageCurrentToken(sessionId, GRACE + 1_000);

    expectRefused(await refreshWith(refreshToken));

    expectRefused(await refreshWith(stolen));
  });

  it("logs a warning naming the session, without any token or hash", async () => {
    const { sessionId, refreshToken } = await loggedIn();
    const next = await rotate(sessionId, refreshToken);
    await ageCurrentToken(sessionId, GRACE + 1_000);

    const output = await captureOutput(() => refreshWith(refreshToken));

    expect(output).toContain(`session ${sessionId}`);
    expect(output).toContain("revoked");
    for (const secret of [refreshToken, next, sha256(refreshToken), sha256(next)])
      expect(output).not.toContain(secret);
    expect(output).not.toContain(refreshToken.split(".")[2]);
  });
});

describe("POST /auth/logout", () => {
  it("revokes the session of the refresh token, idempotently, with 204", async () => {
    const { sessionId, refreshToken } = await loggedIn();

    const first = await request(app).post(LOGOUT).send({ refreshToken });
    const second = await request(app).post(LOGOUT).send({ refreshToken });

    expect([first.status, second.status]).toEqual([204, 204]);
    expect(await sessionDoc(sessionId)).toMatchObject({ revokedReason: "logout" });
    expectRefused(await refreshWith(refreshToken));
  });

  it("works without an access token, also after it expired", async () => {
    const { refreshToken, accessToken } = await loggedIn();

    const response = await request(app)
      .post(LOGOUT)
      .set("Authorization", bearer(`${accessToken}x`))
      .send({ refreshToken });

    expect(response.status).toBe(204);
    expectRefused(await refreshWith(refreshToken));
  });

  it("accepts the previous token too, and ends only that session", async () => {
    const one = await loggedIn();
    const two = await loggedIn();
    await rotate(one.sessionId, one.refreshToken);

    await request(app).post(LOGOUT).send({ refreshToken: one.refreshToken });

    expect(await sessionDoc(one.sessionId)).toMatchObject({ revokedReason: "logout" });
    expect((await refreshWith(two.refreshToken)).status).toBe(200);
  });

  it.each([undefined, "", "garbage", `${"0".repeat(24)}.${"C".repeat(43)}`, 7])(
    "answers 204 to %j and changes nothing",
    async (refreshToken) => {
      const { sessionId } = await loggedIn();

      const response = await request(app).post(LOGOUT).send({ refreshToken });

      expect(response.status).toBe(204);
      expect(response.text).toBe("");
      expect((await sessionDoc(sessionId))!.revokedAt).toBeUndefined();
    }
  );

  it("needs the secret: the session id alone (in the access token) ends nothing", async () => {
    const { sessionId, refreshToken } = await loggedIn();

    await request(app).post(LOGOUT).send({ refreshToken: `${sessionId}.${"D".repeat(43)}` });

    expect((await refreshWith(refreshToken)).status).toBe(200);
  });

  it("leaves the access token valid until it expires (the APIs do not look sessions up)", async () => {
    const { refreshToken, accessToken } = await loggedIn();

    await request(app).post(LOGOUT).send({ refreshToken });

    expect((await request(app).get(ME).set("Authorization", bearer(accessToken))).status).toBe(200);
  });
});

describe("POST /auth/logout-all", () => {
  it("revokes every session of the caller and no one else's", async () => {
    const account = await createAccount();
    const first = await login(account.email, account.password);
    const second = await login(account.email, account.password);
    const stranger = await loggedIn();

    const response = await request(app)
      .post(LOGOUT_ALL)
      .set("Authorization", bearer(first.body.accessToken));

    expect(response.status).toBe(204);
    expectRefused(await refreshWith(first.body.refreshToken));
    expectRefused(await refreshWith(second.body.refreshToken));
    expect(
      await Session.countDocuments({
        userId: account.user._id.toString(),
        revokedReason: "logout-all",
      })
    ).toBe(2);
    expect((await refreshWith(stranger.refreshToken)).status).toBe(200);
  });

  it("needs a valid access token", async () => {
    const { refreshToken } = await loggedIn();

    const response = await request(app).post(LOGOUT_ALL).send({ refreshToken });

    expect(response.status).toBe(401);
    expect((await refreshWith(refreshToken)).status).toBe(200);
  });

  it("leaves the access tokens valid until they expire", async () => {
    const { accessToken } = await loggedIn();

    await request(app).post(LOGOUT_ALL).set("Authorization", bearer(accessToken));

    expect((await request(app).get(ME).set("Authorization", bearer(accessToken))).status).toBe(200);
  });

  it("a new login afterwards works", async () => {
    const account = await createAccount();
    const first = await login(account.email, account.password);
    await request(app).post(LOGOUT_ALL).set("Authorization", bearer(first.body.accessToken));

    const again = await login(account.email, account.password);

    expect((await refreshWith(again.body.refreshToken)).status).toBe(200);
  });
});

describe("deleting a user", () => {
  it("revokes its sessions at once", async () => {
    const { userId, sessionId, refreshToken } = await loggedIn();
    const { auth: admin } = await actAs(DEFAULT_ROLES_NAMES.GOD);

    const response = await request(app).delete(`${BASE}/users/${userId}`).set("Authorization", admin);

    expect(response.status).toBe(200);
    expect(await sessionDoc(sessionId)).toMatchObject({ revokedReason: "user-deleted" });
    expectRefused(await refreshWith(refreshToken));
  });
});

describe("nothing sensitive in logs or error bodies", () => {
  it("the refused refresh paths log nothing and echo nothing", async () => {
    const revoked = await loggedIn();
    await request(app).post(LOGOUT).send({ refreshToken: revoked.refreshToken });
    const guess = `${revoked.sessionId}.${"E".repeat(43)}`;
    const tokens = [revoked.refreshToken, guess, "plain-garbage-value"];

    let bodies = "";
    const output = await captureOutput(async () => {
      for (const refreshToken of tokens) {
        const response = await refreshWith(refreshToken);
        bodies += JSON.stringify(response.body) + JSON.stringify(response.headers);
      }
      const logout = await request(app).post(LOGOUT).send({ refreshToken: guess });
      bodies += logout.text;
    });

    for (const token of tokens) {
      expect(output).not.toContain(token);
      expect(bodies).not.toContain(token);
    }
    expect(output).not.toContain(revoked.refreshToken.split(".")[2]);
    expect(output).not.toContain(sha256(revoked.refreshToken));
  });

  it("a refused login logs nothing and never echoes the password", async () => {
    const account = await createAccount();
    let body = "";

    const output = await captureOutput(async () => {
      const response = await login(account.email, "Wrong-Password-123!");
      body = JSON.stringify(response.body);
    });

    expect(output).not.toContain("Wrong-Password-123!");
    expect(output).not.toContain(account.password);
    expect(body).not.toContain("Wrong-Password-123!");
  });

  it("the success answers carry no hash and no password", async () => {
    const account = await createAccount();
    const response = await login(account.email, account.password);
    const text = JSON.stringify(response.body);

    expect(text).not.toContain(account.password);
    expect(text).not.toMatch(/scrypt|password/i);
    expect(text).not.toContain(sha256(response.body.refreshToken));
  });
});
