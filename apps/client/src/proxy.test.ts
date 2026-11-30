// @vitest-environment node
import { signToken } from "testing/jwt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";

import { authPaths, proxy, publicPaths, publicPrefixes } from "./proxy";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));

/** The fake auth API's answer to POST /auth/refresh, and the tokens it was given. */
const authApi = vi.hoisted(() => ({
  answer: "renew" as "renew" | 401 | 500,
  asked: [] as string[],
}));
vi.mock("@nizar-repo/auth-sdk", () => ({
  AuthSDK: class {
    async refresh({ body }: { body: { refreshToken: string } }) {
      authApi.asked.push(body.refreshToken);
      if (authApi.answer !== "renew")
        throw Object.assign(new Error("refused"), { response: { status: authApi.answer } });
      return {
        accessToken: "renewed.access.token",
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
    },
  });

const signedInAs = async (secret = SECRET, exp?: number) => {
  jar = { AUTH_SESSION: await signToken({ secret, exp }) };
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
    expect(publicPaths).toEqual(["/", "/about-us", "/doctors"]);
    expect(publicPrefixes).toEqual(["/doctors/"]);
    expect(authPaths).toEqual(["/login", "/sign-up"]);
  });
});

describe("proxy for a signed-out visitor", () => {
  beforeEach(signedOut);

  it.each(["/", "/about-us"])("lets %s through", async (path) => {
    expect(outcome(await proxy(request(path)))).toBe("next");
  });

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
    jar = { AUTH_SESSION: "garbage" };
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
    jar = { AUTH_REFRESH: "revoked", AUTH_STATUS: "authenticated" };

    const response = await proxy(request("/profile"));

    expect(outcome(response)).toBe("/login");
    const cleared = setCookies(response);
    for (const name of ["AUTH_SESSION", "API_TOKEN", "AUTH_STATUS", "AUTH_REFRESH"])
      expect(cleared[name]).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/i);
  });

  it("keeps the cookies when the auth API cannot be asked", async () => {
    authApi.answer = 500;
    jar = { AUTH_REFRESH: "refresh-1" };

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
      jar = { AUTH_SESSION: await expiredAccess(), AUTH_REFRESH: "refresh-1" };

      const response = await proxy(request(path));

      expect(outcome(response)).toBe("next");
      expect(authApi.asked).toEqual(["refresh-1"]);
      const written = setCookies(response);
      expect(written.AUTH_SESSION).toMatch(/^AUTH_SESSION=renewed\.access\.token;/);
      expect(written.AUTH_REFRESH).toMatch(/^AUTH_REFRESH=rotated-refresh-token;/);
      expect(written.AUTH_REFRESH).toMatch(/HttpOnly/i);
      expect(written.AUTH_REFRESH).toMatch(/Secure/i);
      expect(written.AUTH_REFRESH).toMatch(/SameSite=lax/i);
      expect(written.API_TOKEN).not.toMatch(/HttpOnly/i);
    }
  );

  it("renews when only the refresh cookie is left (the access cookie expired with its token)", async () => {
    jar = { AUTH_REFRESH: "refresh-1", AUTH_STATUS: "authenticated" };

    expect(outcome(await proxy(request("/profile")))).toBe("next");
  });

  it("passes the renewed cookies on to the page's own request", async () => {
    jar = { AUTH_SESSION: await expiredAccess(), AUTH_REFRESH: "refresh-1", THEME: "dark" };

    const response = await proxy(request("/profile"));

    const forwarded = response.headers.get("x-middleware-request-cookie") ?? "";
    expect(forwarded).toContain("AUTH_SESSION=renewed.access.token");
    expect(forwarded).toContain("AUTH_REFRESH=rotated-refresh-token");
    expect(forwarded).toContain("THEME=dark");
  });

  it("renews on the login page too, and sends the signed-in visitor on", async () => {
    jar = { AUTH_REFRESH: "refresh-1" };

    const response = await proxy(request("/login?next=%2Fprofile"));

    expect(outcome(response)).toBe("/profile");
    expect(setCookies(response).AUTH_SESSION).toMatch(/^AUTH_SESSION=renewed/);
  });

  it("does not ask the auth API while the access token has time left", async () => {
    await signedInAs();
    jar.AUTH_REFRESH = "refresh-1";

    expect(outcome(await proxy(request("/profile")))).toBe("next");
    expect(authApi.asked).toEqual([]);
  });

  it("does not renew on public pages", async () => {
    jar = { AUTH_REFRESH: "refresh-1" };

    expect(outcome(await proxy(request("/doctors")))).toBe("next");
    expect(authApi.asked).toEqual([]);
  });

  it("leaves the session routes to renew by themselves", async () => {
    jar = { AUTH_REFRESH: "refresh-1" };

    for (const path of ["/api/session", "/api/session/everywhere", "/api/profile"])
      expect(outcome(await proxy(request(path)))).toBe("next");
    expect(authApi.asked).toEqual([]);
  });
});
