import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createSession,
  deleteSession,
  getCookie,
  SESSION_STATUS,
  updateSession,
} from "./session-management";

const fetchMock = vi.fn();

const jsonResponse = (body: unknown, ok = true, status = ok ? 200 : 500) =>
  ({ ok, status, json: async () => body }) as Response;

const clearCookies = () => {
  for (const name of ["API_TOKEN", "AUTH_STATUS", "AUTH_SESSION"]) {
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure`;
  }
};

const TOKENS = {
  accessToken: "a.b.c",
  accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
  refreshToken: "0123456789abcdef01234567.refresh-secret",
  refreshTokenExpiresAt: "2030-01-31T00:00:00.000Z",
  email: "a@b.co",
  username: "ann",
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  clearCookies();
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getCookie", () => {
  it("reads a cookie by name", () => {
    document.cookie = "API_TOKEN=abc; path=/; Secure";
    expect(getCookie("API_TOKEN")).toBe("abc");
  });

  it("returns null when the cookie does not exist", () => {
    expect(getCookie("API_TOKEN")).toBeNull();
  });

  it("does not mistake a cookie whose name ends the same way", () => {
    document.cookie = "OLD_API_TOKEN=zzz; path=/; Secure";
    expect(getCookie("API_TOKEN")).toBeNull();
    document.cookie =
      "OLD_API_TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure";
  });
});

describe("createSession", () => {
  it("posts the tokens and their expiry times to the session route", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: true }));
    await expect(createSession(TOKENS)).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: TOKENS.accessToken,
        refreshToken: TOKENS.refreshToken,
        accessTokenExpiresAt: TOKENS.accessTokenExpiresAt,
        refreshTokenExpiresAt: TOKENS.refreshTokenExpiresAt,
      }),
    });
  });

  it.each([
    ["the route is not reachable", () => fetchMock.mockRejectedValue(new Error("offline"))],
    ["the route answers an error", () => fetchMock.mockResolvedValue(jsonResponse({}, false))],
  ])("answers false and sets no cookie itself when %s", async (_case, arrange) => {
    arrange();
    await expect(createSession(TOKENS)).resolves.toBe(false);
    // No readable fallback cookie: a status without a session would lie.
    expect(getCookie("AUTH_STATUS")).toBeNull();
  });

  it("never writes the refresh token into a readable cookie or storage", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: true }));
    await createSession(TOKENS);
    expect(document.cookie).not.toContain(TOKENS.refreshToken);
    expect(JSON.stringify({ ...window.localStorage })).not.toContain(TOKENS.refreshToken);
    expect(JSON.stringify({ ...window.sessionStorage })).not.toContain(TOKENS.refreshToken);
  });
});

describe("updateSession", () => {
  it("returns the answer of the session route (PUT), which renews with the refresh cookie", async () => {
    const answer = {
      sessionStatus: SESSION_STATUS.SESSION_UPDATED,
      userData: { email: "a@b.co", username: "ann" },
    };
    fetchMock.mockResolvedValue(jsonResponse(answer));
    await expect(updateSession()).resolves.toEqual(answer);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/session");
    expect(fetchMock.mock.calls[0][1].method).toBe("PUT");
  });

  it("returns that the session is over", async () => {
    const answer = { sessionStatus: SESSION_STATUS.SESSION_DELETED, userData: null };
    fetchMock.mockResolvedValue(jsonResponse(answer));
    await expect(updateSession()).resolves.toEqual(answer);
  });

  it("passes on a 503 SESSION_UNAVAILABLE answer", async () => {
    const answer = { sessionStatus: SESSION_STATUS.SESSION_UNAVAILABLE, userData: null };
    fetchMock.mockResolvedValue(jsonResponse(answer, false, 503));
    await expect(updateSession()).resolves.toEqual(answer);
  });

  it.each([
    ["the route is not reachable", () => fetchMock.mockRejectedValue(new Error("offline"))],
    ["the answer is not a session answer", () => fetchMock.mockResolvedValue(jsonResponse({ x: 1 }))],
  ])("answers SESSION_UNAVAILABLE when %s, and never asks the auth API itself", async (_case, arrange) => {
    arrange();
    await expect(updateSession()).resolves.toEqual({
      sessionStatus: SESSION_STATUS.SESSION_UNAVAILABLE,
      userData: null,
    });
    expect(fetchMock.mock.calls.every(([url]) => url === "/api/session")).toBe(true);
  });
});

describe("deleteSession", () => {
  it("calls the session route (which ends the session at the auth API) and clears the readable cookies", async () => {
    document.cookie = "API_TOKEN=abc; path=/; Secure";
    document.cookie = "AUTH_STATUS=authenticated; path=/; Secure";
    fetchMock.mockResolvedValue(jsonResponse({ success: true }));
    await deleteSession();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/session");
    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
    expect(getCookie("API_TOKEN")).toBeNull();
    expect(getCookie("AUTH_STATUS")).toBeNull();
  });

  it("still clears the cookies when the route is not reachable", async () => {
    document.cookie = "API_TOKEN=abc; path=/; Secure";
    fetchMock.mockRejectedValue(new Error("offline"));
    await deleteSession();
    expect(getCookie("API_TOKEN")).toBeNull();
  });
});
