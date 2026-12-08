// @vitest-environment node
import { csrfTokenFor } from "@nizar-repo/auth-types/security/csrf";
import { FakeCookieStore } from "testing/cookies";
import { signToken } from "testing/jwt";
import { accessFor, TEST_SESSION_ID } from "testing/sessionTokens";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookies, headers } from "next/headers";

import {
  claimsOfTokens,
  currentSession,
  deleteSession,
  renewFromCookie,
  renewSession,
  resolveProxySession,
  sessionToken,
  sessionWrites,
  signIn,
  signOutEverywhere,
  updateSession,
} from ".";
import {
  needsRenewal,
  RENEW_MARGIN_SECONDS,
  SESSION_COOKIES,
  sessionCookieWrites,
  tokenExpiry,
} from "./cookies";
import { SESSION_STATUS } from "./SessionTypes";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));

/** What the fake auth API answers, and what it was asked. */
const authApi = vi.hoisted(() => ({
  /** Every SDK built: its base URL and X-Forwarded-For. */
  built: [] as { hostname?: string; forwardedFor?: string }[],
  signIns: [] as { kind: string; body: Record<string, string>; forwardedFor?: string }[],
  /** "ok" or an HTTP status for login and sign-up. */
  signInAnswer: "ok" as string | number,
  refresh: [] as { refreshToken: string; bearer?: string; forwardedFor?: string }[],
  logout: [] as { refreshToken: string }[],
  logoutAll: [] as { bearer?: string }[],
  /** "renew" | "renew-without-rotation" | 401 | 429 | 500 | "network" */
  refreshAnswer: "renew" as string | number,
  logoutAllAnswer: 204 as number,
}));

vi.mock("@nizar-repo/auth-sdk", async () => {
  const { accessFor } = await import("testing/sessionTokens");
  const httpError = (status: number) =>
    Object.assign(new Error(`status ${status}`), {
      isAxiosError: true,
      response: {
        status,
        data: {
          message: "x",
          fields: [{ path: "password", msg: "bad", value: "the-typed-password", location: "body" }],
        },
        headers: status === 429 ? { "retry-after": "840" } : {},
      },
    });
  type Api = {
    baseURL: { hostname?: string };
    api: { defaults: { headers: { common: Record<string, string> } } };
  };
  return {
    AuthSDK: class {
      constructor(private api: Api) {
        authApi.built.push({ hostname: api.baseURL.hostname, forwardedFor: this.forwardedFor });
      }
      private get bearer() {
        return this.api.api.defaults.headers.common.Authorization;
      }
      private get forwardedFor() {
        return this.api.api.defaults.headers.common["X-Forwarded-For"];
      }
      private async answerSignIn(kind: string, body: Record<string, string>) {
        authApi.signIns.push({ kind, body, forwardedFor: this.forwardedFor });
        if (typeof authApi.signInAnswer === "number") throw httpError(authApi.signInAnswer);
        return {
          accessToken: accessFor(`login-${body.email}`),
          accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
          refreshToken: "0123456789abcdef01234567.secret",
          refreshTokenExpiresAt: "2030-01-31T00:00:00.000Z",
          email: body.email,
          username: body.username ?? "doctor",
        };
      }
      classicSignIn({ body }: { body: Record<string, string> }) {
        return this.answerSignIn("login", body);
      }
      classicSignUp({ body }: { body: Record<string, string> }) {
        return this.answerSignIn("sign-up", body);
      }
      async refresh({ body }: { body: { refreshToken: string } }) {
        authApi.refresh.push({
          refreshToken: body.refreshToken,
          bearer: this.bearer,
          forwardedFor: this.forwardedFor,
        });
        // A pause, so two calls at the same time would show crossed tokens.
        await new Promise((resolve) => setTimeout(resolve, 5));
        const answer = authApi.refreshAnswer;
        if (answer === "network") throw new Error("ECONNREFUSED");
        if (typeof answer === "number") throw httpError(answer);
        return {
          accessToken: accessFor(body.refreshToken),
          accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
          ...(answer === "renew" && { refreshToken: `rotated-${body.refreshToken}` }),
          refreshTokenExpiresAt: "2030-01-31T00:00:00.000Z",
          email: "doctor@example.com",
          username: "doctor",
        };
      }
      async logout({ body }: { body: { refreshToken: string } }) {
        authApi.logout.push(body);
      }
      async logoutAll() {
        authApi.logoutAll.push({ bearer: this.bearer });
        if (authApi.logoutAllAnswer !== 204) throw httpError(authApi.logoutAllAnswer);
      }
    },
  };
});

