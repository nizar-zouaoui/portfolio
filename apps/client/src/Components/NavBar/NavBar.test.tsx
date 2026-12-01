import type { ReactNode } from "react";

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthContext } from "Contexts/AuthContext";
import { afterEach, describe, expect, it, vi } from "vitest";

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

afterEach(() => {
  setStatusCookie(false);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Navbar on a public page (no AuthProvider)", () => {
  it("offers Login to a visitor without a session", () => {
    render(<Navbar />);
    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute(
      "href",
      "/login"
    );
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("offers Dashboard instead of Login to a signed-in visitor", () => {
    setStatusCookie(true);
    render(<Navbar />);
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "href",
      "/dashboard"
    );
    expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument();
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

    await userEvent.click(screen.getByRole("button", { name: "Logout" }));

    expect(fetchMock.mock.calls.filter(([url]) => url === "/api/session")).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/session",
      expect.objectContaining({ method: "DELETE" })
    );
    // At once, not at the next five-second check of the cookie.
    expect(await screen.findByRole("link", { name: "Login" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Logout" })).not.toBeInTheDocument();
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

    await userEvent.click(screen.getByRole("button", { name: "Logout" }));

    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Logout" })).toBeEnabled();
    expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument();
  });

  it("offers no Logout to a visitor without a session", () => {
    render(<Navbar />);
    expect(screen.queryByRole("button", { name: "Logout" })).not.toBeInTheDocument();
  });

  it("notices a session that starts after the page loaded", () => {
    vi.useFakeTimers();
    render(<Navbar />);
    expect(screen.getByRole("link", { name: "Login" })).toBeInTheDocument();
    setStatusCookie(true);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("still links to the home page and the about page", () => {
    render(<Navbar />);
    expect(screen.getAllByRole("link", { name: "About Us" })[0]).toHaveAttribute(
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

  it("links a signed-in account to My appointments and Profile, and nobody else", () => {
    render(<Navbar />);
    expect(screen.queryByRole("link", { name: "My appointments" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Profile" })).not.toBeInTheDocument();
  });

  it("shows My appointments and Profile once signed in", () => {
    setStatusCookie(true);
    render(<Navbar />);
    for (const link of screen.getAllByRole("link", { name: "My appointments" }))
      expect(link).toHaveAttribute("href", "/appointments");
    for (const link of screen.getAllByRole("link", { name: "Profile" }))
      expect(link).toHaveAttribute("href", "/profile");
    expect(screen.getAllByRole("link", { name: "My appointments" }).length).toBeGreaterThan(0);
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
    expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument();
  });

  it("prefers the user menu to the Dashboard link", () => {
    setStatusCookie(true);
    render(withAuth(signedInValue(), <Navbar />));
    expect(screen.getByRole("button", { name: /ann/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("opens a menu with the email and logs out", async () => {
    const logout = vi.fn();
    render(withAuth(signedInValue({ logout }), <Navbar />));
    await userEvent.click(screen.getByRole("button", { name: /ann/ }));
    expect(screen.getByText("ann@example.com")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Logout" }));
    expect(logout).toHaveBeenCalledOnce();
    expect(screen.queryByText("ann@example.com")).not.toBeInTheDocument();
  });

  it("shortens a long username", () => {
    render(
      withAuth(
        signedInValue({
          userData: { email: "a@b.co", username: "averylongusername" },
        }),
        <Navbar />
      )
    );
    expect(screen.getByRole("button", { name: "ave..." })).toBeInTheDocument();
  });

  it("offers Login when nobody is signed in", () => {
    render(withAuth(signedInValue({ userData: null, isAuthenticated: false }), <Navbar />));
    expect(screen.getByRole("link", { name: "Login" })).toBeInTheDocument();
  });
});

describe("Navbar link to the application page", () => {
  const answer = (body: unknown, status = 200) =>
    vi.fn(async (_url: string) => new Response(JSON.stringify(body), { status }));
  const application = { _id: "a1", status: "PENDING", roleGranted: false };

  it("shows My application to an account with an application and no dashboard access", async () => {
    setStatusCookie(true);
    const fetchMock = answer({ applications: [application], hasDashboardAccess: false });
    vi.stubGlobal("fetch", fetchMock);

    render(<Navbar />);

    const links = await screen.findAllByRole("link", { name: "My application" });
    expect(links[0]).toHaveAttribute("href", "/application");
    expect(fetchMock).toHaveBeenCalledWith("/api/application", expect.anything());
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
