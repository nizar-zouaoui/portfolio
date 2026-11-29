import Api from "sdks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createSession,
  deleteSession,
  getCookie,
  parseLifetimeDays,
  SESSION_STATUS,
  updateSession,
} from "./session-management";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const fetchMock = vi.fn();

const jsonResponse = (body: unknown, ok = true) =>
  ({ ok, json: async () => body }) as Response;

const clearCookies = () => {
  for (const name of ["API_TOKEN", "AUTH_STATUS", "AUTH_SESSION"]) {
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure`;
  }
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
  vi.mocked(Api.authSDK.refreshAccessToken).mockReset();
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

describe("parseLifetimeDays", () => {
  it.each([undefined, "", "abc", "0", "-3", "NaN", "Infinity"])(
    "falls back to one day for %j",
    (value) => {
      expect(parseLifetimeDays(value)).toBe(1);
    }
  );

  it("uses a positive number", () => {
    expect(parseLifetimeDays("7")).toBe(7);
    expect(parseLifetimeDays("0.5")).toBe(0.5);
  });
});

describe("createSession", () => {
  it("posts the token to the session route", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: true }));
    await expect(createSession("tok")).resolves.toEqual({ success: true });
    expect(fetchMock).toHaveBeenCalledWith("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: "tok" }),
    });
  });

  it("marks the browser as signed in when the route is not reachable", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    await createSession("tok");
    expect(getCookie("AUTH_STATUS")).toBe("authenticated");
  });

  it("marks the browser as signed in when the route answers an error", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, false));
    await createSession("tok");
    expect(getCookie("AUTH_STATUS")).toBe("authenticated");
  });
});

describe("updateSession", () => {
  it("returns the answer of the session route", async () => {
    const answer = {
      sessionStatus: SESSION_STATUS.SESSION_UPDATED,
      userData: { email: "a@b.co", username: "ann" },
    };
    fetchMock.mockResolvedValue(jsonResponse(answer));
    await expect(updateSession()).resolves.toEqual(answer);
    expect(fetchMock.mock.calls[0][1].method).toBe("PUT");
  });

  it("returns null when the route fails and there is no token cookie", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    await expect(updateSession()).resolves.toBeNull();
    expect(Api.authSDK.refreshAccessToken).not.toHaveBeenCalled();
  });

  it("refreshes through the auth API when the route fails but a token cookie exists", async () => {
    document.cookie = "API_TOKEN=old; path=/; Secure";
    fetchMock.mockRejectedValue(new Error("offline"));
    vi.mocked(Api.authSDK.refreshAccessToken).mockResolvedValue({
      accessToken: "new",
      email: "a@b.co",
      username: "ann",
    });
    await expect(updateSession()).resolves.toEqual({
      sessionStatus: SESSION_STATUS.SESSION_UPDATED,
      userData: { email: "a@b.co", username: "ann" },
    });
    expect(getCookie("API_TOKEN")).toBe("new");
    expect(getCookie("AUTH_STATUS")).toBe("authenticated");
  });

  it("deletes the session when the refresh through the auth API fails", async () => {
    document.cookie = "API_TOKEN=old; path=/; Secure";
    fetchMock.mockRejectedValue(new Error("offline"));
    vi.mocked(Api.authSDK.refreshAccessToken).mockRejectedValue(
      new Error("expired")
    );
    await expect(updateSession()).resolves.toEqual({
      sessionStatus: SESSION_STATUS.SESSION_DELETED,
      userData: null,
    });
    expect(getCookie("API_TOKEN")).toBeNull();
  });
});

describe("deleteSession", () => {
  it("calls the session route and clears the readable cookies", async () => {
    document.cookie = "API_TOKEN=abc; path=/; Secure";
    document.cookie = "AUTH_STATUS=authenticated; path=/; Secure";
    fetchMock.mockResolvedValue(jsonResponse({ success: true }));
    await deleteSession();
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
