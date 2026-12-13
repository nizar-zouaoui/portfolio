import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import TopBar, { type TopBarUser } from "./index";

const user: TopBarUser = {
  name: "Amira Ben Salah",
  email: "amira.bensalah@example.test",
  roleName: "Dentist",
  patientSiteHref: "/",
  onSignOut: vi.fn(),
};

describe("TopBar, desktop", () => {
  it("has the sidebar toggle, named for what it does, and the breadcrumb", async () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <TopBar form="desktop" user={user} onToggleSidebar={onToggle} breadcrumb={[{ label: "Clinic" }, { label: "Patients" }]} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Collapse the menu" }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    rerender(<TopBar form="desktop" user={user} onToggleSidebar={onToggle} sidebarCollapsed />);
    expect(screen.getByRole("button", { name: "Expand the menu" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).toBeNull();
  });

  it("has no toggle without a sidebar", () => {
    render(<TopBar form="desktop" user={user} />);
    expect(screen.queryByRole("button", { name: "Collapse the menu" })).toBeNull();
    expect(screen.getByRole("button", { name: /^Amira Ben Salah/ })).toBeInTheDocument();
  });
});

describe("TopBar, phone", () => {
  it("opens the sidebar drawer from the menu button", async () => {
    const onOpenMenu = vi.fn();
    render(<TopBar form="phone" user={user} onOpenMenu={onOpenMenu} />);
    await userEvent.click(screen.getByRole("button", { name: "Open the menu" }));
    expect(onOpenMenu).toHaveBeenCalledTimes(1);
  });

  it("opens the user menu from the avatar button and closes it on Escape with the focus back", async () => {
    render(<TopBar form="phone" user={user} theme={{ value: "light" }} />);
    const avatar = screen.getByRole("button", { name: "Account: Amira Ben Salah" });
    expect(screen.queryByRole("link", { name: "Patient site" })).toBeNull();
    await userEvent.click(avatar);
    expect(avatar).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Patient site" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(avatar).toHaveAttribute("aria-expanded", "false");
    expect(avatar).toHaveFocus();
    expect(screen.queryByRole("link", { name: "Patient site" })).toBeNull();
  });

  it("closes the user menu on a press outside and after a row is followed", async () => {
    render(
      <div>
        <p>Outside</p>
        <TopBar form="phone" user={user} />
      </div>,
    );
    const avatar = screen.getByRole("button", { name: "Account: Amira Ben Salah" });
    await userEvent.click(avatar);
    await userEvent.click(screen.getByText("Outside"));
    expect(avatar).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(avatar);
    await userEvent.click(screen.getByRole("link", { name: "Patient site" }));
    expect(avatar).toHaveAttribute("aria-expanded", "false");
  });
});
