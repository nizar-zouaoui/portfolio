// @vitest-environment node
import { FakeCookieStore } from "testing/cookies";
import { FAKE_JWT } from "testing/jwt";
import { afterEach, describe, expect, it, vi } from "vitest";

import { cookies } from "next/headers";

import { DELETE, GET, POST, PUT } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
const logouts = vi.hoisted(() => [] as unknown[]);
vi.mock("@nizar-repo/auth-sdk", () => ({
  AuthSDK: class {
    async refresh({ body }: { body: { refreshToken: string } }) {
      if (body.refreshToken === "unreachable") throw new Error("ECONNREFUSED");
      return {
        accessToken: "new.token.value",
        accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
        refreshToken: "rotated-refresh",
        refreshTokenExpiresAt: "2030-01-31T00:00:00.000Z",
        email: "a@b.co",
        username: "ann",
      };
    }
    async logout({ body }: { body: unknown }) {
      logouts.push(body);
    }
  },
}));

/** A well-formed refresh token: <24 hex>.<43 base64url>. */
const REFRESH = `${"0123456789abcdef0123456789".slice(0, 24)}.${"A".repeat(43)}`;

const useStore = (store = new FakeCookieStore()) => {
  vi.mocked(cookies).mockResolvedValue(store as never);
  return store;
};

const post = (body: unknown, raw = false) =>
  POST(
    new Request("https://localhost/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: raw ? (body as string) : JSON.stringify(body),
    })
  );

const request = (method: string) =>
  new Request("https://localhost/api/session", { method });

afterEach(() => vi.mocked(cookies).mockReset());

describe("POST /api/session", () => {
  it("creates the session cookies from the login tokens and answers 200 without a token", async () => {
    const store = useStore();
    const response = await post({
      token: FAKE_JWT,
      refreshToken: REFRESH,
      accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
      refreshTokenExpiresAt: "2030-01-31T00:00:00.000Z",
    });
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({ success: true });
    expect(text).not.toContain(REFRESH);
    expect(store.get("AUTH_SESSION")!.value).toBe(FAKE_JWT);
    expect(store.get("API_TOKEN")!.value).toBe(FAKE_JWT);
    expect(store.get("AUTH_STATUS")!.value).toBe("authenticated");
    expect(store.get("AUTH_REFRESH")!.value).toBe(REFRESH);
  });

  it("puts the refresh token in an httpOnly, Secure, SameSite=Lax cookie that lasts as long as the session", async () => {
    const store = useStore();
    await post({
      token: FAKE_JWT,
      refreshToken: REFRESH,
      accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
      refreshTokenExpiresAt: "2030-01-31T00:00:00.000Z",
    });
    expect(store.setCall("AUTH_REFRESH")!.options).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
    expect(store.setCall("AUTH_REFRESH")!.options.expires!.toISOString()).toBe(
      "2030-01-31T00:00:00.000Z"
    );
    expect(store.setCall("AUTH_SESSION")!.options.expires!.toISOString()).toBe(
      "2030-01-01T00:15:00.000Z"
    );
  });

  it("accepts the base64url alphabet of real tokens", async () => {
    const store = useStore();
    const token = "eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOiJ1MS1fIn0.abc-DEF_123";
    expect((await post({ token, refreshToken: REFRESH })).status).toBe(200);
    expect(store.get("AUTH_SESSION")!.value).toBe(token);
  });

  it.each([
    ["missing", undefined, "Refresh token not provided"],
    ["empty", "", "Refresh token not provided"],
    ["a number", 42, "Refresh token not provided"],
    ["malformed", "not-a-refresh-token", "Refresh token is not valid"],
    ["too short", `${"a".repeat(24)}.${"A".repeat(42)}`, "Refresh token is not valid"],
  ])("answers 400 when the refresh token is %s", async (_case, refreshToken, error) => {
    const store = useStore();
    const response = await post({ token: FAKE_JWT, refreshToken });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(store.sets).toHaveLength(0);
  });

  it("answers 400 without a token", async () => {
    const store = useStore();
    const response = await post({});
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Token not provided" });
    expect(store.sets).toHaveLength(0);
  });

  it.each([
    ["an empty string", ""],
    ["a number", 42],
    ["an object", { a: 1 }],
    ["null", null],
  ])("answers 400 for a token that is %s", async (_name, token) => {
    const store = useStore();
    expect((await post({ token })).status).toBe(400);
    expect(store.sets).toHaveLength(0);
  });

  it.each([
    "not-a-jwt",
    "only.two",
    "a.b.c.d",
    "a..c",
    "a b.c.d",
    "<script>.alert.1",
    "a.b.c\n",
    "a.b.c=",
  ])("answers 400 for the malformed token %j", async (token) => {
    const store = useStore();
    const response = await post({ token, refreshToken: REFRESH });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Token is not a valid JWT" });
    expect(store.sets).toHaveLength(0);
  });

  it("answers 400 when the body is not JSON", async () => {
    const store = useStore();
    expect((await post("{not json", true)).status).toBe(400);
    expect(store.sets).toHaveLength(0);
  });

  it("answers 400 when the body is a JSON value that is not an object", async () => {
    useStore();
    expect((await post(null)).status).toBe(400);
    expect((await post("text")).status).toBe(400);
  });

  it("answers 500 when the cookies cannot be set", async () => {
    vi.mocked(cookies).mockRejectedValue(new Error("no store"));
    const response = await post({ token: FAKE_JWT, refreshToken: REFRESH });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to create session" });
  });
});

