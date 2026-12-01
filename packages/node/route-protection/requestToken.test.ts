import { ACCESS_PRIVILEGE,RESOURCE } from "@nizar-repo/auth-types";
import { doctorRole, userRole } from "@nizar-repo/auth-types/enums/defaultRoles";
import { parseCookieHeader, singleCookie } from "@nizar-repo/auth-types/security/cookies";
import { csrfTokenFor, verifyCsrfToken } from "@nizar-repo/auth-types/security/csrf";
import { allowedOrigins } from "@nizar-repo/auth-types/security/origins";
import express, { ErrorRequestHandler } from "express";
import { createHmac } from "node:crypto";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  authenticate,
  createServiceToken,
  CSRF_REFUSED_MESSAGE,
  protectRoute,
} from "./index";
import {
  bearer,
  cookieRequestHeaders,
  TEST_JWT_SECRET,
  TEST_SITE_ORIGIN,
  tokenForRole,
  useTestJwtSecret,
} from "./testing";

const savedEnv = { ...process.env };
useTestJwtSecret();
beforeEach(() => {
  useTestJwtSecret();
  process.env.CORS_ORIGINS = `https://localhost:3000,${TEST_SITE_ORIGIN}`;
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  process.env = { ...savedEnv };
  vi.restoreAllMocks();
});

type Method = "get" | "head" | "options" | "post" | "put" | "patch" | "delete";
const UNSAFE = ["post", "put", "patch", "delete"] as const;

/** A minimal app: the middleware on every method, a 200 handler and a JSON error handler. */
const appWith = (middleware: express.RequestHandler) => {
  const app = express();
  app.all("/", middleware, (_req, res) => {
    res.status(200).json({ userId: res.locals.token?.userId ?? null });
  });
  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    res.status(error.status ?? 500).json({ message: error.message });
  };
  app.use(onError);
  return app;
};

const send = (method: Method, headers: Record<string, string | string[]>, app = appWith(authenticate())) => {
  let call = request(app)[method]("/");
  for (const [name, value] of Object.entries(headers)) call = call.set(name, value as string);
  return call;
};

const cookie = (token: string) => ({ Cookie: `__Host-AUTH_SESSION=${token}` });

describe("parseCookieHeader", () => {
  it("reads several cookies, trims spaces and unwraps quoted values", () => {
    const parsed = parseCookieHeader(' a=1;b = 2 ; c="three" ;flag; =nameless; d=x=y');
    expect([...parsed.entries()]).toEqual([
      ["a", ["1"]],
      ["b", ["2"]],
      ["c", ["three"]],
      ["d", ["x=y"]],
    ]);
  });

  it("keeps every value of a repeated name, in order", () => {
    expect(parseCookieHeader("x=1; x=2").get("x")).toEqual(["1", "2"]);
  });

  it("reads nothing from a missing or empty header", () => {
    expect(parseCookieHeader(undefined).size).toBe(0);
    expect(parseCookieHeader("").size).toBe(0);
  });

  it("names are case-sensitive", () => {
    expect(singleCookie(parseCookieHeader("auth_session=x"), "AUTH_SESSION")).toEqual({ status: "absent" });
  });

  it("singleCookie: absent, empty, present, duplicate (equal values too)", () => {
    expect(singleCookie(parseCookieHeader("a=1"), "b")).toEqual({ status: "absent" });
    expect(singleCookie(parseCookieHeader("b="), "b")).toEqual({ status: "absent" });
    expect(singleCookie(parseCookieHeader("b=1"), "b")).toEqual({ status: "present", value: "1" });
    expect(singleCookie(parseCookieHeader("b=1; b=1"), "b")).toEqual({ status: "duplicate" });
    expect(singleCookie(parseCookieHeader("b=; b=1"), "b")).toEqual({ status: "duplicate" });
  });
});

