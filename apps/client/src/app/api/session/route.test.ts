// @vitest-environment node
import { csrfTokenFor } from "@nizar-repo/auth-types/security/csrf";
import { FakeCookieStore } from "testing/cookies";
import { signToken } from "testing/jwt";
import { accessFor, TEST_SESSION_ID } from "testing/sessionTokens";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookies, headers } from "next/headers";

import { DELETE, GET, POST, PUT } from "./route";
import { POST as SIGN_UP } from "./sign-up/route";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));

const auth = vi.hoisted(() => ({
  calls: [] as { method: string; body: unknown; forwardedFor?: string; base?: string }[],
  /** "ok" or the status the auth API answers to login and sign-up. */
  answer: "ok" as "ok" | number,
}));

vi.mock("@nizar-repo/auth-sdk", async () => {
  const { accessFor: access } = await import("testing/sessionTokens");
  type Api = {
    baseURL: { hostname?: string };
    api: { defaults: { headers: { common: Record<string, string> } } };
  };
  const tokens = (email: string, username: string) => ({
    accessToken: access(`for-${email}`),
    accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
    refreshToken: `${"0123456789abcdef01234567"}.0.${"R".repeat(43)}.${"M".repeat(43)}`,
    refreshTokenExpiresAt: "2030-01-31T00:00:00.000Z",
    email,
    username,
  });
  return {
    AuthSDK: class {
      constructor(private api: Api) {}
      private record(method: string, body: unknown) {
        auth.calls.push({
          method,
          body,
          forwardedFor: this.api.api.defaults.headers.common["X-Forwarded-For"],
          base: this.api.baseURL.hostname,
        });
      }
      private refuse() {
        const status = auth.answer as number;
        throw Object.assign(new Error(`status ${status}`), {
          response: {
            status,
            data: { message: status === 401 ? "Invalid email or password" : "Too many attempts. Try again in 14 minutes." },
            headers: status === 429 ? { "retry-after": "840" } : {},
          },
        });
      }
      async classicSignIn({ body }: { body: { email: string; password: string } }) {
        this.record("login", body);
        if (auth.answer !== "ok") this.refuse();
        return tokens(body.email, "ann");
      }
      async classicSignUp({ body }: { body: { email: string; username: string; password: string } }) {
        this.record("sign-up", body);
        if (auth.answer !== "ok") this.refuse();
        return tokens(body.email, body.username);
      }
      async refresh({ body }: { body: { refreshToken: string } }) {
        this.record("refresh", body);
        return { ...tokens("a@b.co", "ann"), refreshToken: `${"0123456789abcdef01234567"}.1.${"N".repeat(43)}.${"M".repeat(43)}` };
      }
      async logout({ body }: { body: unknown }) {
        this.record("logout", body);
      }
    },
  };
});

const SECRET = "route-test-secret-0123456789abcdef";
const SITE = "https://localhost:3000";
const REFRESH = `${TEST_SESSION_ID}.0.${"A".repeat(43)}.${"M".repeat(43)}`;
let CSRF = "";

const prepareStore = (values: Record<string, string> = {}) => {
  const store = new FakeCookieStore(values);
  vi.mocked(cookies).mockResolvedValue(store as never);
  return store;
};

const cookieHeader = (values: Record<string, string>) =>
  Object.entries(values)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");