const SECRET = "session-secret-for-tests";
const NOW = new Date("2030-01-01T00:00:00.000Z");
const nowSeconds = () => Math.floor(NOW.getTime() / 1000);

const useStore = (store: FakeCookieStore) => {
  vi.mocked(cookies).mockResolvedValue(store as never);
  return store;
};

const TOKENS = {
  accessToken: accessFor("login"),
  accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
  refreshToken: "0123456789abcdef01234567.secret",
  refreshTokenExpiresAt: "2030-01-31T00:00:00.000Z",
  username: "ann",
};
const CSRF = "c".repeat(43);

/** The address the gateway saw, as the Next server receives it. */
const useRequestHeaders = (forwardedFor?: string) =>
  vi
    .mocked(headers)
    .mockResolvedValue(new Headers(forwardedFor ? { "x-forwarded-for": forwardedFor } : {}) as never);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  process.env.JWT_SECRET_KEY = SECRET;
  authApi.built.length = 0;
  authApi.signIns.length = 0;
  authApi.signInAnswer = "ok";
  authApi.refresh.length = 0;
  authApi.logout.length = 0;
  authApi.logoutAll.length = 0;
  authApi.refreshAnswer = "renew";
  authApi.logoutAllAnswer = 204;
  useRequestHeaders();
});

afterEach(() => {
  vi.useRealTimers();
  vi.mocked(cookies).mockReset();
  vi.mocked(headers).mockReset();
  delete process.env.JWT_SECRET_KEY;
  delete process.env.AUTH_API_URL;
});

describe("the session cookies", () => {
  it("are the access token, the CSRF token, the status and the refresh token; the old readable token cookie is deleted", () => {
    const writes = sessionCookieWrites(TOKENS, CSRF);

    expect(writes.map(({ name, value }) => [name, value])).toEqual([
      ["__Host-AUTH_SESSION", TOKENS.accessToken],
      ["__Host-CSRF_TOKEN", CSRF],
      ["__Host-AUTH_STATUS", "authenticated"],
      ["__Host-AUTH_REFRESH", TOKENS.refreshToken],
      ["__Host-AUTH_USERNAME", "ann"],
      ["AUTH_SESSION", ""],
      ["AUTH_REFRESH", ""],
      ["CSRF_TOKEN", ""],
      ["AUTH_STATUS", ""],
      ["API_TOKEN", ""],
    ]);
    expect(writes.find((write) => write.name === "API_TOKEN")!.options.expires.getTime()).toBe(0);
  });

  it("keep both tokens and the username from scripts; only the CSRF token and the status are readable", () => {
    const flags = Object.fromEntries(
      sessionCookieWrites(TOKENS, CSRF).map(({ name, options }) => [name, options])
    );

    for (const name of ["__Host-AUTH_SESSION", "__Host-AUTH_REFRESH", "__Host-AUTH_USERNAME"])
      expect(flags[name]).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/" });
    for (const name of ["__Host-CSRF_TOKEN", "__Host-AUTH_STATUS"])
      expect(flags[name]).toMatchObject({ httpOnly: false, secure: true, sameSite: "lax", path: "/" });
  });

  it("expire with the access token, and with the session for the others", () => {
    const expires = Object.fromEntries(
      sessionCookieWrites(TOKENS, CSRF)
        .filter(({ name }) => name.startsWith("__Host-"))
        .map(({ name, options }) => [name, options.expires.toISOString()])
    );

    expect(expires).toEqual({
      "__Host-AUTH_SESSION": TOKENS.accessTokenExpiresAt,
      "__Host-CSRF_TOKEN": TOKENS.refreshTokenExpiresAt,
      "__Host-AUTH_STATUS": TOKENS.refreshTokenExpiresAt,
      "__Host-AUTH_REFRESH": TOKENS.refreshTokenExpiresAt,
      "__Host-AUTH_USERNAME": TOKENS.refreshTokenExpiresAt,
    });
  });

  it("delete a username left by an earlier session when the auth API answered none", () => {
    const write = sessionCookieWrites({ ...TOKENS, username: undefined }, CSRF).find(
      ({ name }) => name === "__Host-AUTH_USERNAME"
    );

    expect(write).toMatchObject({ value: "", options: { httpOnly: true } });
    expect(write!.options.expires.getTime()).toBe(0);
  });

  it("leave the refresh cookie alone when a renewal did not rotate", () => {
    const writes = sessionCookieWrites({ ...TOKENS, refreshToken: undefined }, CSRF);

    expect(writes.map((write) => write.name)).not.toContain("__Host-AUTH_REFRESH");
  });

  it("fall back to the token's exp when no expiry time is given", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 900 });

    const [access] = sessionCookieWrites({ ...TOKENS, accessToken: token, accessTokenExpiresAt: "" }, CSRF);

    expect(access.options.expires.getTime()).toBe((nowSeconds() + 900) * 1000);
  });

  it("never get an invalid date", () => {
    for (const write of sessionCookieWrites(
      {
        accessToken: "x.y.z",
        accessTokenExpiresAt: "nonsense",
        refreshToken: "r",
        refreshTokenExpiresAt: "",
      },
      CSRF
    ))
      expect(Number.isNaN(write.options.expires.getTime())).toBe(false);
  });
});

