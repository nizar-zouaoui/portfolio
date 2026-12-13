// @vitest-environment node
import { signToken } from "testing/jwt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";

import { authPaths, config, proxy, publicPaths, publicPrefixes } from "./proxy";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));

/** The fake auth API's answer to POST /auth/refresh, and the tokens it was given. */
const authApi = vi.hoisted(() => ({
  answer: "renew" as "renew" | 401 | 500,
  asked: [] as string[],
  forwardedFor: [] as (string | undefined)[],
}));
/** The renewed access token the fake auth API answers (with a session id). */
const RENEWED = vi.hoisted(() => {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "HS256" })}.${part({ userId: "u1", sid: "0123456789abcdef01234567", exp: 2_000_000_000 })}.sig`;
});
vi.mock("@nizar-repo/auth-sdk", () => ({
  AuthSDK: class {
    constructor(
      private api: { api: { defaults: { headers: { common: Record<string, string> } } } }
    ) {}
    async refresh({ body }: { body: { refreshToken: string } }) {
      authApi.asked.push(body.refreshToken);
      authApi.forwardedFor.push(this.api.api.defaults.headers.common["X-Forwarded-For"]);
      if (authApi.answer !== "renew")
        throw Object.assign(new Error("refused"), { response: { status: authApi.answer } });
      return {
        accessToken: RENEWED,
        accessTokenExpiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
        refreshToken: "rotated-refresh-token",
        refreshTokenExpiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        email: "a@b.co",
        username: "ann",
      };
    }
  },
}));

const SECRET = "proxy-secret";

/** The cookies the next request sends. */
let jar: Record<string, string> = {};

const request = (path: string) =>
  new NextRequest(`https://localhost:3000${path}`, {
    headers: {
      cookie: Object.entries(jar)
        .map(([name, value]) => `${name}=${value}`)
        .join("; "),
      "x-forwarded-for": "6.6.6.6, 198.51.100.30",
    },
  });

const signedInAs = async (secret = SECRET, exp?: number) => {
  jar = { "__Host-AUTH_SESSION": await signToken({ secret, exp }) };
};

const signedOut = () => {
  jar = {};
};

const outcome = (response: Response) =>
  response.headers.get("location")
    ? new URL(response.headers.get("location")!).pathname
    : response.headers.get("x-middleware-next")
      ? "next"
      : `status ${response.status}`;

beforeEach(() => {
  process.env.JWT_SECRET_KEY = SECRET;
  authApi.answer = "renew";
  authApi.asked = [];
  authApi.forwardedFor = [];
  jar = {};
});

afterEach(() => {
  delete process.env.JWT_SECRET_KEY;
});

/** The Set-Cookie headers of a response, by cookie name. */
const setCookies = (response: Response) =>
  Object.fromEntries(
    response.headers.getSetCookie().map((line) => [line.split("=")[0], line])
  );

describe("proxy paths", () => {
  it("knows the public and the auth paths", () => {
    expect(publicPaths).toEqual([
      "/",
      "/about-us",
      "/doctors",
      "/confirm-email",
      "/forgot-password",
      "/reset-password",
    ]);
    expect(publicPrefixes).toEqual(["/doctors/"]);
    expect(authPaths).toEqual(["/login", "/sign-up"]);
  });

  /** Whether the proxy runs for a path, by the patterns of its matcher. */
  const runsFor = (pathname: string) =>
    config.matcher.some((pattern) => new RegExp(`^${pattern}$`).test(pathname));

  it("stays out of the way of the site icon and of Next's static files", () => {
    for (const pathname of ["/icon.svg", "/favicon.ico", "/_next/static/chunks/main.js", "/_next/image"])
      expect(runsFor(pathname), pathname).toBe(false);
  });

  it("runs for every page and route, also ones named like the icon", () => {
    for (const pathname of ["/", "/login", "/profile", "/doctors/a-practice", "/api/session", "/icons", "/icon", "/api/icon.svg"])
      expect(runsFor(pathname), pathname).toBe(true);
  });
});

