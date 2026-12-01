// @vitest-environment node
import { csrfTokenFor } from "@nizar-repo/auth-types/security/csrf";
import fs from "node:fs";
import path from "node:path";
import { signToken } from "testing/jwt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CSRF_REFUSED_MESSAGE,
  refuseCrossSite,
  sessionIdOfCookies,
} from "./requestProtection.server";

vi.mock("server-only", () => ({}));
// A route that reaches the cookie store or the APIs before the check fails
// the enumeration test below.
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => {
    throw new Error("the route read the cookies before its CSRF check");
  }),
  headers: vi.fn(async () => {
    throw new Error("the route read the headers before its CSRF check");
  }),
}));

const SECRET = "protection-secret-0123456789abcdef0123";
const SITE = "https://localhost:3443";
const SID = "0123456789abcdef01234567";
const OTHER_SID = "76543210fedcba9876543210";
const REFRESH = `${SID}.3.${"A".repeat(43)}.${"M".repeat(43)}`;

beforeEach(() => {
  process.env.JWT_SECRET_KEY = SECRET;
  process.env.CORS_ORIGINS = `https://localhost:3000,${SITE}`;
});
afterEach(() => {
  delete process.env.JWT_SECRET_KEY;
  delete process.env.CORS_ORIGINS;
  delete process.env.BASE_URL;
});

const accessToken = (sid: string | undefined, exp?: number) =>
  signToken({
    secret: SECRET,
    payload: { userId: "u1", email: "a@b.co", role: { name: "USER", accessResources: [] }, ...(sid && { sid }) },
    ...(exp !== undefined && { exp }),
  });

const request = (method: string, headers: Record<string, string> = {}) =>
  new Request(`${SITE}/api/x`, { method, headers });

const status = async (response: Promise<Response | null>) => (await response)?.status ?? "passes";

describe("refuseCrossSite", () => {
  it.each(["GET", "HEAD", "OPTIONS"])("never checks %s", async (method) => {
    expect(await status(refuseCrossSite(request(method, { Origin: "https://evil.example" })))).toBe("passes");
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"])("%s: refuses a missing or foreign Origin", async (method) => {
    for (const headers of <Record<string, string>[]>[
      {},
      { Origin: "https://evil.example" },
      { Origin: "null" },
      { Origin: "https://localhost:3443.evil.example" },
      { Origin: "http://localhost:3443" },
    ]) {
      const response = await refuseCrossSite(request(method, headers));
      expect(response?.status, JSON.stringify(headers)).toBe(403);
      expect(await response!.json()).toEqual({ message: CSRF_REFUSED_MESSAGE });
    }
  });

  it("follows Sec-Fetch-Site: same-origin passes, anything else is refused", async () => {
    expect(await status(refuseCrossSite(request("POST", { Origin: SITE, "Sec-Fetch-Site": "same-origin" })))).toBe(
      "passes"
    );
    for (const value of ["same-site", "cross-site", "none"])
      expect(await status(refuseCrossSite(request("POST", { Origin: SITE, "Sec-Fetch-Site": value })))).toBe(403);
  });

  it("without session cookies, the Origin check is all (login, sign-up, a signed-out visitor)", async () => {
    expect(await status(refuseCrossSite(request("POST", { Origin: SITE })))).toBe("passes");
  });

  it("with session: 'ignore' (login and sign-up), session cookies do not need a CSRF token", async () => {
    const req = request("POST", { Origin: SITE, Cookie: `__Host-AUTH_REFRESH=${REFRESH}` });
    expect(await status(refuseCrossSite(req, { session: "ignore" }))).toBe("passes");
  });

  it("with a session, needs that session's X-CSRF-Token", async () => {
    const csrf = await csrfTokenFor(SECRET, SID);
    const cookie = `__Host-AUTH_SESSION=${await accessToken(SID)}; __Host-AUTH_REFRESH=${REFRESH}`;

    expect(await status(refuseCrossSite(request("POST", { Origin: SITE, Cookie: cookie, "X-CSRF-Token": csrf })))).toBe(
      "passes"
    );
    for (const token of [undefined, "", "A".repeat(43), csrf.slice(0, 42), await csrfTokenFor(SECRET, OTHER_SID)]) {
      const headers: Record<string, string> = { Origin: SITE, Cookie: cookie };
      if (token !== undefined) headers["X-CSRF-Token"] = token;
      expect(await status(refuseCrossSite(request("POST", headers)))).toBe(403);
    }
  });

  it("finds the session of an expired access token (the session outlives it) and of a refresh cookie alone", async () => {
    const csrf = await csrfTokenFor(SECRET, SID);
    const expired = await accessToken(SID, Math.floor(Date.now() / 1000) - 60);

    expect(
      await status(refuseCrossSite(request("PUT", { Origin: SITE, Cookie: `__Host-AUTH_SESSION=${expired}`, "X-CSRF-Token": csrf })))
    ).toBe("passes");
    expect(
      await status(refuseCrossSite(request("PUT", { Origin: SITE, Cookie: `__Host-AUTH_REFRESH=${REFRESH}`, "X-CSRF-Token": csrf })))
    ).toBe("passes");
  });

  it("follows CORS_ORIGINS, else the origin of BASE_URL", async () => {
    delete process.env.CORS_ORIGINS;
    process.env.BASE_URL = "https://clinic.example.test/";
    expect(await status(refuseCrossSite(request("POST", { Origin: "https://clinic.example.test" })))).toBe("passes");
    expect(await status(refuseCrossSite(request("POST", { Origin: SITE })))).toBe(403);
  });
});