describe("tokenExpiry and needsRenewal", () => {
  it("reads exp without verifying, and null for anything else", async () => {
    expect(tokenExpiry(await signToken({ secret: "x", exp: 2_000_000_000 }))!.getTime()).toBe(
      2_000_000_000_000
    );
    expect(tokenExpiry("garbage")).toBeNull();
    expect(tokenExpiry(undefined)).toBeNull();
  });

  it(`renews when less than ${RENEW_MARGIN_SECONDS} seconds are left, or no expiry is known`, () => {
    const now = NOW.getTime();
    expect(needsRenewal(new Date(now + 60_000), now)).toBe(false);
    expect(needsRenewal(new Date(now + RENEW_MARGIN_SECONDS * 1000), now)).toBe(true);
    expect(needsRenewal(new Date(now - 1), now)).toBe(true);
    expect(needsRenewal(null, now)).toBe(true);
  });
});

describe("sessionWrites", () => {
  it("puts the CSRF token of the token's session in the readable cookie", async () => {
    const writes = await sessionWrites(TOKENS);

    expect(writes.find((write) => write.name === "__Host-CSRF_TOKEN")!.value).toBe(
      await csrfTokenFor(SECRET, TEST_SESSION_ID)
    );
  });

  it("matches the fixed vector route-protection's tests check (both sides agree)", async () => {
    process.env.JWT_SECRET_KEY = "test-only-jwt-secret-0123456789abcdef";

    const writes = await sessionWrites({ ...TOKENS, accessToken: accessFor("x", "0123456789abcdef01234567") });

    expect(writes.find((write) => write.name === "__Host-CSRF_TOKEN")!.value).toBe(
      "dNB0XmcC4Ftg5pJmj6qGsz63opdPVa1Ar9WUPuIntnk"
    );
  });

  it("refuses to set up a session without a session id or without the secret", async () => {
    await expect(sessionWrites({ ...TOKENS, accessToken: "a.b.c" })).rejects.toThrow();
    delete process.env.JWT_SECRET_KEY;
    await expect(sessionWrites(TOKENS)).rejects.toThrow();
  });
});