describe("proxy for a signed-out visitor", () => {
  beforeEach(signedOut);

  it.each(["/", "/about-us"])("lets %s through", async (path) => {
    expect(outcome(await proxy(request(path)))).toBe("next");
  });

  it("lets the email confirmation page through without a session (a link may be opened in any browser)", async () => {
    expect(outcome(await proxy(request("/confirm-email")))).toBe("next");
  });

  it.each(["/forgot-password", "/reset-password"])(
    "lets the password page %s through without a session (whoever forgot it cannot sign in)",
    async (path) => {
      expect(outcome(await proxy(request(path)))).toBe("next");
    }
  );

  it.each(["/api/email/confirm", "/api/email/resend", "/api/profile/email", "/api/password/forgot", "/api/password/reset"])(
    "leaves %s to the route itself (it answers JSON, never a redirect)",
    async (path) => {
      expect(outcome(await proxy(request(path)))).toBe("next");
    }
  );

  it.each(["/doctors", "/doctors?city=Tunis&q=ortho&page=2", "/doctors/amira-ben-salah", "/doctors/unknown"])(
    "lets the public doctor page %s through without a session",
    async (path) => {
      expect(outcome(await proxy(request(path)))).toBe("next");
    }
  );

  it.each(["/doctorsx", "/doctor", "/doctors-admin"])(
    "does not treat %s as a doctor page",
    async (path) => {
      expect(outcome(await proxy(request(path)))).toBe("/login");
    }
  );

  it.each(["/login", "/sign-up"])("lets %s through", async (path) => {
    expect(outcome(await proxy(request(path)))).toBe("next");
  });

  it.each(["/dashboard", "/dashboard/patients", "/anything-else", "/about-us/x"])(
    "redirects %s to the login page",
    async (path) => {
      expect(outcome(await proxy(request(path)))).toBe("/login");
    }
  );

  it("lets the session route through", async () => {
    expect(outcome(await proxy(request("/api/session")))).toBe("next");
  });

  it("lets the application route through: it answers 401 itself", async () => {
    expect(outcome(await proxy(request("/api/application")))).toBe("next");
  });

  it("redirects the application page to the login page", async () => {
    expect(outcome(await proxy(request("/application")))).toBe("/login");
  });

  it.each(["/api/profile", "/api/bookings", "/api/bookings/65f0000000000000000000b1/cancel"])(
    "lets %s through: it answers 401 itself",
    async (path) => {
      expect(outcome(await proxy(request(path)))).toBe("next");
    }
  );

  it.each(["/profile", "/appointments", "/book"])("redirects %s to the login page", async (path) => {
    expect(outcome(await proxy(request(path)))).toBe("/login");
  });

  it("sends an unknown page to sign in first, not to the page-not-found page (P53)", async () => {
    const response = await proxy(request("/no-such-page"));
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/no-such-page");
  });

  it("lets an unknown page under a public path through, to its page-not-found page (P53)", async () => {
    expect(outcome(await proxy(request("/doctors/no-such-dentist")))).toBe("next");
  });

  it("sends a private page to the login page with the page as the return path", async () => {
    const response = await proxy(
      request("/book?doctor=amira&act=65f0000000000000000000a1&at=2026-12-01T08%3A00%3A00.000Z")
    );
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe(
      "/book?doctor=amira&act=65f0000000000000000000a1&at=2026-12-01T08%3A00%3A00.000Z"
    );
  });
});

