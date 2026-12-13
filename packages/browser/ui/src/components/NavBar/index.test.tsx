import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import NavBar, { navBarLinks } from "./index";
import { accountMenuItems } from "../AccountMenu";

const links = (signedIn: boolean, current?: string) =>
  navBarLinks({ home: "/", findDentist: "/search", aboutUs: "#about", signedIn, current });
const account = (onSignOut = vi.fn()) => ({
  name: "Nadia Ferchichi",
  email: "nadia.ferchichi@example.test",
  items: accountMenuItems({ findDentist: "/search", myAppointments: "/appointments", profile: "/profile", dashboard: "/dashboard" }),
  onSignOut,
});

describe("navBarLinks", () => {
  it("drops Find a dentist once signed in (it moves into the account menu)", () => {
    expect(links(false).map((link) => link.label)).toEqual(["Home", "Find a dentist", "About us"]);
    expect(links(true, "aboutUs").map((link) => [link.label, link.current ?? false])).toEqual([
      ["Home", false],
      ["About us", true],
    ]);
  });
});

describe("NavBar, desktop", () => {
  it("signed out: the links in the Main navigation, the theme switch and Sign in", () => {
    render(<NavBar form="desktop" links={links(false, "home")} signInHref="/login" theme={{ value: "light" }} />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("group", { name: "Colour theme" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });

  it("signed in: the account menu instead of Sign in", async () => {
    render(<NavBar form="desktop" links={links(true)} account={account()} />);
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    const trigger = screen.getByRole("button", { name: "Nadia Ferchichi" });
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("puts the notice (the warning bar) after the bar", () => {
    const { container } = render(
      <NavBar form="desktop" links={links(false)} notice={<div role="alert">Please confirm your email address.</div>} />,
    );
    expect(container.firstElementChild?.tagName).toBe("HEADER");
    expect(container.lastElementChild).toHaveAttribute("role", "alert");
  });
});

describe("NavBar, phone", () => {
  const toggle = (name: string) => screen.getByRole("button", { name });

  it("opens the sheet from the menu button, moves the focus in and locks the page", async () => {
    render(<NavBar form="phone" links={links(false, "home")} theme={{ value: "light" }} />);
    const button = toggle("Open the menu");
    expect(button).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(button);
    expect(toggle("Close the menu")).toHaveAttribute("aria-expanded", "true");
    expect(button.closest("header")).toHaveClass("is-open");
    expect(document.body.style.overflow).toBe("hidden");
    expect(screen.getByRole("link", { name: "Dentini, home" })).toHaveFocus();
  });

  it("keeps Tab inside the bar while open", async () => {
    render(<NavBar form="phone" links={links(false)} signInHref="/login" theme={{ value: "light" }} />);
    await userEvent.click(toggle("Open the menu"));
    const signIn = screen.getByRole("link", { name: "Sign in" });
    signIn.focus();
    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Dentini, home" })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(signIn).toHaveFocus();
  });

  it("closes on Escape with the focus back on the menu button, and unlocks the page", async () => {
    render(<NavBar form="phone" links={links(false)} />);
    await userEvent.click(toggle("Open the menu"));
    await userEvent.keyboard("{Escape}");
    expect(toggle("Open the menu")).toHaveAttribute("aria-expanded", "false");
    expect(toggle("Open the menu")).toHaveFocus();
    expect(document.body.style.overflow).toBe("");
  });

  it("closes when a link is followed", async () => {
    render(<NavBar form="phone" links={links(false)} />);
    await userEvent.click(toggle("Open the menu"));
    await userEvent.click(screen.getByRole("link", { name: "About us" }));
    expect(toggle("Open the menu")).toHaveAttribute("aria-expanded", "false");
  });

  it("signed in: the account first (Dashboard marked as leaving), then the site, Theme and Sign out", async () => {
    const onSignOut = vi.fn();
    render(<NavBar form="phone" links={links(true)} account={account(onSignOut)} theme={{ value: "light" }} />);
    await userEvent.click(toggle("Open the menu"));
    const labels = screen.getAllByRole("link").map((link) => link.textContent);
    expect(labels).toEqual(["Dentini", "Find a dentist", "My appointments", "Profile", "Dashboard", "Home", "About us"]);
    expect(screen.getByRole("group", { name: "Colour theme" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
    expect(toggle("Open the menu")).toHaveAttribute("aria-expanded", "false");
  });
});

describe("NavBar, responsive", () => {
  it("renders the desktop bar hidden under 600px and the phone bar hidden from 600px", () => {
    const { container } = render(<NavBar links={links(false)} />);
    const headers = container.querySelectorAll("header");
    expect(headers[0]).toHaveClass("dn-navbar", "max-desktop:hidden");
    expect(headers[1]).toHaveClass("dn-navbar--phone", "desktop:hidden");
  });
});