describe("signIn (POST /api/session and /api/session/sign-up)", () => {
  it("logs in at the auth API itself (not through the gateway), forwarding the browser's address", async () => {
    const store = useStore(new FakeCookieStore());

    const result = await signIn({ kind: "login", email: "ann@example.test", password: "typed" }, "203.0.113.9");

    expect(result).toMatchObject({ ok: true, status: 200 });
    expect(authApi.signIns).toEqual([
      { kind: "login", body: { email: "ann@example.test", password: "typed" }, forwardedFor: "203.0.113.9" },
    ]);
    expect(authApi.built[0].hostname).toBe("http://localhost:4001/api");
    expect(store.sets.map((call) => call.name)).toEqual([
      "__Host-AUTH_SESSION",
      "__Host-CSRF_TOKEN",
      "__Host-AUTH_STATUS",
      "__Host-AUTH_REFRESH",
      "__Host-AUTH_USERNAME",
      "AUTH_SESSION",
      "AUTH_REFRESH",
      "CSRF_TOKEN",
      "AUTH_STATUS",
      "API_TOKEN",
    ]);
  });

  it("uses AUTH_API_URL when set", async () => {
    process.env.AUTH_API_URL = "http://auth.internal:3000/api/";
    useStore(new FakeCookieStore());

    await signIn({ kind: "login", email: "a@example.test", password: "p" }, undefined);

    expect(authApi.built[0]).toEqual({ hostname: "http://auth.internal:3000/api", forwardedFor: undefined });
  });

  it("signs up with the username", async () => {
    useStore(new FakeCookieStore());

    const result = await signIn(
      { kind: "sign-up", email: "new@example.test", username: "new", password: "typed-password" },
      "203.0.113.10"
    );

    expect(result).toMatchObject({ ok: true, status: 201 });
    expect(authApi.signIns[0]).toMatchObject({ kind: "sign-up", body: { username: "new" } });
  });

  it("passes a refusal on with its status and Retry-After, without the submitted values, and sets no cookie", async () => {
    authApi.signInAnswer = 429;
    const store = useStore(new FakeCookieStore());

    const result = await signIn(
      { kind: "login", email: "a@example.test", password: "the-typed-password" },
      "203.0.113.9"
    );

    expect(result).toEqual({
      ok: false,
      status: 429,
      retryAfter: "840",
      body: { message: "x", fields: [{ path: "password", msg: "bad", location: "body", type: undefined }] },
    });
    expect(JSON.stringify(result)).not.toContain("the-typed-password");
    expect(store.sets).toEqual([]);
  });

  it("answers 502 when the auth API fails or cannot be reached", async () => {
    authApi.signInAnswer = 500;
    useStore(new FakeCookieStore());

    expect(await signIn({ kind: "login", email: "a@example.test", password: "p" }, undefined)).toMatchObject({
      ok: false,
      status: 502,
    });
  });
});

describe("claims", () => {
  it("are the allow-listed fields of the token, with the username and the session's end", () => {
    expect(claimsOfTokens({ ...TOKENS, username: "doctor" })).toEqual({
      userId: "0000000000000000000000a1",
      email: "doctor@example.com",
      username: "doctor",
      role: { name: "DOCTOR", accessResources: [{ resource: "PATIENTS", accessPrivilege: "READ_ALL" }] },
      practiceId: "0000000000000000000000a1",
      emailConfirmed: false,
      accessTokenExpiresAt: new Date(1_893_457_800 * 1000).toISOString(),
      sessionExpiresAt: TOKENS.refreshTokenExpiresAt,
    });
  });

  it("currentSession (GET) reads a valid access cookie, renews nothing, and never answers a token", async () => {
    const token = await signToken({
      secret: SECRET,
      exp: nowSeconds() + 600,
      payload: {
        userId: "u1",
        email: "doctor@example.com",
        role: { name: "USER", accessResources: [] },
        sid: "session-id-not-answered",
      },
    });
    useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": token, "__Host-AUTH_REFRESH": "refresh-1" }));

    const session = await currentSession();

    expect(session).toMatchObject({ authenticated: true, claims: { userId: "u1", role: { name: "USER" } } });
    expect(JSON.stringify(session)).not.toContain(token.split(".")[1]);
    expect(JSON.stringify(session)).not.toContain("session-id-not-answered");
    expect(authApi.refresh).toEqual([]);
  });

  it("currentSession answers the username the server kept at login, next to a valid access cookie only", async () => {
    const payload = {
      userId: "u1",
      email: "ann@example.com",
      role: { name: "USER", accessResources: [] },
    };
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 600, payload });
    useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": token, "__Host-AUTH_USERNAME": "ann" }));
    expect((await currentSession()).claims?.username).toBe("ann");

    // No kept name: null, never a guess.
    useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": token }));
    expect((await currentSession()).claims?.username).toBeNull();

    // A forged access cookie gives no claims, so the name is not answered either.
    const forged = await signToken({ secret: "another", exp: nowSeconds() + 600, payload });
    useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": forged, "__Host-AUTH_USERNAME": "ann" }));
    expect(await currentSession()).toEqual({ authenticated: false, claims: null });
  });

  it("currentSession: an expired or forged access cookie gives no claims; a refresh cookie still means a session", async () => {
    const expired = await signToken({ secret: SECRET, exp: nowSeconds() - 1 });
    const forged = await signToken({ secret: "another", exp: nowSeconds() + 600 });
    useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": expired, "__Host-AUTH_REFRESH": "refresh-1" }));
    expect(await currentSession()).toEqual({ authenticated: true, claims: null });
    useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": forged }));
    expect(await currentSession()).toEqual({ authenticated: false, claims: null });
    useStore(new FakeCookieStore());
    expect(await currentSession()).toEqual({ authenticated: false, claims: null });
    expect(authApi.refresh).toEqual([]);
  });
});

