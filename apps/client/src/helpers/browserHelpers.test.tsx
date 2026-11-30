import { act, render, renderHook, screen } from "@testing-library/react";
import {
  createSession,
  deleteSession,
  signOutEverywhere,
  updateSession,
} from "Contexts/AuthContext/sessionHandlers";
import { afterEach, describe, expect, it, vi } from "vitest";

import { notifyAuthStatusChanged, useAuthStatus } from "hooks/useAuthStatus";
import { getClientAuthStatus, hasValidClientSession } from "helpers/authStatus";
import generateApiMessage from "helpers/generateApiMessage";

class FakeApiError extends Error {
  constructor(public response?: { data?: unknown }) {
    super("fail");
  }
}
vi.mock("@nizar-repo/server-sdk", () => ({
  isApiError: (error: unknown) => error instanceof FakeApiError,
}));

const setCookie = (value: string | null) => {
  document.cookie =
    value === null
      ? "AUTH_STATUS=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/"
      : `AUTH_STATUS=${value}; path=/`;
};

afterEach(() => {
  setCookie(null);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("getClientAuthStatus", () => {
  it("is false without the cookie", () => {
    expect(getClientAuthStatus()).toBe(false);
  });

  it("is true when the cookie says authenticated", () => {
    setCookie("authenticated");
    expect(getClientAuthStatus()).toBe(true);
    expect(hasValidClientSession()).toBe(true);
  });

  it("is false for another value", () => {
    setCookie("nope");
    expect(getClientAuthStatus()).toBe(false);
  });

  it("is found among other cookies", () => {
    document.cookie = "other=1; path=/";
    setCookie("authenticated");
    expect(getClientAuthStatus()).toBe(true);
    document.cookie = "other=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/";
  });
});

describe("useAuthStatus", () => {
  it("starts from the cookie", () => {
    setCookie("authenticated");
    const { result } = renderHook(() => useAuthStatus());
    expect(result.current).toBe(true);
  });

  it("follows the cookie, checking every five seconds", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useAuthStatus());
    expect(result.current).toBe(false);
    setCookie("authenticated");
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current).toBe(true);
    setCookie(null);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current).toBe(false);
  });

  it("re-reads the cookie at once when told the status changed", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useAuthStatus());
    expect(result.current).toBe(false);
    setCookie("authenticated");
    act(() => {
      notifyAuthStatusChanged();
    });
    expect(result.current).toBe(true);
  });

  it("stops listening when unmounted", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    const { unmount } = renderHook(() => useAuthStatus());
    unmount();
    expect(remove).toHaveBeenCalledWith("auth-status-change", expect.any(Function));
    remove.mockRestore();
  });

  it("stops polling when unmounted", () => {
    vi.useFakeTimers();
    const { unmount } = renderHook(() => useAuthStatus());
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("generateApiMessage", () => {
  it("says something went wrong for an error that is not from the API", () => {
    expect(generateApiMessage(new Error("x"))).toBe("Something went wrong");
  });

  it("says something went wrong when the API sent no body", () => {
    expect(generateApiMessage(new FakeApiError())).toBe("Something went wrong");
  });

  it("shows the message and the invalid fields of the API", () => {
    render(
      <>
        {generateApiMessage(
          new FakeApiError({
            data: {
              message: "Validation failed",
              fields: [{ path: "email", msg: "Invalid email" }],
            },
          })
        )}
      </>
    );
    expect(screen.getByText("Validation failed")).toBeInTheDocument();
    expect(screen.getByText("email:")).toBeInTheDocument();
    expect(screen.getByText("Invalid email")).toBeInTheDocument();
  });
});

describe("session handlers", () => {
  const fetchMock = vi.fn();

  it("createSession posts the tokens and their expiry times as JSON", async () => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({ ok: true });
    await createSession({
      accessToken: "a.b.c",
      accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
      refreshToken: "r.t",
      refreshTokenExpiresAt: "2030-01-31T00:00:00.000Z",
      email: "a@b.co",
      username: "ann",
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: "a.b.c",
        refreshToken: "r.t",
        accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
        refreshTokenExpiresAt: "2030-01-31T00:00:00.000Z",
      }),
    });
  });

  it("updateSession puts and returns the answer", async () => {
    vi.stubGlobal("fetch", fetchMock);
    const answer = { sessionStatus: "SESSION_DELETED", userData: null };
    fetchMock.mockResolvedValue({ json: async () => answer });
    await expect(updateSession()).resolves.toEqual(answer);
    expect(fetchMock.mock.calls.at(-1)![1].method).toBe("PUT");
  });

  it("deleteSession sends DELETE", async () => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({ ok: true });
    await deleteSession();
    expect(fetchMock.mock.calls.at(-1)![1].method).toBe("DELETE");
  });

  it("signOutEverywhere posts to /api/session/everywhere and says whether it was done", async () => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({ ok: true });
    await expect(signOutEverywhere()).resolves.toBe(true);
    expect(fetchMock.mock.calls.at(-1)![0]).toBe("/api/session/everywhere");
    expect(fetchMock.mock.calls.at(-1)![1].method).toBe("POST");
    fetchMock.mockResolvedValue({ ok: false });
    await expect(signOutEverywhere()).resolves.toBe(false);
    fetchMock.mockRejectedValue(new Error("offline"));
    await expect(signOutEverywhere()).resolves.toBe(false);
  });
});
