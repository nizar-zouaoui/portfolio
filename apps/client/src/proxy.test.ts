// @vitest-environment node
import { FakeCookieStore } from "testing/cookies";
import { signToken } from "testing/jwt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookies } from "next/headers";
import { NextRequest } from "next/server";

import { authPaths, proxy, publicPaths, publicPrefixes } from "./proxy";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));

const SECRET = "proxy-secret";

const request = (path: string) =>
  new NextRequest(`https://localhost:3000${path}`);

const signedInAs = async (secret = SECRET, exp?: number) =>
  vi.mocked(cookies).mockResolvedValue(
    new FakeCookieStore({
      AUTH_SESSION: await signToken({ secret, exp }),
    }) as never
  );

const signedOut = () =>
  vi.mocked(cookies).mockResolvedValue(new FakeCookieStore() as never);

const outcome = (response: Response) =>
  response.headers.get("location")
    ? new URL(response.headers.get("location")!).pathname
    : response.headers.get("x-middleware-next")
      ? "next"
      : `status ${response.status}`;

beforeEach(() => {
  process.env.JWT_SECRET_KEY = SECRET;
});

afterEach(() => {
  vi.mocked(cookies).mockReset();
  delete process.env.JWT_SECRET_KEY;
});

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
    vi.mocked(cookies).mockResolvedValue(
      new FakeCookieStore({ AUTH_SESSION: "garbage" }) as never
    );
    expect(outcome(await proxy(request("/dashboard")))).toBe("/login");
  });

  it("treats every visitor as signed out when the secret is not configured", async () => {
    delete process.env.JWT_SECRET_KEY;
    await signedInAs();
    expect(outcome(await proxy(request("/dashboard")))).toBe("/login");
    expect(outcome(await proxy(request("/login")))).toBe("next");
  });

  it("redirects to the login page when reading the cookies fails", async () => {
    vi.mocked(cookies).mockRejectedValue(new Error("no store"));
    expect(outcome(await proxy(request("/dashboard")))).toBe("/login");
  });
});