describe("the token's source", () => {
  it("takes a Bearer header", async () => {
    const token = tokenForRole(userRole);
    const response = await send("get", { Authorization: bearer(token) });
    expect(response.status).toBe(200);
  });

  it("takes the AUTH_SESSION cookie when there is no Authorization header", async () => {
    const response = await send("get", cookie(tokenForRole(userRole)));
    expect(response.status).toBe(200);
  });

  it("finds the cookie among others, also quoted", async () => {
    const token = tokenForRole(userRole);
    expect((await send("get", { Cookie: `a=1; __Host-AUTH_SESSION=${token}; CSRF_TOKEN=x` })).status).toBe(200);
    expect((await send("get", { Cookie: `__Host-AUTH_SESSION="${token}"` })).status).toBe(200);
  });

  it("with both, the header decides: a valid header passes even with a broken cookie", async () => {
    const header = tokenForRole(userRole, { email: "header@example.test" });
    const response = await send("get", { Authorization: bearer(header), Cookie: "__Host-AUTH_SESSION=garbage" });
    expect(response.status).toBe(200);
  });

  it("with both, an invalid header is a 401 even with a valid cookie (no fallback)", async () => {
    const response = await send("get", {
      Authorization: "Bearer not-a-jwt",
      ...cookie(tokenForRole(userRole)),
    });
    expect(response.status).toBe(401);
  });

  it("an empty Authorization header counts as a header: 401, no fallback to the cookie", async () => {
    const response = await send("get", { Authorization: "", ...cookie(tokenForRole(userRole)) });
    expect(response.status).toBe(401);
  });

  it("ignores the unprefixed cookie name of earlier versions (only __Host-AUTH_SESSION counts)", async () => {
    const response = await send("get", { Cookie: `AUTH_SESSION=${tokenForRole(userRole)}` });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authorization header is required");
  });

  it("neither: 401 Authorization header is required", async () => {
    const response = await send("get", { Cookie: "other=1" });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authorization header is required");
  });

  it.each([
    ["not a JWT", "__Host-AUTH_SESSION=not-a-jwt"],
    ["an empty value", "__Host-AUTH_SESSION="],
    ["a JWT signed with another secret", `__Host-AUTH_SESSION=${createHmac("sha256", "x").update("y").digest("hex")}.a.b`],
  ])("refuses a cookie holding %s with 401", async (_case, header) => {
    expect((await send("get", { Cookie: header })).status).toBe(401);
  });

  it("refuses an expired token in the cookie with 401", async () => {
    const token = tokenForRole(userRole);
    vi.useFakeTimers({ now: Date.now() + 2 * 60 * 60 * 1000, toFake: ["Date"] });
    try {
      expect((await send("get", cookie(token))).status).toBe(401);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ["twice with the same value", (t: string) => ({ Cookie: `__Host-AUTH_SESSION=${t}; __Host-AUTH_SESSION=${t}` })],
    ["twice with different values", (t: string) => ({ Cookie: `__Host-AUTH_SESSION=${t}; __Host-AUTH_SESSION=${tokenForRole(doctorRole)}` })],
    ["in two Cookie headers", (t: string) => ({ Cookie: [`__Host-AUTH_SESSION=${t}`, `__Host-AUTH_SESSION=${t}`] })],
    ["once empty, once valid", (t: string) => ({ Cookie: `__Host-AUTH_SESSION=; __Host-AUTH_SESSION=${t}` })],
  ])("fails closed on a duplicated session cookie (%s): 401", async (_case, headers) => {
    const response = await send("get", headers(tokenForRole(userRole)));
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid session cookie");
  });
});

describe("tokens without a session id", () => {
  it("refuses a user token without sid with the normal 401, from the header", async () => {
    const response = await send("get", { Authorization: bearer(tokenForRole(userRole, { sid: undefined })) });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token payload");
  });

  it("refuses a user token without sid from the cookie, also for GET", async () => {
    expect((await send("get", cookie(tokenForRole(doctorRole, { sid: undefined })))).status).toBe(401);
  });

  it("refuses a token named SERVICE whose subject is not a service", async () => {
    const token = tokenForRole({ name: "SERVICE", accessResources: [] }, { sid: undefined });
    expect((await send("get", { Authorization: bearer(token) })).status).toBe(401);
  });

  it("refuses a service-like subject under another role", async () => {
    const token = tokenForRole(userRole, { userId: "service:patients", sid: undefined });
    expect((await send("get", { Authorization: bearer(token) })).status).toBe(401);
  });

  it("accepts service tokens, which have no session", async () => {
    const token = createServiceToken("patients", [
      { resource: RESOURCE.PATIENTS, accessPrivilege: ACCESS_PRIVILEGE.READ_ALL },
    ]);
    const response = await send(
      "post",
      { Authorization: bearer(token) },
      appWith(protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.PATIENTS))
    );
    expect(response.status).toBe(200);
  });
});

