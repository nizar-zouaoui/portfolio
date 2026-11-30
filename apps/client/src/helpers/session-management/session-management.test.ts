// @vitest-environment node
import { FakeCookieStore } from "testing/cookies";
import { signToken } from "testing/jwt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookies } from "next/headers";

import {
  createSession,
  deleteSession,
  renewFromCookie,
  renewSession,
  resolveProxySession,
  sessionToken,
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
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

/** What the fake auth API answers, and what it was asked. */
const authApi = vi.hoisted(() => ({
  refresh: [] as { refreshToken: string; bearer?: string }[],
  logout: [] as { refreshToken: string }[],
  logoutAll: [] as { bearer?: string }[],
  /** "renew" | "renew-without-rotation" | 401 | 429 | 500 | "network" */
  refreshAnswer: "renew" as string | number,
  logoutAllAnswer: 204 as number,
}));

vi.mock("@nizar-repo/auth-sdk", () => {
  const httpError = (status: number) =>
    Object.assign(new Error(`status ${status}`), {
      isAxiosError: true,
      response: { status, data: { message: "x" } },
    });
  return {
    AuthSDK: class {
      constructor(
        private api: { api: { defaults: { headers: { common: Record<string, string> } } } }
      ) {}
      private get bearer() {
        return this.api.api.defaults.headers.common.Authorization;
      }
      async refresh({ body }: { body: { refreshToken: string } }) {
        authApi.refresh.push({ refreshToken: body.refreshToken, bearer: this.bearer });
        // A pause, so two calls at the same time would show crossed tokens.
        await new Promise((resolve) => setTimeout(resolve, 5));
        const answer = authApi.refreshAnswer;
        if (answer === "network") throw new Error("ECONNREFUSED");
        if (typeof answer === "number") throw httpError(answer);
        return {
          accessToken: `access-for-${body.refreshToken}`,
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
  accessToken: "aaa.bbb.ccc",
  accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
  refreshToken: "0123456789abcdef01234567.secret",
  refreshTokenExpiresAt: "2030-01-31T00:00:00.000Z",
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  process.env.JWT_SECRET_KEY = SECRET;
  authApi.refresh.length = 0;
  authApi.logout.length = 0;
  authApi.logoutAll.length = 0;
  authApi.refreshAnswer = "renew";
  authApi.logoutAllAnswer = 204;
});

afterEach(() => {
  vi.useRealTimers();
  vi.mocked(cookies).mockReset();
  delete process.env.JWT_SECRET_KEY;
});

describe("the session cookies", () => {
  it("are the access token twice, the status and the refresh token", () => {
    const writes = sessionCookieWrites(TOKENS);

    expect(writes.map(({ name, value }) => [name, value])).toEqual([
      ["AUTH_SESSION", TOKENS.accessToken],
      ["API_TOKEN", TOKENS.accessToken],
      ["AUTH_STATUS", "authenticated"],
      ["AUTH_REFRESH", TOKENS.refreshToken],
    ]);
  });

  it("keep the access and refresh tokens from scripts; only API_TOKEN and the status are readable", () => {
    const flags = Object.fromEntries(
      sessionCookieWrites(TOKENS).map(({ name, options }) => [name, options])
    );

    expect(flags.AUTH_REFRESH).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/" });
    expect(flags.AUTH_SESSION).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/" });
    expect(flags.API_TOKEN).toMatchObject({ httpOnly: false, secure: true, sameSite: "lax" });
    expect(flags.AUTH_STATUS).toMatchObject({ httpOnly: false, secure: true, sameSite: "lax" });
  });

  it("expire with the access token, and with the session for the status and the refresh token", () => {
    const expires = Object.fromEntries(
      sessionCookieWrites(TOKENS).map(({ name, options }) => [name, options.expires.toISOString()])
    );

    expect(expires).toEqual({
      AUTH_SESSION: TOKENS.accessTokenExpiresAt,
      API_TOKEN: TOKENS.accessTokenExpiresAt,
      AUTH_STATUS: TOKENS.refreshTokenExpiresAt,
      AUTH_REFRESH: TOKENS.refreshTokenExpiresAt,
    });
  });

  it("leave the refresh cookie alone when a renewal did not rotate", () => {
    const writes = sessionCookieWrites({ ...TOKENS, refreshToken: undefined });

    expect(writes.map((write) => write.name)).not.toContain("AUTH_REFRESH");
  });

  it("fall back to the token's exp when no expiry time is given", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 900 });

    const [access] = sessionCookieWrites({ ...TOKENS, accessToken: token, accessTokenExpiresAt: "" });

    expect(access.options.expires.getTime()).toBe((nowSeconds() + 900) * 1000);
  });

  it("never get an invalid date", () => {
    for (const write of sessionCookieWrites({
      accessToken: "x.y.z",
      accessTokenExpiresAt: "nonsense",
      refreshToken: "r",
      refreshTokenExpiresAt: "",
    }))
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

describe("createSession", () => {
  it("sets the four session cookies", async () => {
    const store = useStore(new FakeCookieStore());

    await createSession(TOKENS);

    expect(store.sets.map((c) => c.name)).toEqual([...SESSION_COOKIES]);
    expect(store.get("AUTH_REFRESH")!.value).toBe(TOKENS.refreshToken);
  });
});

describe("renewSession", () => {
  it("asks the auth API with the refresh token and no bearer token", async () => {
    const result = await renewSession("refresh-1");

    expect(result).toMatchObject({ status: "renewed", tokens: { accessToken: "access-for-refresh-1" } });
    expect(authApi.refresh).toEqual([{ refreshToken: "refresh-1", bearer: undefined }]);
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
  it("renews from the refresh cookie and replaces the cookies", async () => {
    const store = useStore(new FakeCookieStore({ AUTH_REFRESH: "refresh-1", AUTH_SESSION: "old" }));

    const result = await updateSession();

    expect(result).toEqual({
      sessionStatus: SESSION_STATUS.SESSION_UPDATED,
      userData: { email: "doctor@example.com", username: "doctor" },
    });
    expect(store.get("AUTH_SESSION")!.value).toBe("access-for-refresh-1");
    expect(store.get("API_TOKEN")!.value).toBe("access-for-refresh-1");
    expect(store.get("AUTH_REFRESH")!.value).toBe("rotated-refresh-1");
  });

  it("keeps the refresh cookie when the renewal did not rotate", async () => {
    authApi.refreshAnswer = "renew-without-rotation";
    const store = useStore(new FakeCookieStore({ AUTH_REFRESH: "refresh-1" }));

    await updateSession();

    expect(store.get("AUTH_REFRESH")!.value).toBe("refresh-1");
    expect(store.setCall("AUTH_REFRESH")).toBeUndefined();
    expect(store.get("AUTH_SESSION")!.value).toBe("access-for-refresh-1");
  });

  it("ends the session without a refresh cookie (an access token alone renews nothing)", async () => {
    const store = useStore(new FakeCookieStore({ AUTH_SESSION: "still-valid-access" }));

    const result = await updateSession();

    expect(result).toEqual({ sessionStatus: SESSION_STATUS.SESSION_DELETED, userData: null });
    expect(authApi.refresh).toEqual([]);
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
  });

  it("clears every cookie when the auth API refuses the refresh token", async () => {
    authApi.refreshAnswer = 401;
    const store = useStore(new FakeCookieStore({ AUTH_REFRESH: "revoked", AUTH_SESSION: "x" }));

    const result = await updateSession();

    expect(result).toEqual({ sessionStatus: SESSION_STATUS.SESSION_DELETED, userData: null });
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
  });

  it.each([429, 500, "network"])(
    "keeps the cookies when the auth API cannot be asked (%s)",
    async (answer) => {
      authApi.refreshAnswer = answer;
      const store = useStore(new FakeCookieStore({ AUTH_REFRESH: "refresh-1" }));

      const result = await updateSession();

      expect(result).toEqual({ sessionStatus: SESSION_STATUS.SESSION_UNAVAILABLE, userData: null });
      expect(store.deleted).toEqual([]);
    }
  );

  it("renews with the refresh token of its own request when two run at the same time", async () => {
    const first = new FakeCookieStore({ AUTH_REFRESH: "of-ann" });
    const second = new FakeCookieStore({ AUTH_REFRESH: "of-bob" });
    vi.mocked(cookies)
      .mockResolvedValueOnce(first as never)
      .mockResolvedValueOnce(second as never);

    await Promise.all([updateSession(), updateSession()]);

    expect(first.get("AUTH_SESSION")!.value).toBe("access-for-of-ann");
    expect(second.get("AUTH_SESSION")!.value).toBe("access-for-of-bob");
  });

  it("never answers a token", async () => {
    useStore(new FakeCookieStore({ AUTH_REFRESH: "refresh-1" }));

    const text = JSON.stringify(await updateSession());

    expect(text).not.toContain("refresh-1");
    expect(text).not.toContain("access-for");
  });
});

describe("sessionToken (route handlers)", () => {
  it("answers the cookie's access token while it has time left, without asking the auth API", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 600 });
    useStore(new FakeCookieStore({ AUTH_SESSION: token, AUTH_REFRESH: "refresh-1" }));

    expect(await sessionToken()).toBe(token);
    expect(authApi.refresh).toEqual([]);
  });

  it.each([
    ["expired", -60],
    ["about to expire", RENEW_MARGIN_SECONDS - 1],
  ])("renews an %s access token from the refresh cookie", async (_case, left) => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + left });
    const store = useStore(new FakeCookieStore({ AUTH_SESSION: token, AUTH_REFRESH: "refresh-1" }));

    expect(await sessionToken()).toBe("access-for-refresh-1");
    expect(store.get("AUTH_REFRESH")!.value).toBe("rotated-refresh-1");
  });

  it("renews when the access cookie is gone (it expires with the token)", async () => {
    useStore(new FakeCookieStore({ AUTH_REFRESH: "refresh-1" }));

    expect(await sessionToken()).toBe("access-for-refresh-1");
  });

  it("renews a token signed with another secret rather than using it", async () => {
    const forged = await signToken({ secret: "another-secret", exp: nowSeconds() + 600 });
    useStore(new FakeCookieStore({ AUTH_SESSION: forged, AUTH_REFRESH: "refresh-1" }));

    expect(await sessionToken()).toBe("access-for-refresh-1");
  });

  it("is null without any session cookie", async () => {
    useStore(new FakeCookieStore());

    expect(await sessionToken()).toBeNull();
  });

  it("is null, and the cookies are cleared, when the refresh token is refused", async () => {
    authApi.refreshAnswer = 401;
    const store = useStore(new FakeCookieStore({ AUTH_REFRESH: "revoked" }));

    expect(await sessionToken()).toBeNull();
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
  });

  it("is null without the signing secret", async () => {
    delete process.env.JWT_SECRET_KEY;
    useStore(new FakeCookieStore({ AUTH_REFRESH: "refresh-1" }));

    expect(await sessionToken()).toBeNull();
  });
});

describe("renewFromCookie", () => {
  it("is null without a refresh cookie, and asks nothing", async () => {
    useStore(new FakeCookieStore({ AUTH_SESSION: "x" }));

    expect(await renewFromCookie()).toBeNull();
    expect(authApi.refresh).toEqual([]);
  });

  it("keeps the cookies when the auth API cannot be asked", async () => {
    authApi.refreshAnswer = 500;
    const store = useStore(new FakeCookieStore({ AUTH_REFRESH: "refresh-1" }));

    expect(await renewFromCookie()).toBeNull();
    expect(store.deleted).toEqual([]);
  });
});

describe("resolveProxySession (the proxy)", () => {
  const jar = (values: Record<string, string>) => ({
    get: (name: string) => (name in values ? { value: values[name] } : undefined),
  });

  it("is a session for a valid access token with time left, with nothing to write", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 600 });

    expect(await resolveProxySession(jar({ AUTH_SESSION: token }))).toEqual({ authenticated: true });
  });

  it("renews an expired access token and answers the cookies to write", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() - 1 });

    const session = await resolveProxySession(jar({ AUTH_SESSION: token, AUTH_REFRESH: "refresh-1" }));

    expect(session.authenticated).toBe(true);
    expect(session.writes!.map((write) => [write.name, write.value])).toEqual([
      ["AUTH_SESSION", "access-for-refresh-1"],
      ["API_TOKEN", "access-for-refresh-1"],
      ["AUTH_STATUS", "authenticated"],
      ["AUTH_REFRESH", "rotated-refresh-1"],
    ]);
  });

  it("is no session and clears the cookies when the refresh token is refused", async () => {
    authApi.refreshAnswer = 401;

    expect(await resolveProxySession(jar({ AUTH_REFRESH: "revoked" }))).toEqual({
      authenticated: false,
      clear: true,
    });
  });

  it("keeps a still valid token when the auth API cannot be asked", async () => {
    authApi.refreshAnswer = 500;
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 5 });

    expect(await resolveProxySession(jar({ AUTH_SESSION: token, AUTH_REFRESH: "r" }))).toEqual({
      authenticated: true,
    });
    expect(await resolveProxySession(jar({ AUTH_REFRESH: "r" }))).toEqual({ authenticated: false });
  });

  it("is no session without cookies or without the secret", async () => {
    expect(await resolveProxySession(jar({}))).toEqual({ authenticated: false });
    delete process.env.JWT_SECRET_KEY;
    expect(await resolveProxySession(jar({ AUTH_REFRESH: "r" }))).toEqual({ authenticated: false });
    expect(authApi.refresh).toEqual([]);
  });
});