describe("renewSession", () => {
  it("asks the auth API with the refresh token and no bearer token", async () => {
    const result = await renewSession("refresh-1");

    expect(result).toMatchObject({ status: "renewed", tokens: { accessToken: accessFor("refresh-1") } });
    expect(authApi.refresh).toEqual([{ refreshToken: "refresh-1", bearer: undefined, forwardedFor: undefined }]);
  });

  it("forwards the browser address it is given, so failed renewals count per browser", async () => {
    await renewSession("refresh-1", "203.0.113.7");

    expect(authApi.refresh[0].forwardedFor).toBe("203.0.113.7");
  });

  it.each([
    [401, "rejected"],
    [400, "rejected"],
    [429, "unavailable"],
    [500, "unavailable"],
    ["network", "unavailable"],
  ])("tells a %s apart: %s", async (answer, status) => {
    authApi.refreshAnswer = answer;

    expect(await renewSession("refresh-1")).toEqual({ status });
  });
});

describe("updateSession (PUT /api/session)", () => {
  it("forwards the last X-Forwarded-For entry of the request (what the gateway saw), never the browser's own entries", async () => {
    useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "refresh-1" }));
    useRequestHeaders("6.6.6.6, 198.51.100.4");

    await updateSession();

    expect(authApi.refresh[0].forwardedFor).toBe("198.51.100.4");
  });

  it("renews from the refresh cookie and replaces the cookies", async () => {
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "refresh-1", "__Host-AUTH_SESSION": "old" }));

    const result = await updateSession();

    expect(result).toEqual({
      sessionStatus: SESSION_STATUS.SESSION_UPDATED,
      userData: { email: "doctor@example.com", username: "doctor" },
      claims: expect.objectContaining({ userId: "0000000000000000000000a1", username: "doctor" }),
    });
    expect(store.get("__Host-AUTH_SESSION")!.value).toBe(accessFor("refresh-1"));
    expect(store.get("__Host-CSRF_TOKEN")!.value).toBe(await csrfTokenFor(SECRET, TEST_SESSION_ID));
    expect(store.setCall("API_TOKEN")!.options.expires!.getTime()).toBe(0);
    expect(store.get("__Host-AUTH_REFRESH")!.value).toBe("rotated-refresh-1");
  });

  it("keeps the refresh cookie when the renewal did not rotate", async () => {
    authApi.refreshAnswer = "renew-without-rotation";
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "refresh-1" }));

    await updateSession();

    expect(store.get("__Host-AUTH_REFRESH")!.value).toBe("refresh-1");
    expect(store.setCall("__Host-AUTH_REFRESH")).toBeUndefined();
    expect(store.get("__Host-AUTH_SESSION")!.value).toBe(accessFor("refresh-1"));
  });

  it("ends the session without a refresh cookie (an access token alone renews nothing)", async () => {
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": "still-valid-access" }));

    const result = await updateSession();

    expect(result).toEqual({ sessionStatus: SESSION_STATUS.SESSION_DELETED, userData: null, claims: null });
    expect(authApi.refresh).toEqual([]);
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
  });

  it("clears every cookie when the auth API refuses the refresh token", async () => {
    authApi.refreshAnswer = 401;
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "revoked", "__Host-AUTH_SESSION": "x" }));

    const result = await updateSession();

    expect(result).toEqual({ sessionStatus: SESSION_STATUS.SESSION_DELETED, userData: null, claims: null });
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
  });

  it.each([429, 500, "network"])(
    "keeps the cookies when the auth API cannot be asked (%s)",
    async (answer) => {
      authApi.refreshAnswer = answer;
      const store = useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "refresh-1" }));

      const result = await updateSession();

      expect(result).toEqual({ sessionStatus: SESSION_STATUS.SESSION_UNAVAILABLE, userData: null, claims: null });
      expect(store.deleted).toEqual([]);
    }
  );

  it("renews with the refresh token of its own request when two run at the same time", async () => {
    const first = new FakeCookieStore({ "__Host-AUTH_REFRESH": "of-ann" });
    const second = new FakeCookieStore({ "__Host-AUTH_REFRESH": "of-bob" });
    vi.mocked(cookies)
      .mockResolvedValueOnce(first as never)
      .mockResolvedValueOnce(second as never);

    await Promise.all([updateSession(), updateSession()]);

    expect(first.get("__Host-AUTH_SESSION")!.value).toBe(accessFor("of-ann"));
    expect(second.get("__Host-AUTH_SESSION")!.value).toBe(accessFor("of-bob"));
  });

  it("never answers a token", async () => {
    useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "refresh-1" }));

    const text = JSON.stringify(await updateSession());

    expect(text).not.toContain("refresh-1");
    expect(text).not.toContain(accessFor("refresh-1"));
    expect(text).not.toContain(accessFor("refresh-1").split(".")[2]);
  });
});

