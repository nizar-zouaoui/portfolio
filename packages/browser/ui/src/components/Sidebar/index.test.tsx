import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import Sidebar, { SidebarDrawer, sidebarGroups, type SidebarHrefs } from "./index";

const hrefs: SidebarHrefs = {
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
};
const groups = (rights: { canReadAppointments?: boolean; canManagePractice?: boolean; isAdministrator?: boolean } = {}) =>
  sidebarGroups({
    hrefs,
    canReadAppointments: rights.canReadAppointments ?? true,
    canManagePractice: rights.canManagePractice ?? true,
    isAdministrator: rights.isAdministrator ?? true,
    waitingBookings: 3,
    current: "patients",
  });

describe("sidebarGroups", () => {
  it("gives the eleven items in three groups, in the code's order", () => {
    expect(groups().map((group) => [group.title, group.items.map((item) => item.label)])).toEqual([
      ["Clinic", ["Home", "Patients", "Acts", "Online bookings", "Calendar"]],
      ["Practice", ["Practice", "Public profile", "Working hours", "Booking settings"]],
      ["Administration", ["All practices", "Applications"]],
    ]);
  });

  it("leaves out what the account may not see, and a group left empty", () => {
    const assistant = groups({ canReadAppointments: false, canManagePractice: false, isAdministrator: false });
    expect(assistant.map((group) => group.title)).toEqual(["Clinic"]);
    expect(assistant[0].items.map((item) => item.label)).toEqual(["Home", "Patients", "Acts"]);
  });
});

describe("Sidebar", () => {
  it("is the Clinic menu: each group a list named by its title, the current page marked", () => {
    render(<Sidebar groups={groups()} practice={{ name: "Clinique Dentaire du Lac", place: "Tunis · Africa/Tunis" }} />);
    const aside = screen.getByRole("complementary", { name: "Clinic menu" });
    const nav = within(aside).getByRole("navigation", { name: "Dashboard" });
    expect(within(nav).getByRole("list", { name: "Practice" })).toBeInTheDocument();
    const current = within(nav).getByRole("link", { name: "Patients" });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveClass("is-current");
    expect(within(nav).getByLabelText("3 new")).toHaveTextContent("3");
    expect(within(aside).getByText("Clinique Dentaire du Lac")).toBeInTheDocument();
  });

  it("shows no count pill at 0", () => {
    const quiet = sidebarGroups({ hrefs, canReadAppointments: true, canManagePractice: false, isAdministrator: false, waitingBookings: 0 });
    render(<Sidebar groups={quiet} />);
    expect(screen.queryByLabelText("0 new")).toBeNull();
  });

  it("as the rail keeps every name and shows it in a tooltip on hover and focus", async () => {
    render(<Sidebar groups={groups()} rail />);
    expect(screen.getByRole("complementary")).toHaveClass("dn-sidebar--rail");
    expect(screen.queryByRole("tooltip")).toBeNull();
    const acts = screen.getByRole("link", { name: "Acts" });
    await userEvent.hover(acts);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Acts");
    await userEvent.unhover(acts);
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.focus(screen.getByRole("link", { name: "Calendar" }));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Calendar");
  });
});

describe("SidebarDrawer", () => {
  const drawer = (onClose = vi.fn(), open = true) =>
    render(
      <div>
        <button type="button">Open the menu</button>
        <SidebarDrawer open={open} onClose={onClose}>
          <Sidebar groups={groups()} homeHref="#home" />
        </SidebarDrawer>
      </div>,
    );

  it("is not there while closed", () => {
    drawer(vi.fn(), false);
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  it("takes the focus, keeps Tab inside and locks the page", async () => {
    drawer();
    expect(screen.getByRole("link", { name: "Dentini, home" })).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");
    screen.getByRole("button", { name: "Close the menu" }).focus();
    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Dentini, home" })).toHaveFocus();
  });

  it("closes on Escape, on the scrim, on its close button and when a link is followed", async () => {
    const onClose = vi.fn();
    const { container } = drawer(onClose);
    await userEvent.keyboard("{Escape}");
    const scrim = container.querySelector(".dn-sidebar-drawer__scrim");
    if (scrim) await userEvent.click(scrim);
    await userEvent.click(screen.getByRole("button", { name: "Close the menu" }));
    await userEvent.click(screen.getByRole("link", { name: "Acts" }));
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  it("gives the focus back and unlocks the page once closed", () => {
    const { rerender } = render(<button type="button">Open the menu</button>);
    const opener = screen.getByRole("button", { name: "Open the menu" });
    opener.focus();
    const withDrawer = (open: boolean) => (
      <div>
        <button type="button">Open the menu</button>
        <SidebarDrawer open={open} onClose={vi.fn()}>
          <Sidebar groups={groups()} />
        </SidebarDrawer>
      </div>
    );
    rerender(withDrawer(false));
    screen.getByRole("button", { name: "Open the menu" }).focus();
    rerender(withDrawer(true));
    expect(screen.getByRole("button", { name: "Open the menu" })).not.toHaveFocus();
    rerender(withDrawer(false));
    expect(screen.getByRole("button", { name: "Open the menu" })).toHaveFocus();
    expect(document.body.style.overflow).toBe("");
  });
});