/** A request as the browser sends it; the store holds the same cookies. */
const call = (
  method: string,
  {
    path = "/api/session",
    body,
    cookies: jar = {},
    headers: extra = {},
  }: { path?: string; body?: unknown; cookies?: Record<string, string>; headers?: Record<string, string> } = {}
) => {
  prepareStore(jar);
  return new Request(`${SITE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Forwarded-For": "6.6.6.6, 198.51.100.20",
      ...(Object.keys(jar).length > 0 && { Cookie: cookieHeader(jar) }),
      ...extra,
    },
    ...(body !== undefined && { body: typeof body === "string" ? body : JSON.stringify(body) }),
  });
};

const ORIGIN = { Origin: SITE };

beforeEach(async () => {
  process.env.JWT_SECRET_KEY = SECRET;
  process.env.CORS_ORIGINS = SITE;
  CSRF = await csrfTokenFor(SECRET, TEST_SESSION_ID);
  auth.calls.length = 0;
  auth.answer = "ok";
  vi.mocked(headers).mockResolvedValue(new Headers({ "x-forwarded-for": "6.6.6.6, 198.51.100.20" }) as never);
});

afterEach(() => {
  vi.mocked(cookies).mockReset();
  vi.mocked(headers).mockReset();
  delete process.env.JWT_SECRET_KEY;
  delete process.env.CORS_ORIGINS;
});

const LOGIN = { email: "ann@example.test", password: "typed password" };

describe("POST /api/session (login with credentials)", () => {
  it("asks the auth API from the server with the browser's address and answers no token", async () => {
    const req = call("POST", { body: LOGIN, headers: ORIGIN });
    const store = await cookies();

    const response = await POST(req);
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(auth.calls).toEqual([
      { method: "login", body: LOGIN, forwardedFor: "198.51.100.20", base: "http://localhost:4001/api" },
    ]);
    expect(JSON.parse(text)).toEqual({
      success: true,
      userData: { email: LOGIN.email, username: "ann" },
      claims: expect.objectContaining({ email: "doctor@example.com", role: expect.any(Object) }),
    });
    expect(text).not.toContain(accessFor(`for-${LOGIN.email}`).split(".")[1]);
    expect(text).not.toContain("R".repeat(43));
    expect(text).not.toContain("typed password");
    expect((store as unknown as FakeCookieStore).get("__Host-AUTH_SESSION")!.value).toBe(accessFor(`for-${LOGIN.email}`));
  });

  it("sets exactly the five session cookies with their flags and deletes API_TOKEN", async () => {
    const req = call("POST", { body: LOGIN, headers: ORIGIN });
    const store = (await cookies()) as unknown as FakeCookieStore;

    await POST(req);

    expect(store.sets.map((set) => [set.name, set.options.httpOnly])).toEqual([
      ["__Host-AUTH_SESSION", true],
      ["__Host-CSRF_TOKEN", false],
      ["__Host-AUTH_STATUS", false],
      ["__Host-AUTH_REFRESH", true],
      ["__Host-AUTH_USERNAME", true],
      ["AUTH_SESSION", false],
      ["AUTH_REFRESH", false],
      ["CSRF_TOKEN", false],
      ["AUTH_STATUS", false],
      ["API_TOKEN", false],
    ]);
    for (const set of store.sets)
      expect(set.options).toMatchObject({ secure: true, sameSite: "lax", path: "/" });
    expect(store.setCall("API_TOKEN")!.options.expires!.getTime()).toBe(0);
    expect(store.setCall("__Host-CSRF_TOKEN")!.value).toBe(CSRF);
    expect(store.setCall("__Host-AUTH_SESSION")!.options.expires!.toISOString()).toBe("2030-01-01T00:15:00.000Z");
    for (const name of ["__Host-AUTH_REFRESH", "__Host-CSRF_TOKEN", "__Host-AUTH_STATUS"])
      expect(store.setCall(name)!.options.expires!.toISOString()).toBe("2030-01-31T00:00:00.000Z");
  });

  it("no longer accepts tokens from the browser", async () => {
    const req = call("POST", {
      body: { token: accessFor("forged"), refreshToken: REFRESH },
      headers: ORIGIN,
    });
    const store = (await cookies()) as unknown as FakeCookieStore;

    const response = await POST(req);

    expect(response.status).toBe(400);
    expect(store.sets).toEqual([]);
    expect(auth.calls).toEqual([]);
  });

  it.each([
    ["without Origin", {}],
    ["from another origin", { Origin: "https://evil.example" }],
    ["with Sec-Fetch-Site: cross-site", { ...ORIGIN, "Sec-Fetch-Site": "cross-site" }],
    ["with Sec-Fetch-Site: same-site", { ...ORIGIN, "Sec-Fetch-Site": "same-site" }],
  ])("is refused %s (login CSRF), before asking the auth API", async (_case, extra) => {
    const req = call("POST", { body: LOGIN, headers: extra });
    const store = (await cookies()) as unknown as FakeCookieStore;

    const response = await POST(req);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ message: "Request refused: cross-site request check failed" });
    expect(auth.calls).toEqual([]);
    expect(store.sets).toEqual([]);
  });

  it("needs no CSRF token: there is no session yet (an old one does not block a new login)", async () => {
    const req = call("POST", { body: LOGIN, headers: ORIGIN, cookies: { "__Host-AUTH_REFRESH": REFRESH } });
    expect((await POST(req)).status).toBe(200);
  });

  it("passes a refusal on: 401 with its message, 429 with Retry-After, no cookie", async () => {
    auth.answer = 401;
    let req = call("POST", { body: LOGIN, headers: ORIGIN });
    let response = await POST(req);
    expect(response.status).toBe(401);
    expect((await response.json()).message).toBe("Invalid email or password");

    auth.answer = 429;
    req = call("POST", { body: LOGIN, headers: ORIGIN });
    const store = (await cookies()) as unknown as FakeCookieStore;
    response = await POST(req);
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("840");
    expect(store.sets).toEqual([]);
  });

  it.each([
    ["no body", undefined],
    ["not JSON", "{"],
    ["no password", { email: "a@b.co" }],
    ["a password that is not text", { email: "a@b.co", password: 12345678 }],
    ["an over-long password", { email: "a@b.co", password: "x".repeat(1025) }],
  ])("answers 400 for %s", async (_case, body) => {
    expect((await POST(call("POST", { body, headers: ORIGIN }))).status).toBe(400);
    expect(auth.calls).toEqual([]);
  });
});

describe("POST /api/session/sign-up", () => {
  const ACCOUNT = { email: "new@example.test", username: "newbie", password: "typed password" };

  it("signs up from the server, sets the cookies and answers 201 without a token", async () => {
    const req = call("POST", { path: "/api/session/sign-up", body: ACCOUNT, headers: ORIGIN });
    const store = (await cookies()) as unknown as FakeCookieStore;

    const response = await SIGN_UP(req);
    const text = await response.text();

    expect(response.status).toBe(201);
    expect(auth.calls[0]).toMatchObject({ method: "sign-up", body: ACCOUNT, forwardedFor: "198.51.100.20" });
    expect(JSON.parse(text).userData).toEqual({ email: ACCOUNT.email, username: "newbie" });
    expect(text).not.toContain("R".repeat(43));
    expect(store.sets.map((set) => set.name)).toEqual([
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

  it("is refused from another origin", async () => {
    const req = call("POST", { path: "/api/session/sign-up", body: ACCOUNT, headers: { Origin: "https://evil.example" } });
    expect((await SIGN_UP(req)).status).toBe(403);
    expect(auth.calls).toEqual([]);
  });

  it("needs a username", async () => {
    const req = call("POST", {
      path: "/api/session/sign-up",
      body: { email: ACCOUNT.email, password: ACCOUNT.password },
      headers: ORIGIN,
    });
    expect((await SIGN_UP(req)).status).toBe(400);
  });
});

describe("GET /api/session (claims)", () => {
  it("answers the claims of a valid access cookie, never a token, and changes nothing", async () => {
    const token = await signToken({
      secret: SECRET,
      payload: {
        userId: "u1",
        email: "ann@example.test",
        role: { name: "DOCTOR", accessResources: [{ resource: "PATIENTS", accessPrivilege: "READ_ALL" }] },
        practiceId: "0000000000000000000000a1",
        sid: TEST_SESSION_ID,
      },
    });
    const req = call("GET", { cookies: { "__Host-AUTH_SESSION": token, "__Host-AUTH_REFRESH": REFRESH } });
    const store = (await cookies()) as unknown as FakeCookieStore;

    const response = await GET(req);
    const text = await response.text();

    expect(JSON.parse(text)).toMatchObject({
      authenticated: true,
      claims: {
        userId: "u1",
        email: "ann@example.test",
        role: { name: "DOCTOR" },
        practiceId: "0000000000000000000000a1",
        accessTokenExpiresAt: expect.any(String),
      },
    });
    expect(text).not.toContain(token.split(".")[1]);
    expect(text).not.toContain(TEST_SESSION_ID);
    expect(store.sets).toEqual([]);
    expect(store.deleted).toEqual([]);
    expect(auth.calls).toEqual([]);
  });

  it("answers no claims and not authenticated without cookies", async () => {
    expect(await (await GET(call("GET"))).json()).toEqual({ authenticated: false, claims: null });
  });
});

describe("PUT /api/session (renewal)", () => {
  const session = { "__Host-AUTH_REFRESH": REFRESH, "__Host-CSRF_TOKEN": "" };

  it("needs the session's X-CSRF-Token and the site's Origin", async () => {
    const jar = { ...session, "__Host-CSRF_TOKEN": CSRF };
    for (const extra of <Record<string, string>[]>[{}, ORIGIN, { ...ORIGIN, "X-CSRF-Token": "A".repeat(43) }, { "X-CSRF-Token": CSRF }]) {
      const response = await PUT(call("PUT", { cookies: jar, headers: extra }));
      expect(response.status).toBe(403);
    }
    expect(auth.calls).toEqual([]);
  });

  it("renews with the right header, forwarding the browser's address, and answers claims but no token", async () => {
    const req = call("PUT", { cookies: { ...session, "__Host-CSRF_TOKEN": CSRF }, headers: { ...ORIGIN, "X-CSRF-Token": CSRF } });

    const response = await PUT(req);
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(JSON.parse(text)).toMatchObject({
      sessionStatus: "SESSION_UPDATED",
      userData: { email: "a@b.co", username: "ann" },
      claims: { email: "doctor@example.com" },
    });
    expect(auth.calls).toEqual([
      expect.objectContaining({ method: "refresh", forwardedFor: "198.51.100.20" }),
    ]);
    expect(text).not.toContain("N".repeat(43));
  });

  it("needs only the Origin without any session cookie (and answers that there is none)", async () => {
    const response = await PUT(call("PUT", { headers: ORIGIN }));
    expect(response.status).toBe(200);
    expect((await response.json()).sessionStatus).toBe("SESSION_DELETED");
  });
});

describe("DELETE /api/session (logout)", () => {
  it("is refused without the CSRF header: the session stays", async () => {
    const req = call("DELETE", { cookies: { "__Host-AUTH_REFRESH": REFRESH }, headers: ORIGIN });
    const store = (await cookies()) as unknown as FakeCookieStore;

    expect((await DELETE(req)).status).toBe(403);
    expect(store.deleted).toEqual([]);
    expect(auth.calls).toEqual([]);
  });

  it("ends the session at the auth API and clears every cookie, API_TOKEN included", async () => {
    const req = call("DELETE", {
      cookies: { "__Host-AUTH_REFRESH": REFRESH, API_TOKEN: "old", "__Host-CSRF_TOKEN": CSRF },
      headers: { ...ORIGIN, "X-CSRF-Token": CSRF },
    });
    const store = (await cookies()) as unknown as FakeCookieStore;

    const response = await DELETE(req);

    expect(response.status).toBe(200);
    expect(auth.calls).toEqual([expect.objectContaining({ method: "logout", body: { refreshToken: REFRESH } })]);
    expect(store.deleted).toEqual([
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
});