describe("sessionToken (route handlers)", () => {
  it("answers the cookie's access token while it has time left, without asking the auth API", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 600 });
    useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": token, "__Host-AUTH_REFRESH": "refresh-1" }));

    expect(await sessionToken()).toBe(token);
    expect(authApi.refresh).toEqual([]);
  });

  it.each([
    ["expired", -60],
    ["about to expire", RENEW_MARGIN_SECONDS - 1],
  ])("renews an %s access token from the refresh cookie", async (_case, left) => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + left });
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": token, "__Host-AUTH_REFRESH": "refresh-1" }));

    expect(await sessionToken()).toBe(accessFor("refresh-1"));
    expect(store.get("__Host-AUTH_REFRESH")!.value).toBe("rotated-refresh-1");
  });

  it("renews when the access cookie is gone (it expires with the token)", async () => {
    useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "refresh-1" }));

    expect(await sessionToken()).toBe(accessFor("refresh-1"));
  });

  it("renews a token signed with another secret rather than using it", async () => {
    const forged = await signToken({ secret: "another-secret", exp: nowSeconds() + 600 });
    useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": forged, "__Host-AUTH_REFRESH": "refresh-1" }));

    expect(await sessionToken()).toBe(accessFor("refresh-1"));
  });

  it("is null without any session cookie", async () => {
    useStore(new FakeCookieStore());

    expect(await sessionToken()).toBeNull();
  });

  it("is null, and the cookies are cleared, when the refresh token is refused", async () => {
    authApi.refreshAnswer = 401;
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "revoked" }));

    expect(await sessionToken()).toBeNull();
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
  });

  it("is null without the signing secret", async () => {
    delete process.env.JWT_SECRET_KEY;
    useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "refresh-1" }));

    expect(await sessionToken()).toBeNull();
  });
});

describe("renewFromCookie", () => {
  it("is null without a refresh cookie, and asks nothing", async () => {
    useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": "x" }));

    expect(await renewFromCookie()).toBeNull();
    expect(authApi.refresh).toEqual([]);
  });

  it("keeps the cookies when the auth API cannot be asked", async () => {
    authApi.refreshAnswer = 500;
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "refresh-1" }));

    expect(await renewFromCookie()).toBeNull();
    expect(store.deleted).toEqual([]);
  });
});

