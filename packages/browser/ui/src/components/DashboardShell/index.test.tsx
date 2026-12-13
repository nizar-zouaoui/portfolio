import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import DashboardShell from "./index";
import { sidebarGroups } from "../Sidebar";

const groups = sidebarGroups({
  hrefs: {
    home: "#home",
    patients: "#patients",
    acts: "#acts",
    onlineBookings: "#bookings",
    calendar: "#calendar",
    practice: "#practice",
    publicProfile: "#profile",
    workingHours: "#hours",
    bookingSettings: "#settings",
    allPractices: "#practices",
    applications: "#applications",
  },
  canReadAppointments: true,
  canManagePractice: true,
  isAdministrator: false,
  current: "patients",
});
const topBar = {
  user: { name: "Amira Ben Salah", roleName: "Dentist", patientSiteHref: "/", onSignOut: vi.fn() },
  breadcrumb: [{ label: "Clinic" }, { label: "Patients" }],
};

describe("DashboardShell", () => {
  it("collapses the sidebar to the rail from the top bar's toggle, and back", async () => {
    render(
      <DashboardShell form="desktop" sidebar={{ groups }} topBar={topBar}>
        <h1>Patients</h1>
      </DashboardShell>,
    );
    expect(screen.getByRole("complementary")).not.toHaveClass("dn-sidebar--rail");
    await userEvent.click(screen.getByRole("button", { name: "Collapse the menu" }));
    expect(screen.getByRole("complementary")).toHaveClass("dn-sidebar--rail");
    await userEvent.click(screen.getByRole("button", { name: "Expand the menu" }));
    expect(screen.getByRole("complementary")).not.toHaveClass("dn-sidebar--rail");
    expect(within(screen.getByRole("main")).getByRole("heading", { name: "Patients" })).toBeInTheDocument();
  });

  it("keeps the sidebar and the bar while the page loads: the Loader is the main's only child", () => {
    render(
      <DashboardShell form="desktop" sidebar={{ groups }} topBar={topBar} loading>
        <h1>Patients</h1>
      </DashboardShell>,
    );
    const main = screen.getByRole("main");
    expect(main.children).toHaveLength(1);
    expect(within(main).getByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByRole("heading", { name: "Patients" })).toBeNull();
    expect(screen.getByRole("complementary")).toBeInTheDocument();
  });

  it("without clinic access has no sidebar, no toggle and no menu button", () => {
    render(<DashboardShell topBar={topBar} />);
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.queryByRole("button", { name: "Collapse the menu" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Open the menu" })).toBeNull();
  });

  it("on a phone opens the drawer from the menu button and closes it on Escape, focus back on the button", async () => {
    render(<DashboardShell form="phone" sidebar={{ groups }} topBar={topBar} />);
    expect(screen.queryByRole("complementary")).toBeNull();
    const menu = screen.getByRole("button", { name: "Open the menu" });
    await userEvent.click(menu);
    expect(screen.getByRole("complementary", { name: "Clinic menu" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(menu).toHaveFocus();
  });

  it("closes the drawer when the route changes", async () => {
    const { rerender } = render(<DashboardShell form="phone" sidebar={{ groups }} topBar={topBar} routeKey="/patients" />);
    await userEvent.click(screen.getByRole("button", { name: "Open the menu" }));
    expect(screen.getByRole("complementary")).toBeInTheDocument();
    rerender(<DashboardShell form="phone" sidebar={{ groups }} topBar={topBar} routeKey="/acts" />);
    expect(screen.queryByRole("complementary")).toBeNull();
  });
});

describe("DashboardShell notice", () => {
  it("puts the notice bar between the top bar and main", () => {
    const { container } = render(
      <DashboardShell form="desktop" topBar={topBar} notice={<section aria-label="Notice">Bar</section>}>
        <h1>Home</h1>
      </DashboardShell>,
    );
    const body = container.querySelector(".dn-dashboard-shell__body");
    const children = [...(body?.children ?? [])].map((child) => child.tagName.toLowerCase());
    expect(children).toEqual(["header", "section", "main"]);
    expect(screen.getByRole("region", { name: "Notice" })).toHaveTextContent("Bar");
  });
});