describe("GET /api/session", () => {
  it("says a session exists, without handing out the token", async () => {
    useStore(new FakeCookieStore({ AUTH_SESSION: FAKE_JWT }));
    const response = await GET(request("GET"));
    const body = await response.json();
    expect(body).toEqual({ authenticated: true });
    expect(JSON.stringify(body)).not.toContain(FAKE_JWT);
  });

  it("says a session exists with only the refresh cookie (the access cookie expired)", async () => {
    useStore(new FakeCookieStore({ AUTH_REFRESH: REFRESH }));
    const body = await (await GET(request("GET"))).json();
    expect(body).toEqual({ authenticated: true });
    expect(JSON.stringify(body)).not.toContain(REFRESH);
  });

  it("says there is no session without the cookie", async () => {
    useStore();
    expect(await (await GET(request("GET"))).json()).toEqual({
      authenticated: false,
    });
  });
});

describe("PUT /api/session", () => {
  it("answers that the session is over when there is no refresh cookie", async () => {
    useStore(new FakeCookieStore({ AUTH_SESSION: FAKE_JWT }));
    const response = await PUT(request("PUT"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      sessionStatus: "SESSION_DELETED",
      userData: null,
    });
  });

  it("renews the session from the refresh cookie and answers with the user, no token", async () => {
    const store = useStore(new FakeCookieStore({ AUTH_REFRESH: REFRESH }));
    const response = await PUT(request("PUT"));
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({
      sessionStatus: "SESSION_UPDATED",
      userData: { email: "a@b.co", username: "ann" },
    });
    expect(text).not.toContain("rotated-refresh");
    expect(text).not.toContain("new.token.value");
    expect(store.get("AUTH_SESSION")!.value).toBe("new.token.value");
    expect(store.get("AUTH_REFRESH")!.value).toBe("rotated-refresh");
  });

  it("answers 503 and keeps the cookies when the auth API cannot be reached", async () => {
    const store = useStore(new FakeCookieStore({ AUTH_REFRESH: "unreachable" }));
    const response = await PUT(request("PUT"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      sessionStatus: "SESSION_UNAVAILABLE",
      userData: null,
    });
    expect(store.deleted).toEqual([]);
  });
});

describe("DELETE /api/session", () => {
  it("ends the session at the auth API and clears the session cookies", async () => {
    logouts.length = 0;
    const store = useStore(
      new FakeCookieStore({ AUTH_SESSION: FAKE_JWT, API_TOKEN: FAKE_JWT, AUTH_REFRESH: REFRESH })
    );
    const response = await DELETE(request("DELETE"));
    expect(await response.json()).toEqual({ success: true });
    expect(logouts).toEqual([{ refreshToken: REFRESH }]);
    expect(store.deleted).toEqual(["AUTH_SESSION", "API_TOKEN", "AUTH_STATUS", "AUTH_REFRESH"]);
  });
});