describe("resolveProxySession (the proxy)", () => {
  const jar = (values: Record<string, string>) => ({
    get: (name: string) => (name in values ? { value: values[name] } : undefined),
  });

  it("forwards the gateway-seen address of the page request", async () => {
    await resolveProxySession(
      jar({ "__Host-AUTH_REFRESH": "refresh-1" }),
      new Headers({ "x-forwarded-for": "1.2.3.4, 198.51.100.5" })
    );

    expect(authApi.refresh[0].forwardedFor).toBe("198.51.100.5");
  });

  it("is a session for a valid access token with time left, with nothing to write", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 600 });

    expect(await resolveProxySession(jar({ "__Host-AUTH_SESSION": token }))).toEqual({ authenticated: true });
  });

  it("renews an expired access token and answers the cookies to write", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() - 1 });

    const session = await resolveProxySession(jar({ "__Host-AUTH_SESSION": token, "__Host-AUTH_REFRESH": "refresh-1" }));

    expect(session.authenticated).toBe(true);
    expect(session.writes!.map((write) => [write.name, write.value])).toEqual([
      ["__Host-AUTH_SESSION", accessFor("refresh-1")],
      ["__Host-CSRF_TOKEN", await csrfTokenFor(SECRET, TEST_SESSION_ID)],
      ["__Host-AUTH_STATUS", "authenticated"],
      ["__Host-AUTH_REFRESH", "rotated-refresh-1"],
      ["__Host-AUTH_USERNAME", expect.any(String)],
      ["AUTH_SESSION", ""],
      ["AUTH_REFRESH", ""],
      ["CSRF_TOKEN", ""],
      ["AUTH_STATUS", ""],
      ["API_TOKEN", ""],
    ]);
  });

  it("is no session and clears the cookies when the refresh token is refused", async () => {
    authApi.refreshAnswer = 401;

    expect(await resolveProxySession(jar({ "__Host-AUTH_REFRESH": "revoked" }))).toEqual({
      authenticated: false,
      clear: true,
    });
  });

  it("keeps a still valid token when the auth API cannot be asked", async () => {
    authApi.refreshAnswer = 500;
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 5 });

    expect(await resolveProxySession(jar({ "__Host-AUTH_SESSION": token, "__Host-AUTH_REFRESH": "r" }))).toEqual({
      authenticated: true,
    });
    expect(await resolveProxySession(jar({ "__Host-AUTH_REFRESH": "r" }))).toEqual({ authenticated: false });
  });

  it("is no session without cookies or without the secret", async () => {
    expect(await resolveProxySession(jar({}))).toEqual({ authenticated: false });
    delete process.env.JWT_SECRET_KEY;
    expect(await resolveProxySession(jar({ "__Host-AUTH_REFRESH": "r" }))).toEqual({ authenticated: false });
    expect(authApi.refresh).toEqual([]);
  });
});

describe("deleteSession (logout)", () => {
  it("ends the session at the auth API with the refresh cookie and clears every cookie", async () => {
    const store = useStore(
      new FakeCookieStore({ "__Host-AUTH_SESSION": "a", API_TOKEN: "b", "__Host-AUTH_STATUS": "authenticated", "__Host-AUTH_REFRESH": "refresh-1" })
    );

    await deleteSession();

    expect(authApi.logout).toEqual([{ refreshToken: "refresh-1" }]);
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
    expect(store.get("__Host-AUTH_REFRESH")).toBeUndefined();
  });

  it("clears the cookies even without a refresh cookie", async () => {
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": "a" }));

    await deleteSession();

    expect(authApi.logout).toEqual([]);
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
  });
});

describe("signOutEverywhere", () => {
  it("calls logout-all with the session's access token and clears the cookies", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 600 });
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": token, "__Host-AUTH_REFRESH": "refresh-1" }));

    expect(await signOutEverywhere()).toBe("done");
    expect(authApi.logoutAll).toEqual([{ bearer: `Bearer ${token}` }]);
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
  });

  it("renews an expired access token first", async () => {
    useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "refresh-1" }));

    expect(await signOutEverywhere()).toBe("done");
    expect(authApi.logoutAll).toEqual([{ bearer: `Bearer ${accessFor("refresh-1")}` }]);
  });

  it("answers signed-out without a session", async () => {
    useStore(new FakeCookieStore());

    expect(await signOutEverywhere()).toBe("signed-out");
    expect(authApi.logoutAll).toEqual([]);
  });

  it("keeps the cookies when the auth API did not do it", async () => {
    authApi.logoutAllAnswer = 500;
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 600 });
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": token, "__Host-AUTH_REFRESH": "refresh-1" }));

    expect(await signOutEverywhere()).toBe("failed");
    expect(store.deleted).toEqual([]);
  });
});

