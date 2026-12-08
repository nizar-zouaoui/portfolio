import type { ReactNode } from "react";

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthContext } from "Contexts/AuthContext";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SESSION_RENEWED_EVENT } from "helpers/sessionFetch";

import Navbar from ".";

type AuthValue = NonNullable<React.ContextType<typeof AuthContext>>;

const signedInValue = (over: Partial<AuthValue> = {}): AuthValue => ({
  isAuthenticated: true,
  claims: null,
  refreshSession: vi.fn(async () => true),
  logout: vi.fn(),
  login: vi.fn(),
  classicLoginLoading: false,
  userData: { email: "ann@example.com", username: "ann" },
  classicSignUp: vi.fn(),
  classicSignUpLoading: false,
  ...over,
});

const setStatusCookie = (signedIn: boolean) => {
  document.cookie = signedIn
    ? "__Host-AUTH_STATUS=authenticated; path=/; Secure"
    : "__Host-AUTH_STATUS=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure";
};

const withAuth = (value: AuthValue, children: ReactNode) => (
  <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
);

const openMenu = () => userEvent.click(screen.getByRole("button", { expanded: false }));
const menuItems = () =>
  within(screen.getByRole("list")).getAllByRole("link").map((link) => link.textContent);

afterEach(() => {
  setStatusCookie(false);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Navbar on a public page (no AuthProvider)", () => {
  it("offers Login to a visitor without a session", () => {
    render(<Navbar />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login"
    );
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("offers the account menu instead of Sign in to a signed-in visitor", async () => {
    setStatusCookie(true);
    render(<Navbar />);
    // The name is not known yet: a neutral label, never a wrong name.
    expect(screen.getByRole("button", { name: "Account" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    // The old bare buttons are gone: Sign out is inside the menu.
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
    await openMenu();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("lets a signed-in visitor log out, and then offers Login again", async () => {
    setStatusCookie(true);
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      // The navbar also asks for the account's application (no link here).
      if (url === "/api/application")
        return new Response(JSON.stringify({ applications: [], hasDashboardAccess: false }));
      // The session endpoint clears the cookies.
      setStatusCookie(false);
      return new Response(JSON.stringify({ success: true }));
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<Navbar />);

    await openMenu();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(
      fetchMock.mock.calls.filter(([url, init]) => url === "/api/session" && init?.method === "DELETE")
    ).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/session",
      expect.objectContaining({ method: "DELETE" })
    );
    // At once, not at the next five-second check of the cookie.
    expect(await screen.findByRole("link", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Account" })).not.toBeInTheDocument();
  });

  it("keeps the signed-in controls when the logout request fails", async () => {
    setStatusCookie(true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      })
    );
    render(<Navbar />);

    await openMenu();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));

    // The menu closes on the click; the session is still there, so the
    // signed-in controls stay and Sign out is offered again.
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    await openMenu();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
  });

  it("offers no Sign out to a visitor without a session", () => {
    render(<Navbar />);
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  });

  it("notices a session that starts after the page loaded", () => {
    vi.useFakeTimers();
    render(<Navbar />);
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
    setStatusCookie(true);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByRole("button", { name: "Account" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
  });

  it("still links to the home page and the about page", () => {
    render(<Navbar />);
    expect(screen.getAllByRole("link", { name: "About us" })[0]).toHaveAttribute(
      "href",
      "/about-us"
    );
    expect(screen.getAllByRole("link", { name: "Home" })[0]).toHaveAttribute(
      "href",
      "/"
    );
  });

  it("links to the doctor search for everyone, signed in or not", () => {
    render(<Navbar />);
    expect(screen.getAllByRole("link", { name: "Find a dentist" })[0]).toHaveAttribute(
      "href",
      "/doctors"
    );
  });

  it("offers My appointments and Profile to nobody who is signed out", () => {
    render(<Navbar />);
    expect(screen.queryByRole("link", { name: "My appointments" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Profile" })).not.toBeInTheDocument();
  });

  it("keeps only Home and About us in the bar once signed in; the rest is in the menu", async () => {
    setStatusCookie(true);
    render(<Navbar />);
    // Each bar link is rendered twice (the bar and the phones' second row).
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Home", // the brand
      "Home",
      "About us",
      "Home",
      "About us",
    ]);
    expect(screen.queryByRole("link", { name: "Find a dentist" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "My appointments" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Profile" })).not.toBeInTheDocument();

    await openMenu();
    expect(menuItems()).toEqual(["Find a dentist", "My appointments", "Profile"]);
    expect(screen.getByRole("link", { name: "Find a dentist" })).toHaveAttribute("href", "/doctors");
    expect(screen.getByRole("link", { name: "My appointments" })).toHaveAttribute("href", "/appointments");
    expect(screen.getByRole("link", { name: "Profile" })).toHaveAttribute("href", "/profile");
  });

  it("keeps Home, Find a dentist and About us in the bar of a signed-out visitor", () => {
    render(<Navbar />);
    const barLinks = screen
      .getAllByRole("link")
      .map((link) => link.textContent)
      .filter((text) => text !== "Sign in");
    expect(barLinks).toEqual(["Home", "Home", "Find a dentist", "About us", "Home", "Find a dentist", "About us"]);
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  it("closes the menu when a link of it is followed, and on Escape (focus back on the button)", async () => {
    setStatusCookie(true);
    render(<Navbar />);
    await openMenu();
    await userEvent.click(screen.getByRole("link", { name: "Profile" }));
    expect(screen.queryByRole("list")).not.toBeInTheDocument();

    await openMenu();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Account" })).toHaveFocus();
  });

  it("has a theme toggle", () => {
    render(<Navbar />);
    expect(
      screen.getByRole("button", { name: "Toggle color theme" })
    ).toBeInTheDocument();
  });
});

describe("Navbar inside the AuthProvider", () => {
  it("shows the username of the signed-in user", () => {
    render(withAuth(signedInValue(), <Navbar />));
    expect(screen.getByRole("button", { name: /ann/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
  });

  it("opens a menu with the email and the account's links, and logs out", async () => {
    const logout = vi.fn();
    render(withAuth(signedInValue({ logout }), <Navbar />));
    await userEvent.click(screen.getByRole("button", { name: /ann/ }));
    expect(screen.getByText("ann@example.com")).toBeInTheDocument();
    expect(menuItems()).toEqual(["Find a dentist", "My appointments", "Profile"]);
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(logout).toHaveBeenCalledOnce();
    expect(screen.queryByText("ann@example.com")).not.toBeInTheDocument();
  });

  it("names the menu button with the whole username (CSS draws the ellipsis)", () => {
    render(
      withAuth(
        signedInValue({
          userData: { email: "a@b.co", username: "averylongusername" },
        }),
        <Navbar />
      )
    );
    expect(screen.getByRole("button", { name: "averylongusername" })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
  });

  it("offers Login when nobody is signed in", () => {
    render(withAuth(signedInValue({ userData: null, isAuthenticated: false }), <Navbar />));
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });
});

type Role = { name: string; accessResources: { resource: string; accessPrivilege: string }[] };

const PATIENT: Role = { name: "USER", accessResources: [{ resource: "APPOINTMENTS", accessPrivilege: "READ" }] };
const DOCTOR: Role = {
  name: "DOCTOR",
  accessResources: [
    { resource: "PATIENTS", accessPrivilege: "READ_ALL" },
    { resource: "APPOINTMENTS", accessPrivilege: "READ" },
  ],
};
const ADMIN: Role = { name: "ADMIN", accessResources: [{ resource: "PATIENTS", accessPrivilege: "READ_ALL" }] };
const GOD: Role = { name: "GOD", accessResources: [] };

const claimsOf = (role: Role) => ({
  userId: "u1",
  email: "ann@example.com",
  username: null,
  role,
  practiceId: null,
  emailConfirmed: true,
  accessTokenExpiresAt: "2099-01-01T00:00:00.000Z",
  sessionExpiresAt: null,
});

/** The server's view of the session: GET /api/session answers these claims. */
const serverSession = (role: Role | null, { expired = false } = {}) =>
  vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/session" && init?.method === "PUT")
      return new Response(
        JSON.stringify({ sessionStatus: "SESSION_UPDATED", userData: null, claims: role && claimsOf(role) })
      );
    if (url === "/api/session")
      return new Response(
        JSON.stringify({ authenticated: true, claims: role && !expired ? claimsOf(role) : null })
      );
    return new Response(JSON.stringify({ applications: [], hasDashboardAccess: false }));
  });

describe("Dashboard item of the menu, by role", () => {
  const dashboard = () => screen.queryByRole("link", { name: "Dashboard" });

  it("is hidden from an account that signed up as a patient", async () => {
    setStatusCookie(true);
    const fetchMock = serverSession(PATIENT);
    vi.stubGlobal("fetch", fetchMock);
    render(<Navbar />);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/session", expect.anything()));
    await openMenu();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    expect(dashboard()).not.toBeInTheDocument();
  });

  it("is hidden from a dentist whose application is not approved yet (still a USER)", async () => {
    setStatusCookie(true);
    const fetchMock = serverSession({ name: "USER", accessResources: [] });
    vi.stubGlobal("fetch", fetchMock);
    render(<Navbar />);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/session", expect.anything()));
    expect(dashboard()).not.toBeInTheDocument();
  });

  it.each([
    ["a doctor", DOCTOR],
    ["an admin", ADMIN],
    ["the GOD role", GOD],
  ])("is shown to %s", async (_label, role) => {
    setStatusCookie(true);
    vi.stubGlobal("fetch", serverSession(role));
    render(<Navbar />);
    await vi.waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    await openMenu();
    expect(await screen.findByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "href",
      "/dashboard"
    );
    // Dashboard comes after the account's pages and before Sign out.
    expect(menuItems()).toEqual(["Find a dentist", "My appointments", "Profile", "Dashboard"]);
  });

  it("asks for a renewal when the access token has expired, and follows the renewed role", async () => {
    setStatusCookie(true);
    vi.stubGlobal("fetch", serverSession(DOCTOR, { expired: true }));
    render(<Navbar />);
    await openMenu();
    expect(await screen.findByRole("link", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("is hidden when the server cannot be asked", async () => {
    setStatusCookie(true);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    render(<Navbar />);
    await openMenu();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    expect(dashboard()).not.toBeInTheDocument();
  });

  it("appears when the session is renewed with a new role (an approved application)", async () => {
    setStatusCookie(true);
    vi.stubGlobal("fetch", serverSession(PATIENT));
    render(<Navbar />);
    await vi.waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    await openMenu();
    expect(dashboard()).not.toBeInTheDocument();

    act(() => {
      window.dispatchEvent(
        new CustomEvent(SESSION_RENEWED_EVENT, { detail: { claims: claimsOf(DOCTOR) } })
      );
    });

    expect(await screen.findByRole("link", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("is never offered to a signed-out visitor", () => {
    render(<Navbar />);
    expect(dashboard()).not.toBeInTheDocument();
  });
});

describe("The name on a public page", () => {
  const sessionCalls = (fetchMock: ReturnType<typeof serverSession>) =>
    fetchMock.mock.calls.filter(([url]) => url === "/api/session");

  it("is the username the server knows, from the one session request that also decides the Dashboard item", async () => {
    setStatusCookie(true);
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/session" && init?.method === "GET")
        return new Response(
          JSON.stringify({
            authenticated: true,
            claims: { ...claimsOf(DOCTOR), username: "dr-ann" },
          })
        );
      return new Response(JSON.stringify({ applications: [], hasDashboardAccess: true }));
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<Navbar />);

    expect(await screen.findByRole("button", { name: "dr-ann" })).toBeInTheDocument();
    await openMenu();
    expect(await screen.findByText("ann@example.com")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    // One request, not one for the name and one for the dashboard.
    expect(sessionCalls(fetchMock)).toHaveLength(1);
    expect(fetchMock).not.toHaveBeenCalledWith("/api/session", expect.objectContaining({ method: "PUT" }));
  });

  it("stays a neutral label while the server does not know it (claims without a username)", async () => {
    setStatusCookie(true);
    const fetchMock = serverSession(PATIENT);
    vi.stubGlobal("fetch", fetchMock);

    render(<Navbar />);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/session", expect.anything()));

    expect(await screen.findByRole("button", { name: "Account" })).toBeInTheDocument();
  });

  it("follows a renewal that brings the username", async () => {
    setStatusCookie(true);
    vi.stubGlobal("fetch", serverSession(PATIENT));
    render(<Navbar />);
    expect(screen.getByRole("button", { name: "Account" })).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(
        new CustomEvent(SESSION_RENEWED_EVENT, {
          detail: { claims: { ...claimsOf(PATIENT), username: "ann" } },
        })
      );
    });

    expect(await screen.findByRole("button", { name: "ann" })).toBeInTheDocument();
  });

  it("is never a wrong name: a failed question keeps the neutral label", async () => {
    setStatusCookie(true);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    render(<Navbar />);
    expect(await screen.findByRole("button", { name: "Account" })).toBeInTheDocument();
  });

  it("makes no session request without a session", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<Navbar />);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("Menu item for the application page", () => {
  const answer = (body: unknown, status = 200) =>
    vi.fn(async (_url: string) => new Response(JSON.stringify(body), { status }));
  const application = { _id: "a1", status: "PENDING", roleGranted: false };

  it("shows My application to an account with an application and no dashboard access", async () => {
    setStatusCookie(true);
    const fetchMock = answer({ applications: [application], hasDashboardAccess: false });
    vi.stubGlobal("fetch", fetchMock);

    render(<Navbar />);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/application", expect.anything()));
    await openMenu();
    expect(await screen.findByRole("link", { name: "My application" })).toHaveAttribute(
      "href",
      "/application"
    );
    // After Profile, before Sign out.
    expect(menuItems()).toEqual(["Find a dentist", "My appointments", "Profile", "My application"]);
  });

  it("hides it from an account without an application (a patient)", async () => {
    setStatusCookie(true);
    const fetchMock = answer({ applications: [], hasDashboardAccess: false });
    vi.stubGlobal("fetch", fetchMock);

    render(<Navbar />);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByRole("link", { name: "My application" })).not.toBeInTheDocument();
  });

  it("hides it from an account with dashboard access", async () => {
    setStatusCookie(true);
    const fetchMock = answer({
      applications: [{ ...application, status: "APPROVED", roleGranted: true }],
      hasDashboardAccess: true,
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<Navbar />);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByRole("link", { name: "My application" })).not.toBeInTheDocument();
  });

  it("does not ask without a session, and hides it when the request fails", async () => {
    const fetchMock = answer({ message: "Sign in" }, 401);
    vi.stubGlobal("fetch", fetchMock);

    render(<Navbar />);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "My application" })).not.toBeInTheDocument();
  });
});
