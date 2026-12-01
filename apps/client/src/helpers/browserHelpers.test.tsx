import { act, render, renderHook, screen } from "@testing-library/react";
import {
  deleteSession,
  login,
  signOutEverywhere,
  signUp,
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
      ? "__Host-AUTH_STATUS=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure"
      : `__Host-AUTH_STATUS=${value}; path=/; Secure`;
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

  it("shows the message of a refused login or sign-up of this app's own routes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 429, json: async () => ({ message: "Too many attempts" }) }))
    );
    const error = await login({ email: "a@b.co", password: "x" }).catch((caught: unknown) => caught);
    render(<>{generateApiMessage(error)}</>);
    expect(screen.getByText("Too many attempts")).toBeInTheDocument();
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

  const CSRF = "c".repeat(43);
  const csrfOf = (call: unknown[]) => new Headers((call[1] as RequestInit).headers).get("X-CSRF-Token");
  afterEach(() => {
    document.cookie = "__Host-CSRF_TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure";
  });

  it("login posts the credentials only, to this app's server, and answers what the server answered", async () => {
    vi.stubGlobal("fetch", fetchMock);
    const answer = { success: true, userData: { email: "a@b.co", username: "ann" }, claims: null };
    fetchMock.mockResolvedValue({ ok: true, json: async () => answer });
    await expect(login({ email: "a@b.co", password: "typed" })).resolves.toEqual(answer);
    expect(fetchMock).toHaveBeenCalledWith("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "a@b.co", password: "typed" }),
    });
  });

  it("signUp posts email, username and password to /api/session/sign-up", async () => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ success: true }) });
    await signUp({ email: "a@b.co", username: "ann", password: "typed" });
    expect(fetchMock.mock.calls.at(-1)![0]).toBe("/api/session/sign-up");
    expect(JSON.parse(fetchMock.mock.calls.at(-1)![1].body)).toEqual({
      email: "a@b.co",
      username: "ann",
      password: "typed",
    });
  });

  it("a refused login rejects with the status and message, never with a token", async () => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({ ok: false, status: 401, json: async () => ({ message: "Invalid email or password" }) });
    await expect(login({ email: "a@b.co", password: "x" })).rejects.toMatchObject({
      message: "Invalid email or password",
      response: { status: 401 },
    });
  });

  it("updateSession puts with the CSRF token from the readable cookie and returns the answer", async () => {
    document.cookie = `__Host-CSRF_TOKEN=${CSRF}; path=/; Secure`;
    vi.stubGlobal("fetch", fetchMock);
    const answer = { sessionStatus: "SESSION_DELETED", userData: null };
    fetchMock.mockResolvedValue({ json: async () => answer });
    await expect(updateSession()).resolves.toEqual(answer);
    expect(fetchMock.mock.calls.at(-1)![1].method).toBe("PUT");
    expect(csrfOf(fetchMock.mock.calls.at(-1)!)).toBe(CSRF);
  });

  it("deleteSession sends DELETE with the CSRF token", async () => {
    document.cookie = `__Host-CSRF_TOKEN=${CSRF}; path=/; Secure`;
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({ ok: true });
    await deleteSession();
    expect(fetchMock.mock.calls.at(-1)![1].method).toBe("DELETE");
    expect(csrfOf(fetchMock.mock.calls.at(-1)!)).toBe(CSRF);
  });

  it("signOutEverywhere posts to /api/session/everywhere and says whether it was done", async () => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({ ok: true });
    await expect(signOutEverywhere()).resolves.toBe(true);
    expect(fetchMock.mock.calls.at(-1)![0]).toBe("/api/session/everywhere");
    expect(fetchMock.mock.calls.at(-1)![1].method).toBe("POST");
    expect(new Headers(fetchMock.mock.calls.at(-1)![1].headers).has("Authorization")).toBe(false);
    fetchMock.mockResolvedValue({ ok: false });
    await expect(signOutEverywhere()).resolves.toBe(false);
    fetchMock.mockRejectedValue(new Error("offline"));
    await expect(signOutEverywhere()).resolves.toBe(false);
  });
});