describe("signOutEverywhere when the access token has expired (P29 round 2)", () => {
  it("renews with the refresh cookie and then ends every session", async () => {
    const expired = await signToken({ secret: SECRET, exp: nowSeconds() - 60 });
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": expired, "__Host-AUTH_REFRESH": "refresh-1" }));

    expect(await signOutEverywhere()).toBe("done");

    expect(authApi.refresh.map((call) => call.refreshToken)).toEqual(["refresh-1"]);
    expect(authApi.logoutAll).toEqual([{ bearer: `Bearer ${accessFor("refresh-1")}` }]);
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
  });

  it("with a stale refresh cookie (the renewal is refused) still ends the session with it and answers done", async () => {
    authApi.refreshAnswer = 401;
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "stale-refresh" }));

    expect(await signOutEverywhere()).toBe("done");

    expect(authApi.logoutAll).toEqual([]);
    expect(authApi.logout).toEqual([{ refreshToken: "stale-refresh" }]);
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
  });

  it("keeps the cookies when the auth API can be asked nothing at all", async () => {
    authApi.refreshAnswer = "network";
    const logout = vi.spyOn(authApi.logout, "push").mockImplementation(() => {
      throw new Error("ECONNREFUSED");
    });
    const store = useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "refresh-1" }));

    expect(await signOutEverywhere()).toBe("failed");

    expect(store.deleted).toEqual([]);
    logout.mockRestore();
  });

  it("answers signed-out without any session cookie", async () => {
    useStore(new FakeCookieStore());
    expect(await signOutEverywhere()).toBe("signed-out");
  });
});

describe("two cookies of one name on the Next server (P29 round 2)", () => {
  const withRawCookies = (cookie: string) =>
    vi.mocked(headers).mockResolvedValue(new Headers({ cookie }) as never);

  it("sessionToken fails closed: no token, nothing renewed", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 600 });
    useStore(new FakeCookieStore({ "__Host-AUTH_SESSION": token, "__Host-AUTH_REFRESH": "refresh-1" }));
    withRawCookies(`__Host-AUTH_SESSION=${token}; __Host-AUTH_SESSION=other; __Host-AUTH_REFRESH=refresh-1; __Host-AUTH_REFRESH=planted`);

    expect(await sessionToken()).toBeNull();
    expect(authApi.refresh).toEqual([]);
  });

  it("updateSession does not renew a duplicated refresh cookie", async () => {
    useStore(new FakeCookieStore({ "__Host-AUTH_REFRESH": "refresh-1" }));
    withRawCookies("__Host-AUTH_REFRESH=refresh-1; __Host-AUTH_REFRESH=planted");

    expect((await updateSession())!.sessionStatus).toBe(SESSION_STATUS.SESSION_DELETED);
    expect(authApi.refresh).toEqual([]);
  });

  it("the proxy's session resolution fails closed on a duplicated access or refresh cookie", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 600 });
    const jar = (values: Record<string, string>) => ({
      get: (name: string) => (name in values ? { value: values[name] } : undefined),
    });
    for (const raw of [
      `__Host-AUTH_SESSION=${token}; __Host-AUTH_SESSION=${token}`,
      `__Host-AUTH_SESSION=${token}; __Host-AUTH_REFRESH=a; __Host-AUTH_REFRESH=b`,
    ])
      expect(
        await resolveProxySession(
          jar({ "__Host-AUTH_SESSION": token, "__Host-AUTH_REFRESH": "a" }),
          new Headers({ cookie: raw })
        )
      ).toEqual({ authenticated: false });
    expect(authApi.refresh).toEqual([]);
  });

  it("ignores the unprefixed names of earlier versions", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 600 });
    useStore(new FakeCookieStore({ AUTH_SESSION: token, AUTH_REFRESH: "refresh-1" }));

    expect(await sessionToken()).toBeNull();
    expect(authApi.refresh).toEqual([]);
  });
});