describe("the CSRF check", () => {
  const token = () => tokenForRole(doctorRole);

  it.each(UNSAFE)("%s with the cookie, the site's Origin and the session's token passes", async (method) => {
    const response = await send(method, await cookieRequestHeaders(token()));
    expect(response.status).toBe(200);
  });

  it.each(["get", "head", "options"] as const)(
    "%s with the cookie needs neither Origin nor a CSRF token",
    async (method) => {
      const response = await send(method, { ...cookie(token()), Origin: "https://evil.example" });
      expect(response.status).toBe(200);
    }
  );

  it.each(UNSAFE)("%s through protectRoute is checked too", async (method) => {
    const app = appWith(protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.PATIENTS));
    expect((await send(method, await cookieRequestHeaders(token()), app)).status).toBe(200);
    expect((await send(method, await cookieRequestHeaders(token(), { csrf: false }), app)).status).toBe(403);
  });

  const refusals: [string, (t: string) => Promise<Record<string, string>>][] = [
    ["no Origin", (t) => cookieRequestHeaders(t, { origin: null })],
    ["a foreign Origin", (t) => cookieRequestHeaders(t, { origin: "https://evil.example" })],
    ["the site's host on another port", (t) => cookieRequestHeaders(t, { origin: "https://clinic.example.test:8443" })],
    ["the site's host over http", (t) => cookieRequestHeaders(t, { origin: "http://clinic.example.test" })],
    ["the opaque origin null", (t) => cookieRequestHeaders(t, { origin: "null" })],
    ["two origins joined", (t) => cookieRequestHeaders(t, { origin: `${TEST_SITE_ORIGIN}, https://evil.example` })],
    ["Sec-Fetch-Site: same-site", async (t) => ({ ...(await cookieRequestHeaders(t)), "Sec-Fetch-Site": "same-site" })],
    ["Sec-Fetch-Site: cross-site", async (t) => ({ ...(await cookieRequestHeaders(t)), "Sec-Fetch-Site": "cross-site" })],
    ["Sec-Fetch-Site: none", async (t) => ({ ...(await cookieRequestHeaders(t)), "Sec-Fetch-Site": "none" })],
    ["no CSRF token", (t) => cookieRequestHeaders(t, { csrf: false })],
    ["an empty CSRF token", async (t) => ({ ...(await cookieRequestHeaders(t)), "X-CSRF-Token": "" })],
    ["a wrong CSRF token", async (t) => ({ ...(await cookieRequestHeaders(t)), "X-CSRF-Token": "A".repeat(43) })],
    [
      "another session's CSRF token",
      async (t) => ({
        ...(await cookieRequestHeaders(t)),
        "X-CSRF-Token": await csrfTokenFor(TEST_JWT_SECRET, "0000000000000000000000ff"),
      }),
    ],
    [
      "a truncated CSRF token",
      async (t) => {
        const headers = await cookieRequestHeaders(t);
        return { ...headers, "X-CSRF-Token": headers["X-CSRF-Token"].slice(0, 42) };
      },
    ],
    [
      "the token with one character more",
      async (t) => {
        const headers = await cookieRequestHeaders(t);
        return { ...headers, "X-CSRF-Token": `${headers["X-CSRF-Token"]}A` };
      },
    ],
    [
      "the token in padded base64",
      async (t) => {
        const headers = await cookieRequestHeaders(t);
        return { ...headers, "X-CSRF-Token": `${headers["X-CSRF-Token"]}=` };
      },
    ],
    [
      "the token sent twice",
      async (t) => {
        const headers = await cookieRequestHeaders(t);
        return { ...headers, "X-CSRF-Token": `${headers["X-CSRF-Token"]}, ${headers["X-CSRF-Token"]}` };
      },
    ],
    [
      "the token derived with the JWT secret itself as key",
      async (t) => {
        const sid = JSON.parse(Buffer.from(t.split(".")[1], "base64url").toString()).sid as string;
        return {
          ...(await cookieRequestHeaders(t)),
          "X-CSRF-Token": createHmac("sha256", TEST_JWT_SECRET).update(`sid:${sid}`).digest("base64url"),
        };
      },
    ],
  ];

  it.each(UNSAFE.flatMap((method) => refusals.map(([name, headers]) => [method, name, headers] as const)))(
    "%s with the cookie and %s: 403 with the fixed message",
    async (method, _case, headers) => {
      const response = await send(method, await headers(token()));
      expect(response.status).toBe(403);
      expect(response.body).toEqual({ message: CSRF_REFUSED_MESSAGE });
    }
  );

  it("accepts Sec-Fetch-Site: same-origin", async () => {
    const headers = { ...(await cookieRequestHeaders(token())), "Sec-Fetch-Site": "same-origin" };
    expect((await send("post", headers)).status).toBe(200);
  });

  it("follows CORS_ORIGINS, else the origin of BASE_URL", async () => {
    process.env.CORS_ORIGINS = "https://other.example.test";
    expect((await send("post", await cookieRequestHeaders(token()))).status).toBe(403);
    expect(
      (await send("post", await cookieRequestHeaders(token(), { origin: "https://other.example.test" }))).status
    ).toBe(200);
    delete process.env.CORS_ORIGINS;
    process.env.BASE_URL = "https://base.example.test/some/path";
    expect(
      (await send("post", await cookieRequestHeaders(token(), { origin: "https://base.example.test" }))).status
    ).toBe(200);
  });

  it("refuses a state change by a service token from the cookie (no session)", async () => {
    const service = createServiceToken("patients", []);
    expect((await send("post", await cookieRequestHeaders(service))).status).toBe(403);
    expect((await send("get", cookie(service))).status).toBe(200);
  });

  it.each(UNSAFE)("%s with a Bearer header needs no Origin, no Sec-Fetch-Site and no CSRF token", async (method) => {
    const response = await send(method, {
      Authorization: bearer(token()),
      Origin: "https://evil.example",
      "Sec-Fetch-Site": "cross-site",
    });
    expect(response.status).toBe(200);
  });

  it("checks the token with the platform's MAC verification (constant time), never by comparing strings", async () => {
    const verify = vi.spyOn(globalThis.crypto.subtle, "verify");
    const headers = await cookieRequestHeaders(token());
    expect((await send("post", headers)).status).toBe(200);
    expect(verify).toHaveBeenCalledTimes(1);
    expect(verify.mock.calls[0][0]).toBe("HMAC");
    expect(Buffer.from(verify.mock.calls[0][2] as Uint8Array).toString("base64url")).toBe(headers["X-CSRF-Token"]);
  });

  it("answers 401, not 403, when the cookie's token itself is invalid", async () => {
    const response = await send("post", {
      Cookie: "__Host-AUTH_SESSION=a.b.c",
      Origin: "https://evil.example",
    });
    expect(response.status).toBe(401);
  });
});

