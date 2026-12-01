import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  csrfJsonHeaders,
  deleteSession,
  login,
  LoginError,
  readCsrfToken,
  SESSION_STATUS,
  updateSession,
} from "./session-management";

const fetchMock = vi.fn();

const jsonResponse = (body: unknown, ok = true, status = ok ? 200 : 500) =>
  ({ ok, status, json: async () => body }) as Response;

const readable = (name: string) =>
  document.cookie
    .split(";")
    .map((pair) => pair.trim())
    .find((pair) => pair.startsWith(`${name}=`)) ?? null;

const clearCookies = () => {
  for (const name of ["__Host-CSRF_TOKEN", "__Host-AUTH_STATUS", "OLD_CSRF_TOKEN"])
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure`;
};

const CSRF = "x".repeat(43);

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  clearCookies();
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  clearCookies();
});

describe("the CSRF token", () => {
  it("is read from the readable __Host-CSRF_TOKEN cookie", () => {
    document.cookie = `__Host-CSRF_TOKEN=${CSRF}; path=/; Secure`;
    expect(readCsrfToken()).toBe(CSRF);
    expect(csrfJsonHeaders()).toEqual({ "Content-Type": "application/json", "X-CSRF-Token": CSRF });
  });

  it("is absent without the cookie, and a cookie whose name ends the same way is not it", () => {
    document.cookie = "OLD_CSRF_TOKEN=zzz; path=/; Secure";
    expect(readCsrfToken()).toBeNull();
    expect(csrfJsonHeaders()).toEqual({ "Content-Type": "application/json" });
  });
});

describe("login", () => {
  const ANSWER = {
    success: true,
    userData: { email: "a@b.co", username: "ann" },
    claims: { userId: "u1", email: "a@b.co", role: { name: "DOCTOR", accessResources: [] } },
  };

  it("posts the email and the password as typed to the Next server's /api/session", async () => {
    fetchMock.mockResolvedValue(jsonResponse(ANSWER));
    await expect(login({ email: "a@b.co", password: "typed" })).resolves.toEqual({
      userData: ANSWER.userData,
      claims: ANSWER.claims,
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "a@b.co", password: "typed" }),
    });
  });

  it("rejects with the status and message of a refusal", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: "Invalid email or password" }, false, 401));
    const error = await login({ email: "a@b.co", password: "x" }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(LoginError);
    expect(error).toMatchObject({ message: "Invalid email or password", response: { status: 401 } });
  });

  it("rejects when the answer has no account, and never keeps anything readable", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: true }));
    await expect(login({ email: "a@b.co", password: "x" })).rejects.toBeInstanceOf(LoginError);
    expect(readable("__Host-AUTH_STATUS")).toBeNull();
    expect(JSON.stringify({ ...window.localStorage })).toBe("{}");
    expect(JSON.stringify({ ...window.sessionStorage })).toBe("{}");
  });
});

describe("updateSession", () => {
  it("renews through the session route (PUT) with the CSRF token and returns its answer", async () => {
    document.cookie = `__Host-CSRF_TOKEN=${CSRF}; path=/; Secure`;
    const answer = {
      sessionStatus: SESSION_STATUS.SESSION_UPDATED,
      userData: { email: "a@b.co", username: "ann" },
      claims: null,
    };
    fetchMock.mockResolvedValue(jsonResponse(answer));
    await expect(updateSession()).resolves.toEqual(answer);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/session");
    expect(fetchMock.mock.calls[0][1].method).toBe("PUT");
    expect(fetchMock.mock.calls[0][1].headers["X-CSRF-Token"]).toBe(CSRF);
    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty("Authorization");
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
  it("calls the session route (DELETE, with the CSRF token) and clears the readable status", async () => {
    document.cookie = `__Host-CSRF_TOKEN=${CSRF}; path=/; Secure`;
    document.cookie = "__Host-AUTH_STATUS=authenticated; path=/; Secure";
    fetchMock.mockResolvedValue(jsonResponse({ success: true }));
    await deleteSession();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/session");
    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
    expect(fetchMock.mock.calls[0][1].headers["X-CSRF-Token"]).toBe(CSRF);
    expect(readable("__Host-AUTH_STATUS")).toBeNull();
  });

  it("still clears the status when the route is not reachable", async () => {
    document.cookie = "__Host-AUTH_STATUS=authenticated; path=/; Secure";
    fetchMock.mockRejectedValue(new Error("offline"));
    await deleteSession();
    expect(readable("__Host-AUTH_STATUS")).toBeNull();
  });
});
