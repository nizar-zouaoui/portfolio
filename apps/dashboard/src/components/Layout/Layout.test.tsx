import { Route, Routes } from "react-router";

import { PageHeader } from "@nizar-repo/ui";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "testing/render";
import { makeClaims } from "testing/token";
import { describe, expect, it, vi } from "vitest";

import Layout from ".";
import { AccountControls as UserIcon } from "./NavBar";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const Page = () => (
  <>
    <PageHeader
      title="Patients"
      description="All the patients"
      actions={<button>Page action</button>}
    />
    <p>page content</p>
  </>
);

const renderLayout = (auth = {}) =>
  renderWithProviders(
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Page />} />
      </Route>
    </Routes>,
    { auth },
  );

describe("Layout", () => {
  it("shows the confirm-your-address notice to a signed-in account whose address is not confirmed", () => {
    renderLayout({ claims: makeClaims({ emailConfirmed: false }) });
    expect(
      screen.getByRole("region", { name: "Confirm your email address" }),
    ).toBeInTheDocument();
    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("shows no such notice once the address is confirmed", () => {
    renderLayout({ claims: makeClaims({ emailConfirmed: true }) });
    expect(
      screen.queryByRole("region", { name: "Confirm your email address" }),
    ).not.toBeInTheDocument();
  });

  it("shows the navbar links and the page", () => {
    renderLayout();
    expect(screen.getByRole("link", { name: "About us" })).toHaveAttribute(
      "href",
      "/about-us",
    );
    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("shows the sidebar and the page to an account with clinic access", () => {
    renderLayout({ hasClinicAccess: true });
    expect(
      screen.getByRole("complementary", { name: "Clinic menu" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Patients" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acts" })).toBeInTheDocument();
    expect(screen.getByText("All the patients")).toBeInTheDocument();
  });

  it("shows no sidebar to an account without clinic access", () => {
    renderLayout({ isAuthenticated: true, hasClinicAccess: false });
    expect(
      screen.queryByRole("complementary", { name: "Clinic menu" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Patients" }),
    ).not.toBeInTheDocument();
  });

  it("opens the clinic menu as a drawer from the navbar and closes it with Escape", async () => {
    const user = userEvent.setup();
    renderLayout({ hasClinicAccess: true });
    const button = screen.getByRole("button", { name: "Open the menu" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-controls", "dashboard-sidebar");
    await user.click(button);
    const close = screen.getByRole("button", { name: "Close the menu" });
    expect(close).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Open the menu" })).toHaveFocus();
  });

  it("closes the drawer on a click outside it", async () => {
    const user = userEvent.setup();
    renderLayout({ hasClinicAccess: true });
    await user.click(screen.getByRole("button", { name: "Open the menu" }));
    await user.click(screen.getByTestId("sidebar-backdrop"));
    expect(
      screen.getByRole("button", { name: "Open the menu" }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("shows no sidebar to a signed-out visitor", () => {
    renderLayout({ isAuthenticated: false, hasClinicAccess: false });
    expect(
      screen.queryByRole("link", { name: "Acts" }),
    ).not.toBeInTheDocument();
  });
});

describe("Layout practice links", () => {
  const tokenWith = (name: string, entries: [string, string][]) =>
    makeClaims({
      userId: "u",
      email: "a@b.co",
      role: {
        name,
        accessResources: entries.map(([resource, accessPrivilege]) => ({
          resource,
          accessPrivilege,
        })),
      },
    });

  const practiceLinks = () =>
    ["Practice", "Public profile", "All practices"].filter((name) =>
      screen.queryByRole("link", { name }),
    );

  it("shows Practice, Public profile and All practices to GOD", () => {
    renderLayout({ claims: tokenWith("GOD", [["*", "*"]]) });
    expect(practiceLinks()).toEqual([
      "Practice",
      "Public profile",
      "All practices",
    ]);
    expect(screen.getByRole("link", { name: "Practice" })).toHaveAttribute(
      "href",
      "/practice",
    );
    expect(screen.getByRole("link", { name: "All practices" })).toHaveAttribute(
      "href",
      "/practices",
    );
    expect(
      screen.getByRole("link", { name: "Public profile" }),
    ).toHaveAttribute("href", "/public-profile");
  });

  it("labels the administrators' list All practices, never Practices next to Practice", () => {
    renderLayout({ claims: tokenWith("GOD", [["*", "*"]]) });
    expect(
      screen.queryByRole("link", { name: "Practices" }),
    ).not.toBeInTheDocument();
  });

  it("shows Practice and Public profile to a doctor (READ on PRACTICES, no READ_ALL)", () => {
    renderLayout({
      claims: tokenWith("DOCTOR", [
        ["PATIENTS", "READ_ALL"],
        ["PRACTICES", "READ"],
        ["PRACTICES", "WRITE"],
      ]),
    });
    expect(practiceLinks()).toEqual(["Practice", "Public profile"]);
  });

  it("shows only All practices to a role with READ_ALL but not READ on PRACTICES", () => {
    renderLayout({
      claims: tokenWith("AUDITOR", [
        ["PATIENTS", "READ_ALL"],
        ["PRACTICES", "READ_ALL"],
      ]),
    });
    expect(practiceLinks()).toEqual(["All practices"]);
  });

  it("shows neither to a role without PRACTICES access, but keeps the clinic links", () => {
    renderLayout({ claims: tokenWith("DOCTOR", [["PATIENTS", "READ_ALL"]]) });
    expect(practiceLinks()).toEqual([]);
    expect(screen.getByRole("link", { name: "Patients" })).toBeInTheDocument();
  });

  it("ignores a PRACTICES wildcard on a role that is not GOD", () => {
    renderLayout({
      claims: tokenWith("DOCTOR", [
        ["PATIENTS", "READ_ALL"],
        ["PRACTICES", "*"],
      ]),
    });
    expect(practiceLinks()).toEqual([]);
  });

  const applicationsLink = () =>
    screen.queryByRole("link", { name: "Applications" });

  it("shows Applications to GOD", () => {
    renderLayout({ claims: tokenWith("GOD", [["*", "*"]]) });
    expect(applicationsLink()).toHaveAttribute("href", "/applications");
  });

  it("shows Applications to a role with READ_ALL on DOCTOR_APPLICATIONS", () => {
    renderLayout({
      claims: tokenWith("REVIEWER", [
        ["PATIENTS", "READ_ALL"],
        ["DOCTOR_APPLICATIONS", "READ_ALL"],
      ]),
    });
    expect(applicationsLink()).toBeInTheDocument();
  });

  it("hides Applications from a doctor", () => {
    renderLayout({
      claims: tokenWith("DOCTOR", [
        ["PATIENTS", "READ_ALL"],
        ["PRACTICES", "READ"],
      ]),
    });
    expect(applicationsLink()).not.toBeInTheDocument();
  });
});

describe("PageHeader", () => {
  it("shows the page's one h1, the description and the main action", () => {
    renderWithProviders(<Page />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole("heading", { level: 1, name: "Patients" }),
    ).toBeInTheDocument();
    expect(screen.getByText("All the patients")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Page action" }),
    ).toBeInTheDocument();
  });
});

describe("UserIcon", () => {
  it("offers a Login link to a signed-out visitor", () => {
    renderWithProviders(<UserIcon />, { auth: { userData: null } });
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("shows the username and opens a menu with the email and Sign out", async () => {
    const logout = vi.fn();
    renderWithProviders(<UserIcon />, {
      auth: { logout, userData: { email: "a@b.co", username: "ann" } },
    });
    await userEvent.click(screen.getByRole("button", { name: /ann/ }));
    expect(screen.getByText("a@b.co")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(logout).toHaveBeenCalledOnce();
    expect(screen.queryByText("a@b.co")).not.toBeInTheDocument();
  });

  it("keeps the dashboard's menu free of page links: the email and Sign out only", async () => {
    renderWithProviders(<UserIcon />, {
      auth: { userData: { email: "a@b.co", username: "ann" } },
    });
    await userEvent.click(screen.getByRole("button", { name: /ann/ }));
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("names its button with the whole username (the ellipsis is drawn by CSS only)", () => {
    renderWithProviders(<UserIcon />, {
      auth: { userData: { email: "a@b.co", username: "averylongusername" } },
    });
    const button = screen.getByRole("button", { name: "averylongusername" });
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("closes the menu on Escape and gives the focus back to its button", async () => {
    renderWithProviders(<UserIcon />, {
      auth: { userData: { email: "a@b.co", username: "ann" } },
    });
    const button = screen.getByRole("button", { name: "ann" });
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("a@b.co")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("closes the menu on a click outside it", async () => {
    renderWithProviders(
      <>
        <p>outside</p>
        <UserIcon />
      </>,
      { auth: { userData: { email: "a@b.co", username: "ann" } } },
    );
    await userEvent.click(screen.getByRole("button", { name: "ann" }));
    await userEvent.click(screen.getByText("outside"));
    expect(screen.queryByText("a@b.co")).not.toBeInTheDocument();
  });
});

describe("Layout working hours links", () => {
  const tokenWith = (entries: [string, string][]) =>
    makeClaims({
      userId: "u",
      email: "a@b.co",
      role: {
        name: "DOCTOR",
        accessResources: entries.map(([resource, accessPrivilege]) => ({
          resource,
          accessPrivilege,
        })),
      },
    });
  const availabilityLinks = () =>
    ["Working hours", "Booking settings"].filter((name) =>
      screen.queryByRole("link", { name }),
    );

  it("shows Working hours and Booking settings with READ on AVAILABILITY", () => {
    renderLayout({
      claims: tokenWith([
        ["PATIENTS", "READ_ALL"],
        ["AVAILABILITY", "READ"],
      ]),
    });
    expect(availabilityLinks()).toEqual(["Working hours", "Booking settings"]);
    expect(screen.getByRole("link", { name: "Working hours" })).toHaveAttribute(
      "href",
      "/working-hours",
    );
    expect(
      screen.getByRole("link", { name: "Booking settings" }),
    ).toHaveAttribute("href", "/booking-settings");
  });

  it("shows neither without it (a doctor whose token predates the role migration)", () => {
    renderLayout({ claims: tokenWith([["PATIENTS", "READ_ALL"]]) });
    expect(availabilityLinks()).toEqual([]);
  });
});

describe("Layout online bookings link", () => {
  const tokenWith = (entries: [string, string][]) =>
    makeClaims({
      userId: "u",
      email: "a@b.co",
      role: {
        name: "DOCTOR",
        accessResources: entries.map(([resource, accessPrivilege]) => ({
          resource,
          accessPrivilege,
        })),
      },
    });

  it("shows Online bookings with READ on APPOINTMENTS", () => {
    renderLayout({
      claims: tokenWith([
        ["PATIENTS", "READ_ALL"],
        ["APPOINTMENTS", "READ"],
      ]),
    });
    expect(
      screen.getByRole("link", { name: "Online bookings" }),
    ).toHaveAttribute("href", "/online-bookings");
  });

  it("hides it without that privilege", () => {
    renderLayout({ claims: tokenWith([["PATIENTS", "READ_ALL"]]) });
    expect(
      screen.queryByRole("link", { name: "Online bookings" }),
    ).not.toBeInTheDocument();
  });
});