describe("proxy for a signed-in visitor", () => {
  beforeEach(() => signedInAs());

  it.each(["/", "/about-us", "/doctors", "/doctors/amira-ben-salah"])("lets %s through", async (path) => {
    expect(outcome(await proxy(request(path)))).toBe("next");
  });

  it.each(["/login", "/sign-up"])("redirects %s to the home page", async (path) => {
    expect(outcome(await proxy(request(path)))).toBe("/");
  });

  it("redirects the login page to a same-site return path, never to another site", async () => {
    const back = await proxy(request("/login?next=%2Fbook%3Fdoctor%3Damira"));
    const away = await proxy(request("/login?next=https%3A%2F%2Fevil.example%2F"));
    const sneaky = await proxy(request("/sign-up?next=%2F%2Fevil.example"));

    expect(back.headers.get("location")).toBe("https://localhost:3000/book?doctor=amira");
    expect(away.headers.get("location")).toBe("https://localhost:3000/");
    expect(sneaky.headers.get("location")).toBe("https://localhost:3000/");
  });

  it.each(["/profile", "/appointments", "/book?doctor=a"])("lets %s through", async (path) => {
    expect(outcome(await proxy(request(path)))).toBe("next");
  });

  it("lets an unknown page through, to the page-not-found page (P53)", async () => {
    expect(outcome(await proxy(request("/no-such-page")))).toBe("next");
  });

  it.each(["/dashboard", "/dashboard/patients", "/anything-else", "/application"])(
    "lets %s through",
    async (path) => {
      expect(outcome(await proxy(request(path)))).toBe("next");
    }
  );
});

