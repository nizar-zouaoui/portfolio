import { afterEach, describe, expect, it, vi } from "vitest";

import { authApiBase } from "./authApi.server";
import { forwardedClientAddress } from "./clientAddress";
import { readCsrfToken, withCsrf } from "./csrf";
import { fetchWithSession, renewSessionOnce } from "./sessionFetch";

vi.mock("server-only", () => ({}));

const CSRF = "t".repeat(43);
const setCsrf = (value: string | null) => {
  document.cookie =
    value === null
      ? "__Host-CSRF_TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure"
      : `__Host-CSRF_TOKEN=${value}; path=/; Secure`;
};

afterEach(() => {
  setCsrf(null);
  vi.unstubAllGlobals();
});

describe("the browser's CSRF header", () => {
  it("reads the token from the readable cookie", () => {
    setCsrf(CSRF);
    expect(readCsrfToken()).toBe(CSRF);
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"])("is added to %s", (method) => {
    setCsrf(CSRF);
    expect(new Headers(withCsrf({ method }).headers).get("X-CSRF-Token")).toBe(CSRF);
  });

  it.each(["GET", "HEAD", undefined])("is not added to %s", (method) => {
    setCsrf(CSRF);
    expect(new Headers(withCsrf(method ? { method } : {}).headers).has("X-CSRF-Token")).toBe(false);
  });

  it("keeps the other headers and adds nothing without the cookie", () => {
    setCsrf(CSRF);
    const headers = new Headers(withCsrf({ method: "POST", headers: { "Content-Type": "application/json" } }).headers);
    expect(headers.get("Content-Type")).toBe("application/json");
    setCsrf(null);
    expect(withCsrf({ method: "POST" })).toEqual({ method: "POST" });
  });

  it("goes with the calls of fetchWithSession, read again for the retry after a renewal", async () => {
    setCsrf("first".padEnd(43, "1"));
    const calls: { url: string; csrf: string | null; authorization: string | null }[] = [];
    let unauthorized = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        const headers = new Headers(init?.headers);
        calls.push({ url, csrf: headers.get("X-CSRF-Token"), authorization: headers.get("Authorization") });
        if (url === "/api/session") {
          unauthorized = false;
          setCsrf("second".padEnd(43, "2"));
          return { ok: true, json: async () => ({ sessionStatus: "SESSION_UPDATED" }) };
        }
        return { status: unauthorized ? 401 : 200 };
      })
    );

    const response = await fetchWithSession("/api/bookings", { method: "POST", body: "{}" });

    expect(response.status).toBe(200);
    expect(calls).toEqual([
      { url: "/api/bookings", csrf: "first".padEnd(43, "1"), authorization: null },
      { url: "/api/session", csrf: "first".padEnd(43, "1"), authorization: null },
      { url: "/api/bookings", csrf: "second".padEnd(43, "2"), authorization: null },
    ]);
  });

  it("goes with the shared renewal (PUT /api/session)", async () => {
    setCsrf(CSRF);
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ sessionStatus: "SESSION_UPDATED" }) }));
    vi.stubGlobal("fetch", fetchMock);

    await renewSessionOnce();

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(new Headers(init.headers).get("X-CSRF-Token")).toBe(CSRF);
  });
});

describe("forwardedClientAddress (server)", () => {
  const headers = (value?: string) => new Headers(value === undefined ? {} : { "x-forwarded-for": value });

  it("takes the last entry, the one the gateway added", () => {
    expect(forwardedClientAddress(headers("198.51.100.7"))).toBe("198.51.100.7");
    expect(forwardedClientAddress(headers("6.6.6.6, 10.0.0.1, 198.51.100.7"))).toBe("198.51.100.7");
    expect(forwardedClientAddress(headers("6.6.6.6,2001:db8::1"))).toBe("2001:db8::1");
  });

  it("ignores whatever the browser wrote before it", () => {
    for (const forged of ["1.1.1.1", "127.0.0.1", "10.0.0.1, 1.1.1.1"])
      expect(forwardedClientAddress(headers(`${forged}, 203.0.113.9`))).toBe("203.0.113.9");
  });

  it("answers nothing for a missing header or a last entry that is not an IP address", () => {
    expect(forwardedClientAddress(headers())).toBeUndefined();
    expect(forwardedClientAddress(undefined)).toBeUndefined();
    for (const value of ["", "unknown", "1.1.1.1, ", "1.1.1.1, evil", "203.0.113.9:443", "[2001:db8::1]"])
      expect(forwardedClientAddress(headers(value)), value).toBeUndefined();
  });
});

describe("authApiBase (server)", () => {
  it("is the auth API itself, never the gateway", () => {
    expect(authApiBase({})).toBe("http://localhost:4001/api");
    expect(authApiBase({ NODE_ENV: "production" })).toBe("http://auth:3000/api");
    expect(authApiBase({ AUTH_API_URL: "http://auth.internal:3000/api/" })).toBe("http://auth.internal:3000/api");
  });
});
