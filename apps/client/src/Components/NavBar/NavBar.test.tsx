import { type ReactNode, useEffect } from "react";

import { ToastProvider } from "@nizar-repo/toast/Context/ToastContext";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthContext } from "Contexts/AuthContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SESSION_RENEWED_EVENT } from "helpers/sessionFetch";

import SiteShell from ".";
import AuthBridge, { type AuthValue } from "./AuthBridge";

const nav = vi.hoisted(() => ({ pathname: "/", push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push }),
}));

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

/** A public page: the shell with no AuthProvider. */
const renderPublic = (page: ReactNode = <p>page</p>) => render(<SiteShell>{page}</SiteShell>);

/** An account page: the AuthProvider inside main hands its value up through the bridge. */
const renderAccountPage = (value: AuthValue, page: ReactNode = <p>page</p>) =>
  render(
    <SiteShell warningBar>
      <AuthContext.Provider value={value}>
        <AuthBridge />
        {page}
      </AuthContext.Provider>
    </SiteShell>
  );

/* The jsdom page has both forms of the bar (CSS shows one by width). */
const desktopBar = () => within(screen.getByRole("navigation", { name: "Main" }));
const phoneBar = () => within(screen.getAllByRole("banner")[1]);
const trigger = () => desktopBar().getByRole("button", { expanded: false });
const openMenu = () => userEvent.click(trigger());
/** The account panel: rendered with the trigger, shown by CSS while open. */
const panel = () => within(desktopBar().getByText("Sign out").closest(".dn-account-menu") as HTMLElement);
const panelRows = () => panel().getAllByRole("link").map((link) => link.textContent);
const barLinks = () =>
  within(desktopBar().getAllByRole("list")[0])
    .getAllByRole("link")
    .map((link) => link.textContent);
const footer = () => within(screen.getByRole("contentinfo"));
const footerColumn = (name: string) => within(footer().getByRole("navigation", { name }));
const footerLinks = (name: string) =>
  footerColumn(name)
    .getAllByRole("link")
    .map((link) => link.textContent);

beforeEach(() => {
  nav.pathname = "/";
  nav.push.mockReset();
});