describe("proxy with a session that is not valid", () => {
  it("treats a token signed with another secret as signed out", async () => {
    await signedInAs("another-secret");
    expect(outcome(await proxy(request("/dashboard")))).toBe("/login");
  });

  it("treats an expired token as signed out", async () => {
    await signedInAs(SECRET, Math.floor(Date.now() / 1000) - 60);
    expect(outcome(await proxy(request("/dashboard")))).toBe("/login");
  });

  it("treats a malformed cookie as signed out", async () => {
    jar = { "__Host-AUTH_SESSION": "garbage" };
    expect(outcome(await proxy(request("/dashboard")))).toBe("/login");
  });

  it("treats every visitor as signed out when the secret is not configured", async () => {
    delete process.env.JWT_SECRET_KEY;
    await signedInAs();
    expect(outcome(await proxy(request("/dashboard")))).toBe("/login");
    expect(outcome(await proxy(request("/login")))).toBe("next");
  });

  it("treats a refresh token the auth API refuses as signed out, and clears the cookies", async () => {
    authApi.answer = 401;
    jar = { "__Host-AUTH_REFRESH": "revoked", "__Host-AUTH_STATUS": "authenticated" };

    const response = await proxy(request("/profile"));

    expect(outcome(response)).toBe("/login");
    const cleared = setCookies(response);
    for (const name of ["__Host-AUTH_SESSION", "__Host-CSRF_TOKEN", "API_TOKEN", "__Host-AUTH_STATUS", "__Host-AUTH_REFRESH"])
      expect(cleared[name]).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/i);
    // A browser drops a __Host- deletion without Secure and Path=/.
    for (const name of ["__Host-AUTH_SESSION", "__Host-CSRF_TOKEN", "__Host-AUTH_STATUS", "__Host-AUTH_REFRESH"]) {
      expect(cleared[name]).toMatch(/;\s*Secure/i);
      expect(cleared[name]).toMatch(/;\s*Path=\/(;|$)/i);
    }
  });

  it("keeps the cookies when the auth API cannot be asked", async () => {
    authApi.answer = 500;
    jar = { "__Host-AUTH_REFRESH": "refresh-1" };

    const response = await proxy(request("/profile"));

    expect(outcome(response)).toBe("/login");
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});

describe("proxy renewing an expired access token", () => {
  const expiredAccess = async () =>
    signToken({ secret: SECRET, exp: Math.floor(Date.now() / 1000) - 60 });

  it.each(["/profile", "/appointments", "/application"])(
    "lets %s through with the renewed session instead of sending to login",
    async (path) => {
      jar = { "__Host-AUTH_SESSION": await expiredAccess(), "__Host-AUTH_REFRESH": "refresh-1" };

      const response = await proxy(request(path));

      expect(outcome(response)).toBe("next");
      expect(authApi.asked).toEqual(["refresh-1"]);
      const written = setCookies(response);
      expect(written["__Host-AUTH_SESSION"]).toMatch(new RegExp(`^__Host-AUTH_SESSION=${RENEWED.replace(/\./g, "\\.")};`));
      expect(written["__Host-AUTH_SESSION"]).toMatch(/HttpOnly/i);
      expect(written["__Host-AUTH_REFRESH"]).toMatch(/^__Host-AUTH_REFRESH=rotated-refresh-token;/);
      expect(written["__Host-AUTH_REFRESH"]).toMatch(/HttpOnly/i);
      expect(written["__Host-AUTH_REFRESH"]).toMatch(/Secure/i);
      expect(written["__Host-AUTH_REFRESH"]).toMatch(/SameSite=lax/i);
      expect(written["__Host-CSRF_TOKEN"]).toMatch(/^__Host-CSRF_TOKEN=[A-Za-z0-9_-]{43};/);
      expect(written["__Host-CSRF_TOKEN"]).not.toMatch(/HttpOnly/i);
      expect(written.API_TOKEN).toMatch(/^API_TOKEN=;.*(Expires=Thu, 01 Jan 1970|Max-Age=0)/i);
      // Counted against the address the gateway saw, not the browser's own entry.
      expect(authApi.forwardedFor).toEqual(["198.51.100.30"]);
    }
  );

  it("renews when only the refresh cookie is left (the access cookie expired with its token)", async () => {
    jar = { "__Host-AUTH_REFRESH": "refresh-1", "__Host-AUTH_STATUS": "authenticated" };

    expect(outcome(await proxy(request("/profile")))).toBe("next");
  });

  it("passes the renewed cookies on to the page's own request", async () => {
    jar = { "__Host-AUTH_SESSION": await expiredAccess(), "__Host-AUTH_REFRESH": "refresh-1", THEME: "dark" };

    const response = await proxy(request("/profile"));

    const forwarded = response.headers.get("x-middleware-request-cookie") ?? "";
    expect(forwarded).toContain(`__Host-AUTH_SESSION=${RENEWED}`);
    expect(forwarded).not.toContain("API_TOKEN");
    expect(forwarded).toContain("__Host-AUTH_REFRESH=rotated-refresh-token");
    expect(forwarded).toContain("THEME=dark");
  });

  it("renews on the login page too, and sends the signed-in visitor on", async () => {
    jar = { "__Host-AUTH_REFRESH": "refresh-1" };

    const response = await proxy(request("/login?next=%2Fprofile"));

    expect(outcome(response)).toBe("/profile");
    expect(setCookies(response)["__Host-AUTH_SESSION"]).toContain(`__Host-AUTH_SESSION=${RENEWED};`);
  });

  it("does not ask the auth API while the access token has time left", async () => {
    await signedInAs();
    jar["__Host-AUTH_REFRESH"] = "refresh-1";

    expect(outcome(await proxy(request("/profile")))).toBe("next");
    expect(authApi.asked).toEqual([]);
  });

  it("does not renew on public pages", async () => {
    jar = { "__Host-AUTH_REFRESH": "refresh-1" };

    expect(outcome(await proxy(request("/doctors")))).toBe("next");
    expect(authApi.asked).toEqual([]);
  });

  it("deletes the readable token cookie of earlier versions on any page or route", async () => {
    for (const path of ["/", "/doctors", "/profile", "/api/session", "/login"]) {
      jar = { API_TOKEN: "an.old.token" };
      expect(setCookies(await proxy(request(path))).API_TOKEN, path).toMatch(
        /^API_TOKEN=;.*(Expires=Thu, 01 Jan 1970|Max-Age=0)/i
      );
    }
    jar = {};
    expect(setCookies(await proxy(request("/doctors"))).API_TOKEN).toBeUndefined();
  });

  it("leaves the session routes to renew by themselves", async () => {
    jar = { "__Host-AUTH_REFRESH": "refresh-1" };

    for (const path of ["/api/session", "/api/session/everywhere", "/api/profile"])
      expect(outcome(await proxy(request(path)))).toBe("next");
    expect(authApi.asked).toEqual([]);
  });
});

describe("redirect targets (P29 round 2)", () => {
  const forged = (path: string) =>
    new NextRequest(`https://evil.example${path}`, {
      headers: { host: "evil.example", cookie: "" },
    });
  afterEach(() => {
    delete process.env.CORS_ORIGINS;
    delete process.env.BASE_URL;
  });

  it("are built on the configured site origin, never on a forged Host", async () => {
    process.env.CORS_ORIGINS = "https://localhost:3000,https://localhost:3443";
    jar = {};

    const toLogin = await proxy(forged("/profile"));

    expect(new URL(toLogin.headers.get("location")!).origin).toBe("https://localhost:3000");
    expect(toLogin.headers.get("location")).not.toContain("evil.example");
  });

  it("follow BASE_URL when CORS_ORIGINS is not set", async () => {
    process.env.BASE_URL = "https://clinic.example.test/";
    expect(new URL((await proxy(forged("/appointments"))).headers.get("location")!).origin).toBe(
      "https://clinic.example.test"
    );
  });

  it("keep a request origin that is one of the site's origins (the e2e gateway's port)", async () => {
    process.env.CORS_ORIGINS = "https://localhost:3000,https://localhost:3443";
    const request = new NextRequest("https://localhost:3443/profile");
    expect(new URL((await proxy(request)).headers.get("location")!).origin).toBe("https://localhost:3443");
  });

  it("send a signed-in visitor on from the login page on the site origin too", async () => {
    process.env.CORS_ORIGINS = "https://localhost:3000";
    await signedInAs();
    const request = new NextRequest("https://evil.example/login?next=%2Fprofile", {
      headers: { cookie: Object.entries(jar).map(([n, v]) => `${n}=${v}`).join("; ") },
    });
    expect((await proxy(request)).headers.get("location")).toBe("https://localhost:3000/profile");
  });
});

describe("cookies of earlier versions (P29 round 2)", () => {
  it("deletes the unprefixed session cookies and API_TOKEN on any request that sends them", async () => {
    jar = { AUTH_SESSION: "a", AUTH_REFRESH: "b", CSRF_TOKEN: "c", AUTH_STATUS: "authenticated", API_TOKEN: "d" };
    const written = setCookies(await proxy(request("/doctors")));
    for (const name of ["AUTH_SESSION", "AUTH_REFRESH", "CSRF_TOKEN", "AUTH_STATUS", "API_TOKEN"])
      expect(written[name], name).toMatch(/(Expires=Thu, 01 Jan 1970|Max-Age=0)/i);
  });

  it("does not take an unprefixed access cookie as a session", async () => {
    jar = { AUTH_SESSION: await signToken({ secret: SECRET }) };
    expect(outcome(await proxy(request("/profile")))).toBe("/login");
  });
});

describe("redirect targets behind the gateway (P29 round 2)", () => {
  afterEach(() => {
    delete process.env.CORS_ORIGINS;
  });

  it("match the site origin by host and port, whatever scheme the Next server sees", async () => {
    process.env.CORS_ORIGINS = "https://localhost:3000,https://localhost:3443";
    jar = {};
    const response = await proxy(new NextRequest("http://localhost:3443/profile"));
    expect(new URL(response.headers.get("location")!).origin).toBe("https://localhost:3443");
  });
});

describe("redirect targets as Next builds the request (P29 round 2)", () => {
  afterEach(() => {
    delete process.env.CORS_ORIGINS;
  });

  // Behind the gateway Next's request URL names the Next server itself; the
  // browser's host comes in the Host header.
  it("use the Host header when it is one of the site's origins", async () => {
    process.env.CORS_ORIGINS = "https://localhost:3000,https://localhost:3443";
    jar = {};
    const response = await proxy(
      new NextRequest("http://localhost:3001/profile", { headers: { host: "localhost:3443" } })
    );
    expect(response.headers.get("location")).toBe("https://localhost:3443/login?next=%2Fprofile");
  });

  it("never use a forged Host header", async () => {
    process.env.CORS_ORIGINS = "https://localhost:3000,https://localhost:3443";
    jar = {};
    for (const host of ["evil.example", "localhost:3443.evil.example", "LOCALHOST:9999"]) {
      const response = await proxy(new NextRequest("http://localhost:3001/profile", { headers: { host } }));
      expect(new URL(response.headers.get("location")!).origin, host).toBe("https://localhost:3000");
    }
  });
});