describe("the CSRF token derivation (shared with the Next server)", () => {
  const SID = "0123456789abcdef01234567";

  it("matches an independent HMAC-SHA256 computation with node:crypto", async () => {
    const key = createHmac("sha256", TEST_JWT_SECRET).update("dentini/csrf-token/v1").digest();
    const expected = createHmac("sha256", key).update(`sid:${SID}`).digest("base64url");
    expect(await csrfTokenFor(TEST_JWT_SECRET, SID)).toBe(expected);
  });

  it("matches the fixed vector the Next client's tests check too", async () => {
    expect(await csrfTokenFor(TEST_JWT_SECRET, SID)).toBe("dNB0XmcC4Ftg5pJmj6qGsz63opdPVa1Ar9WUPuIntnk");
  });

  it("is 43 base64url characters, differs per session and per secret", async () => {
    const a = await csrfTokenFor(TEST_JWT_SECRET, SID);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await csrfTokenFor(TEST_JWT_SECRET, `${SID.slice(0, -1)}8`)).not.toBe(a);
    expect(await csrfTokenFor(`${TEST_JWT_SECRET}-2`, SID)).not.toBe(a);
  });

  it("verifies only the right token for the right session and secret", async () => {
    const good = await csrfTokenFor(TEST_JWT_SECRET, SID);
    expect(await verifyCsrfToken(TEST_JWT_SECRET, SID, good)).toBe(true);
    expect(await verifyCsrfToken(TEST_JWT_SECRET, "0000000000000000000000ff", good)).toBe(false);
    expect(await verifyCsrfToken("another-secret-0123456789abcdef0123", SID, good)).toBe(false);
    expect(await verifyCsrfToken(TEST_JWT_SECRET, "", good)).toBe(false);
    expect(await verifyCsrfToken(TEST_JWT_SECRET, undefined, good)).toBe(false);
    expect(await verifyCsrfToken(undefined, SID, good)).toBe(false);
    expect(await verifyCsrfToken(TEST_JWT_SECRET, SID, undefined)).toBe(false);
    expect(await verifyCsrfToken(TEST_JWT_SECRET, SID, ["x"])).toBe(false);
  });

  it("refuses non-canonical spellings of the right token (the unused bits of the last character)", async () => {
    const good = await csrfTokenFor(TEST_JWT_SECRET, SID);
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const last = alphabet.indexOf(good[42]);
    const variants = [1, 2, 3].map((delta) => `${good.slice(0, 42)}${alphabet[(last & ~3) | ((last + delta) & 3)]}`);
    for (const variant of variants) expect(await verifyCsrfToken(TEST_JWT_SECRET, SID, variant)).toBe(false);
  });

  it("throws rather than deriving a token without secret or session", async () => {
    await expect(csrfTokenFor("", SID)).rejects.toThrow();
    await expect(csrfTokenFor(TEST_JWT_SECRET, "")).rejects.toThrow();
  });
});

describe("allowedOrigins (shared with CORS and the Next server)", () => {
  it("normalises, removes duplicates, refuses * and non-http origins", () => {
    expect(allowedOrigins({ CORS_ORIGINS: "https://A.example:443/x, https://a.example" })).toEqual(["https://a.example"]);
    expect(allowedOrigins({})).toEqual(["https://localhost:3000"]);
    expect(allowedOrigins({ BASE_URL: "https://b.example/" })).toEqual(["https://b.example"]);
    expect(() => allowedOrigins({ CORS_ORIGINS: "*" })).toThrow();
    expect(() => allowedOrigins({ CORS_ORIGINS: "ftp://x.example" })).toThrow();
  });
});
