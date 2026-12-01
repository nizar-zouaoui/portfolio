import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SESSION_RENEWED_EVENT } from "helpers/sessionFetch";

import DashboardLink from ".";

const setStatusCookie = (signedIn: boolean) => {
  document.cookie = signedIn
    ? "__Host-AUTH_STATUS=authenticated; path=/; Secure"
    : "__Host-AUTH_STATUS=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure";
};

const claimsOf = (name: string, accessResources: { resource: string; accessPrivilege: string }[]) => ({
  userId: "u1",
  email: "ann@example.com",
  username: null,
  role: { name, accessResources },
  practiceId: null,
  emailConfirmed: true,
  accessTokenExpiresAt: "2099-01-01T00:00:00.000Z",
  sessionExpiresAt: null,
});
const PATIENTS_ALL = [{ resource: "PATIENTS", accessPrivilege: "READ_ALL" }];

const serverSays = (claims: unknown) =>
  vi.fn(async () => new Response(JSON.stringify({ authenticated: true, claims })));

const link = () => screen.queryByRole("link", { name: "Go to the dashboard" });

afterEach(() => {
  setStatusCookie(false);
  vi.unstubAllGlobals();
});

describe("DashboardLink (home page)", () => {
  it("is shown to a signed-out visitor, as before (it leads to the dashboard's sign-in)", () => {
    render(<DashboardLink />);
    expect(link()).toHaveAttribute("href", "/dashboard");
  });

  it("is hidden from a patient", async () => {
    setStatusCookie(true);
    const fetchMock = serverSays(claimsOf("USER", []));
    vi.stubGlobal("fetch", fetchMock);
    render(<DashboardLink />);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(link()).not.toBeInTheDocument();
  });

  it("is hidden while the role is unknown, and when the server cannot be asked", async () => {
    setStatusCookie(true);
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<DashboardLink />);
    expect(link()).not.toBeInTheDocument();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(link()).not.toBeInTheDocument();
  });

  it.each([
    ["a doctor", claimsOf("DOCTOR", PATIENTS_ALL)],
    ["an admin", claimsOf("ADMIN", PATIENTS_ALL)],
    ["GOD", claimsOf("GOD", [])],
  ])("is shown to %s", async (_label, claims) => {
    setStatusCookie(true);
    vi.stubGlobal("fetch", serverSays(claims));
    render(<DashboardLink />);
    expect(await screen.findByRole("link", { name: "Go to the dashboard" })).toHaveAttribute(
      "href",
      "/dashboard"
    );
  });

  it("appears after the session is renewed with the role an approval granted", async () => {
    setStatusCookie(true);
    const fetchMock = serverSays(claimsOf("USER", []));
    vi.stubGlobal("fetch", fetchMock);
    render(<DashboardLink />);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(link()).not.toBeInTheDocument();
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SESSION_RENEWED_EVENT, {
          detail: { claims: claimsOf("DOCTOR", PATIENTS_ALL) },
        })
      );
    });
    expect(await screen.findByRole("link", { name: "Go to the dashboard" })).toBeInTheDocument();
  });
});