afterEach(() => {
  setStatusCookie(false);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("The frame", () => {
  it("puts the page in main, between the bars and the footer", () => {
    renderPublic(<h1>Welcome</h1>);
    expect(within(screen.getByRole("main")).getByRole("heading", { name: "Welcome" })).toBeInTheDocument();
    expect(screen.getAllByRole("banner")).toHaveLength(2);
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("links the brand to the home page", () => {
    renderPublic();
    expect(desktopBar().getByRole("link", { name: "Dentini, home" })).toHaveAttribute("href", "/");
    expect(phoneBar().getByRole("link", { name: "Dentini, home" })).toHaveAttribute("href", "/");
  });

  it("has the three-way theme switch in the bar", () => {
    renderPublic();
    const group = desktopBar().getByRole("group", { name: "Colour theme" });
    expect(within(group).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
      "Light",
      "Dark",
      "System",
    ]);
  });

  it("mounts the toasts once, for every page", async () => {
    const Toaster = () => {
      const { toast } = useToastContext();
      useEffect(() => toast({ type: "success", message: "Profile saved" }), [toast]);
      return null;
    };
    render(
      <ToastProvider>
        <SiteShell>
          <Toaster />
        </SiteShell>
      </ToastProvider>
    );
    expect(await screen.findAllByText("Profile saved")).toHaveLength(1);
  });
});

describe("Signed out", () => {
  it("offers Home, Find a dentist, About us and Sign in", () => {
    renderPublic();
    expect(barLinks()).toEqual(["Home", "Find a dentist", "About us"]);
    expect(desktopBar().getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(desktopBar().queryByRole("button", { expanded: false })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "My appointments", current: "page" })).not.toBeInTheDocument();
  });

  it("makes no session request", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderPublic();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("notices a session that starts after the page loaded", () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    renderPublic();
    expect(desktopBar().getByRole("link", { name: "Sign in" })).toBeInTheDocument();
    setStatusCookie(true);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(desktopBar().getByRole("button", { name: "Account" })).toBeInTheDocument();
    expect(desktopBar().queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
  });
});

describe("The phone bar and its sheet", () => {
  it("opens and closes the sheet from the menu button", async () => {
    renderPublic();
    const toggle = phoneBar().getByRole("button", { name: "Open the menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    expect(toggle).toHaveAccessibleName("Close the menu");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Escape}");
    expect(toggle).toHaveAccessibleName("Open the menu");
    expect(toggle).toHaveFocus();
  });

  it("holds the links, the theme and Sign in, signed out", () => {
    renderPublic();
    const links = phoneBar()
      .getAllByRole("link")
      .map((link) => link.textContent);
    expect(links).toEqual(["Dentini", "Home", "Find a dentist", "About us", "Sign in"]);
    expect(phoneBar().getByText("Theme")).toBeInTheDocument();
    expect(phoneBar().getByRole("group", { name: "Colour theme" })).toBeInTheDocument();
  });

  it("holds the account, its rows, the links, the theme and Sign out, signed in", () => {
    renderAccountPage(signedInValue());
    expect(phoneBar().getByText("ann")).toBeInTheDocument();
    expect(phoneBar().getByText("ann@example.com")).toBeInTheDocument();
    const links = phoneBar()
      .getAllByRole("link")
      .map((link) => link.textContent);
    expect(links).toEqual(["Dentini", "Find a dentist", "My appointments", "Profile", "Home", "About us"]);
    expect(phoneBar().getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("signs out from the sheet", async () => {
    const logout = vi.fn();
    renderAccountPage(signedInValue({ logout }));
    await userEvent.click(phoneBar().getByRole("button", { name: "Open the menu" }));
    await userEvent.click(phoneBar().getByRole("button", { name: "Sign out" }));
    expect(logout).toHaveBeenCalledOnce();
  });
});

describe("The current page", () => {
  it.each([
    ["/", "Home"],
    ["/doctors", "Find a dentist"],
    ["/doctors/amira-ben-salah", "Find a dentist"],
    ["/about-us", "About us"],
  ])("is marked in the bar and the sheet on %s", (pathname, name) => {
    nav.pathname = pathname;
    renderPublic();
    expect(desktopBar().getByRole("link", { current: "page" })).toHaveTextContent(name);
    expect(phoneBar().getByRole("link", { current: "page" })).toHaveTextContent(name);
  });

  it("is not marked on a page that is not in the bar", () => {
    nav.pathname = "/login";
    renderPublic();
    expect(screen.queryByRole("link", { current: "page" })).not.toBeInTheDocument();
  });

  it.each([
    ["/appointments", "My appointments"],
    ["/profile", "Profile"],
    ["/doctors", "Find a dentist"],
  ])("is marked in the account menu and the sheet on %s, signed in", (pathname, name) => {
    nav.pathname = pathname;
    renderAccountPage(signedInValue());
    expect(panel().getByRole("link", { current: "page" })).toHaveTextContent(name);
    expect(phoneBar().getByRole("link", { current: "page" })).toHaveTextContent(name);
    // Signed in, the bar's links are Home and About us: neither is current here.
    expect(within(desktopBar().getAllByRole("list")[0]).queryByRole("link", { current: "page" })).toBeNull();
  });
});

describe("The account menu on a public page (no AuthProvider)", () => {
  beforeEach(() => setStatusCookie(true));

  it("replaces Sign in with the account button, named Account until the name is known", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    renderPublic();
    expect(desktopBar().getByRole("button", { name: "Account" })).toHaveAttribute("aria-expanded", "false");
    expect(desktopBar().queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(barLinks()).toEqual(["Home", "About us"]);
    await openMenu();
    expect(desktopBar().getByRole("button", { name: "Account" })).toHaveAttribute("aria-expanded", "true");
    expect(panelRows()).toEqual(["Find a dentist", "My appointments", "Profile"]);
    expect(panel().getByRole("link", { name: "My appointments" })).toHaveAttribute("href", "/appointments");
    expect(panel().getByRole("link", { name: "Profile" })).toHaveAttribute("href", "/profile");
    expect(panel().getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("closes on Escape, with the focus back on the button", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    renderPublic();
    await openMenu();
    await userEvent.keyboard("{Escape}");
    expect(desktopBar().getByRole("button", { name: "Account" })).toHaveAttribute("aria-expanded", "false");
    expect(desktopBar().getByRole("button", { name: "Account" })).toHaveFocus();
  });

  it("signs out, goes to the landing page and offers Sign in again", async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url === "/api/application")
        return new Response(JSON.stringify({ applications: [], hasDashboardAccess: false }));
      if (url === "/api/session" && _init?.method === "DELETE") setStatusCookie(false);
      return new Response(JSON.stringify({ success: true }));
    });
    vi.stubGlobal("fetch", fetchMock);
    nav.pathname = "/doctors";
    renderPublic();

    await openMenu();
    await userEvent.click(panel().getByRole("button", { name: "Sign out" }));

    expect(
      fetchMock.mock.calls.filter(([url, init]) => url === "/api/session" && init?.method === "DELETE")
    ).toHaveLength(1);
    expect(nav.push).toHaveBeenCalledWith("/");
    expect(await desktopBar().findByRole("link", { name: "Sign in" })).toBeInTheDocument();
    expect(desktopBar().queryByRole("button", { name: "Account" })).not.toBeInTheDocument();
  });

  it("keeps the signed-in controls when the sign-out request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      })
    );
    renderPublic();
    await openMenu();
    await userEvent.click(panel().getByRole("button", { name: "Sign out" }));
    expect(nav.push).not.toHaveBeenCalled();
    expect(desktopBar().queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(trigger()).toBeEnabled();
  });
});

describe("The account menu inside the AuthProvider (account pages)", () => {
  it("shows the username and email of the signed-in user", async () => {
    renderAccountPage(signedInValue());
    expect(await desktopBar().findByRole("button", { name: "ann" })).toBeInTheDocument();
    await openMenu();
    expect(panel().getByText("ann@example.com")).toBeInTheDocument();
  });

  it("signs out through the AuthProvider (which goes to the landing page)", async () => {
    const logout = vi.fn();
    renderAccountPage(signedInValue({ logout }));
    await openMenu();
    await userEvent.click(panel().getByRole("button", { name: "Sign out" }));
    expect(logout).toHaveBeenCalledOnce();
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("offers Sign in when nobody is signed in", () => {
    renderAccountPage(signedInValue({ userData: null, isAuthenticated: false }));
    expect(desktopBar().getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  it("forgets the session when the AuthProvider goes away", () => {
    const { rerender } = renderAccountPage(signedInValue());
    expect(desktopBar().getByRole("button", { name: "ann" })).toBeInTheDocument();
    rerender(<SiteShell warningBar>{null}</SiteShell>);
    expect(desktopBar().getByRole("link", { name: "Sign in" })).toBeInTheDocument();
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

/** The server: GET /api/session answers these claims; /api/application this application list. */
const server = (role: Role | null, { expired = false, applications = [] as unknown[] } = {}) =>
  vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/session" && init?.method === "PUT")
      return new Response(
        JSON.stringify({ sessionStatus: "SESSION_UPDATED", userData: null, claims: role && claimsOf(role) })
      );
    if (url === "/api/session")
      return new Response(JSON.stringify({ authenticated: true, claims: role && !expired ? claimsOf(role) : null }));
    return new Response(JSON.stringify({ applications, hasDashboardAccess: false }));
  });

const application = { _id: "a1", status: "PENDING", roleGranted: false };

describe("The account menu and the footer, by kind of user", () => {
  beforeEach(() => setStatusCookie(true));

  it("a patient: the three rows; the footer offers Apply as a dentist", async () => {
    vi.stubGlobal("fetch", server(PATIENT));
    renderPublic();
    expect(await footer().findByRole("link", { name: "Apply as a dentist" })).toHaveAttribute(
      "href",
      "/application"
    );
    expect(panelRows()).toEqual(["Find a dentist", "My appointments", "Profile"]);
    expect(footerLinks("For patients")).toEqual(["Find a dentist", "My appointments"]);
    expect(footerColumn("For patients").getByRole("link", { name: "My appointments" })).toHaveAttribute(
      "href",
      "/appointments"
    );
    expect(footerLinks("Dentini")).toEqual(["About us"]);
  });

  it("an applicant: My application in the menu and in the footer", async () => {
    vi.stubGlobal("fetch", server(PATIENT, { applications: [application] }));
    renderPublic();
    expect(await panel().findByRole("link", { name: "My application" })).toHaveAttribute("href", "/application");
    expect(panelRows()).toEqual(["Find a dentist", "My appointments", "Profile", "My application"]);
    expect(footerLinks("For dentists")).toEqual(["My application"]);
  });

  it.each([
    ["a dentist", DOCTOR],
    ["an administrator", ADMIN],
    ["the GOD role", GOD],
  ])("%s: Dashboard, leaving the site, in the menu; Go to the dashboard in the footer", async (_label, role) => {
    vi.stubGlobal("fetch", server(role));
    renderPublic();
    const dashboard = await panel().findByRole("link", { name: "Dashboard" });
    expect(dashboard).toHaveAttribute("href", "/dashboard");
    expect(panelRows()).toEqual(["Find a dentist", "My appointments", "Profile", "Dashboard"]);
    expect(footerLinks("For dentists")).toEqual(["Go to the dashboard"]);
    expect(phoneBar().getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/dashboard");
  });

  it("a signed-in account whose role is not known yet: no Dashboard, no dentists' column", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    renderPublic();
    expect(panelRows()).toEqual(["Find a dentist", "My appointments", "Profile"]);
    expect(footer().queryByRole("navigation", { name: "For dentists" })).not.toBeInTheDocument();
    expect(footerLinks("Dentini")).toEqual(["About us"]);
  });

  it("a signed-in account the server cannot be asked about: no Dashboard", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchMock);
    renderPublic();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(panel().queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("follows an expired access token's renewal", async () => {
    vi.stubGlobal("fetch", server(DOCTOR, { expired: true }));
    renderPublic();
    expect(await panel().findByRole("link", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("adds Dashboard when the session is renewed with a new role (an approved application)", async () => {
    vi.stubGlobal("fetch", server(PATIENT));
    renderPublic();
    await footer().findByRole("link", { name: "Apply as a dentist" });
    act(() => {
      window.dispatchEvent(new CustomEvent(SESSION_RENEWED_EVENT, { detail: { claims: claimsOf(DOCTOR) } }));
    });
    expect(await panel().findByRole("link", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("takes the name and email from the one session request that also decides the Dashboard row", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/session" && init?.method === "GET")
        return new Response(
          JSON.stringify({ authenticated: true, claims: { ...claimsOf(DOCTOR), username: "dr-ann" } })
        );
      return new Response(JSON.stringify({ applications: [], hasDashboardAccess: true }));
    });
    vi.stubGlobal("fetch", fetchMock);
    renderPublic();
    expect(await desktopBar().findByRole("button", { name: "dr-ann" })).toBeInTheDocument();
    expect(panel().getByText("ann@example.com")).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([url]) => url === "/api/session")).toHaveLength(1);
  });

  it("keeps the neutral name while the server does not know it, and follows a renewal that brings it", async () => {
    vi.stubGlobal("fetch", server(PATIENT));
    renderPublic();
    expect(desktopBar().getByRole("button", { name: "Account" })).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SESSION_RENEWED_EVENT, { detail: { claims: { ...claimsOf(PATIENT), username: "ann" } } })
      );
    });
    expect(await desktopBar().findByRole("button", { name: "ann" })).toBeInTheDocument();
  });
});

describe("The footer, signed out", () => {
  it("has the design system's three columns", () => {
    renderPublic();
    expect(footerLinks("For patients")).toEqual(["Find a dentist", "My appointments"]);
    expect(footerLinks("For dentists")).toEqual(["Sign up as a dentist", "Go to the dashboard"]);
    expect(footerLinks("Dentini")).toEqual(["About us", "Sign in"]);
    expect(footer().getByText(/Dental clinic management/)).toBeInTheDocument();
  });

  it("sends My appointments to sign in first, and links the other pages", () => {
    renderPublic();
    expect(footerColumn("For patients").getByRole("link", { name: "My appointments" })).toHaveAttribute(
      "href",
      "/login?next=%2Fappointments"
    );
    expect(footerColumn("For patients").getByRole("link", { name: "Find a dentist" })).toHaveAttribute("href", "/doctors");
    expect(footerColumn("For dentists").getByRole("link", { name: "Sign up as a dentist" })).toHaveAttribute(
      "href",
      "/sign-up"
    );
    expect(footerColumn("For dentists").getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute(
      "href",
      "/dashboard"
    );
    expect(footerColumn("Dentini").getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });
});

describe("The warning bar", () => {
  const unconfirmed = () =>
    signedInValue({ claims: { ...claimsOf(PATIENT), emailConfirmed: false } });

  it("shows on an account page while the address is not confirmed, between the bar and main", () => {
    renderAccountPage(unconfirmed());
    const bar = screen.getByRole("region", { name: "Confirm your email address" });
    expect(bar).toHaveTextContent("Please confirm your email address.");
    expect(bar).toHaveTextContent(
      "We sent a link to ann@example.com. Until you open it, you cannot book online, have your account linked to your patient record, or apply as a dentist."
    );
    expect(within(bar).getByRole("button", { name: "Send the link again" })).toBeInTheDocument();
    expect(screen.getByRole("main")).not.toContainElement(bar);
  });

  it("does not show once the address is confirmed", () => {
    renderAccountPage(signedInValue({ claims: claimsOf(PATIENT) }));
    expect(screen.queryByRole("region", { name: "Confirm your email address" })).not.toBeInTheDocument();
  });

  it("does not show on the public pages", () => {
    render(
      <SiteShell>
        <AuthContext.Provider value={unconfirmed()}>
          <AuthBridge />
        </AuthContext.Provider>
      </SiteShell>
    );
    expect(screen.queryByRole("region", { name: "Confirm your email address" })).not.toBeInTheDocument();
  });

  it("does not show on the confirmation page itself", () => {
    nav.pathname = "/confirm-email";
    renderAccountPage(unconfirmed());
    expect(screen.queryByRole("region", { name: "Confirm your email address" })).not.toBeInTheDocument();
  });
});