describe("deleteSession (logout)", () => {
  it("ends the session at the auth API with the refresh cookie and clears every cookie", async () => {
    const store = useStore(
      new FakeCookieStore({ AUTH_SESSION: "a", API_TOKEN: "b", AUTH_STATUS: "authenticated", AUTH_REFRESH: "refresh-1" })
    );

    await deleteSession();

    expect(authApi.logout).toEqual([{ refreshToken: "refresh-1" }]);
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
    expect(store.get("AUTH_REFRESH")).toBeUndefined();
  });

  it("clears the cookies even without a refresh cookie", async () => {
    const store = useStore(new FakeCookieStore({ AUTH_SESSION: "a" }));

    await deleteSession();

    expect(authApi.logout).toEqual([]);
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
  });
});

describe("signOutEverywhere", () => {
  it("calls logout-all with the session's access token and clears the cookies", async () => {
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 600 });
    const store = useStore(new FakeCookieStore({ AUTH_SESSION: token, AUTH_REFRESH: "refresh-1" }));

    expect(await signOutEverywhere()).toBe("done");
    expect(authApi.logoutAll).toEqual([{ bearer: `Bearer ${token}` }]);
    expect(store.deleted).toEqual([...SESSION_COOKIES]);
  });

  it("renews an expired access token first", async () => {
    useStore(new FakeCookieStore({ AUTH_REFRESH: "refresh-1" }));

    expect(await signOutEverywhere()).toBe("done");
    expect(authApi.logoutAll).toEqual([{ bearer: "Bearer access-for-refresh-1" }]);
  });

  it("answers signed-out without a session", async () => {
    useStore(new FakeCookieStore());

    expect(await signOutEverywhere()).toBe("signed-out");
    expect(authApi.logoutAll).toEqual([]);
  });

  it("keeps the cookies when the auth API did not do it", async () => {
    authApi.logoutAllAnswer = 500;
    const token = await signToken({ secret: SECRET, exp: nowSeconds() + 600 });
    const store = useStore(new FakeCookieStore({ AUTH_SESSION: token, AUTH_REFRESH: "refresh-1" }));

    expect(await signOutEverywhere()).toBe("failed");
    expect(store.deleted).toEqual([]);
  });
});