describe("sessionIdOfCookies", () => {
  it("reads the sid of a valid (even expired) access cookie, else the refresh cookie's session id", async () => {
    expect(await sessionIdOfCookies(`__Host-AUTH_SESSION=${await accessToken(SID)}`, SECRET)).toEqual({ status: "known", sid: SID });
    expect(await sessionIdOfCookies(`__Host-AUTH_REFRESH=${REFRESH}`, SECRET)).toEqual({ status: "known", sid: SID });
    expect(await sessionIdOfCookies("__Host-AUTH_STATUS=authenticated; __Host-CSRF_TOKEN=x", SECRET)).toEqual({ status: "none" });
    expect(await sessionIdOfCookies(null, SECRET)).toEqual({ status: "none" });
  });

  it("fails closed: duplicated cookies, cookies of two sessions, a forged token, no secret", async () => {
    const forged = await signToken({ secret: "another-secret", payload: { sid: SID } });
    for (const [header, secret] of [
      [`__Host-AUTH_REFRESH=${REFRESH}; __Host-AUTH_REFRESH=${REFRESH}`, SECRET],
      [`__Host-AUTH_SESSION=${await accessToken(SID)}; __Host-AUTH_SESSION=${await accessToken(SID)}`, SECRET],
      [`__Host-AUTH_SESSION=${await accessToken(OTHER_SID)}; __Host-AUTH_REFRESH=${REFRESH}`, SECRET],
      [`__Host-AUTH_SESSION=${forged}`, SECRET],
      [`__Host-AUTH_SESSION=${await accessToken(undefined)}`, SECRET],
      ["__Host-AUTH_REFRESH=not-a-refresh-token", SECRET],
      [`__Host-AUTH_REFRESH=${REFRESH}`, undefined],
    ] as const)
      expect(await sessionIdOfCookies(header, secret), header).toEqual({ status: "unusable" });
  });
});

/**
 * Every route handler of this app that may change state (POST, PUT, PATCH,
 * DELETE) runs the CSRF check first: called from another origin, each one
 * answers the 403 before it touches the cookies, the session or an API.
 * A new route file is picked up by itself.
 */
describe("every state-changing route handler", () => {
  const API_DIR = path.join(__dirname, "..", "app");
  const routeFiles = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return routeFiles(full);
      return /^route\.(ts|tsx|js)$/.test(entry.name) ? [full] : [];
    });
  const files = routeFiles(API_DIR);
  const UNSAFE = ["POST", "PUT", "PATCH", "DELETE"] as const;

  it("finds the route files", () => {
    expect(files.length).toBeGreaterThanOrEqual(8);
  });

  it.each(files.map((file) => [path.relative(API_DIR, file).replace(/\\/g, "/"), file]))(
    "%s refuses a cross-site call in each state-changing handler",
    async (_name, file) => {
      const source = fs.readFileSync(file, "utf8");
      const routeModule = (await import(/* @vite-ignore */ file)) as Record<string, unknown>;
      const handlers = UNSAFE.filter((method) => typeof routeModule[method] === "function");
      // Every unsafe handler is exported under its method name, nothing else.
      for (const method of UNSAFE)
        if (new RegExp(`export\\s+(async\\s+)?(function|const)\\s+${method}\\b`).test(source))
          expect(handlers).toContain(method);
      for (const method of handlers) {
        const handler = routeModule[method] as (req: Request, context: unknown) => Promise<Response>;
        const response = await handler(
          new Request("https://localhost:3443/api/x", {
            method,
            headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
            body: "{}",
          }),
          { params: Promise.resolve({ id: "0123456789abcdef01234567" }) }
        );
        expect(response.status, `${method} ${file}`).toBe(403);
        expect(await response.json()).toEqual({ message: CSRF_REFUSED_MESSAGE });
      }
      if (handlers.length > 0) expect(source).toContain("refuseCrossSite(req");
    }
  );
});
