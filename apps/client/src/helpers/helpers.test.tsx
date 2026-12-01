// @vitest-environment node
import { FakeCookieStore } from "testing/cookies";
import { signToken } from "testing/jwt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { redirectAuth } from "helpers/authRedirection";
import { isAuthenticated } from "helpers/authStatus.server";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));

const SECRET = "server-secret";

const location = (response: NextResponse) => {
  const header = response.headers.get("location");
  return header ? new URL(header).pathname : null;
};

describe("redirectAuth", () => {
  const url = "https://localhost:3000/somewhere";

  it("sends a signed-out visitor of a protected path to the login page", () => {
    expect(location(redirectAuth(url, false, false))).toBe("/login");
  });

  it("lets a signed-out visitor see an auth path", () => {
    const response = redirectAuth(url, false, true);
    expect(location(response)).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends a signed-in visitor of an auth path home", () => {
    expect(location(redirectAuth(url, true, true))).toBe("/");
  });

  it("lets a signed-in visitor see a protected path", () => {
    const response = redirectAuth(url, true, false);
    expect(location(response)).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("isAuthenticated", () => {
  beforeEach(() => {
    process.env.JWT_SECRET_KEY = SECRET;
  });

  afterEach(() => {
    vi.mocked(cookies).mockReset();
    delete process.env.JWT_SECRET_KEY;
  });

  const withSession = (value?: string) =>
    vi.mocked(cookies).mockResolvedValue(
      new FakeCookieStore(value ? { "__Host-AUTH_SESSION": value } : {}) as never
    );

  it("is true for a valid session token", async () => {
    withSession(await signToken({ secret: SECRET }));
    expect(await isAuthenticated()).toBe(true);
  });

  it("is false without the session cookie", async () => {
    withSession();
    expect(await isAuthenticated()).toBe(false);
  });

  it("is false for a token signed with another secret", async () => {
    withSession(await signToken({ secret: "other" }));
    expect(await isAuthenticated()).toBe(false);
  });

  it("is false for an expired token", async () => {
    withSession(
      await signToken({ secret: SECRET, exp: Math.floor(Date.now() / 1000) - 5 })
    );
    expect(await isAuthenticated()).toBe(false);
  });

  it("is false when the secret is missing, even for a token that would match an empty secret", async () => {
    delete process.env.JWT_SECRET_KEY;
    withSession(await signToken({ secret: SECRET }));
    expect(await isAuthenticated()).toBe(false);
  });

  it("is false when the secret is empty", async () => {
    process.env.JWT_SECRET_KEY = "";
    withSession(await signToken({ secret: SECRET }));
    expect(await isAuthenticated()).toBe(false);
  });

  it("is false when the cookies cannot be read", async () => {
    vi.mocked(cookies).mockRejectedValue(new Error("no store"));
    expect(await isAuthenticated()).toBe(false);
  });
});

describe("the secret variable", () => {
  // The module remembers that it warned; each test gets a fresh copy.
  const freshModule = async () => {
    vi.resetModules();
    vi.doMock("next/headers", () => ({ cookies: vi.fn() }));
    const fresh = await import("helpers/authStatus.server");
    const { cookies: freshCookies } = await import("next/headers");
    return { ...fresh, cookies: vi.mocked(freshCookies) };
  };

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.doUnmock("next/headers");
  });

  it("is read from JWT_SECRET_KEY", async () => {
    vi.stubEnv("JWT_SECRET_KEY", SECRET);
    const { jwtSecret } = await freshModule();
    expect(jwtSecret()).toBe(SECRET);
  });

  it("is never read from the old NEXT_PUBLIC_ name: one server error asks to rename it", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { isAuthenticated: check, jwtSecret, cookies: freshCookies, RENAMED_SECRET_MESSAGE } =
      await freshModule();
    const env = { NEXT_PUBLIC_JWT_SECRET_KEY: SECRET };
    freshCookies.mockResolvedValue(
      new FakeCookieStore({ "__Host-AUTH_SESSION": await signToken({ secret: SECRET }) }) as never
    );
    vi.stubEnv("JWT_SECRET_KEY", undefined);
    vi.stubEnv("NEXT_PUBLIC_JWT_SECRET_KEY", SECRET);

    expect(jwtSecret(env)).toBeUndefined();
    expect(await check()).toBe(false);
    expect(await check()).toBe(false);

    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(RENAMED_SECRET_MESSAGE);
    expect(RENAMED_SECRET_MESSAGE).toMatch(/rename it to JWT_SECRET_KEY in apps\/client\/\.env/);
  });

  it("logs nothing when JWT_SECRET_KEY is set, even if the old name is still there", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { jwtSecret } = await freshModule();

    expect(jwtSecret({ JWT_SECRET_KEY: SECRET, NEXT_PUBLIC_JWT_SECRET_KEY: "old" })).toBe(SECRET);
    expect(jwtSecret({})).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
  });
});
