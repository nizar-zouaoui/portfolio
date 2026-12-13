import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import AccountMenu, { accountMenuItems } from "./index";

const items = (extra: { application?: string; dashboard?: string; current?: string } = {}) =>
  accountMenuItems({ findDentist: "/search", myAppointments: "/appointments", profile: "#profile", ...extra });

const menu = (onSignOut = vi.fn()) =>
  render(
    <div>
      <p>Outside</p>
      <AccountMenu
        name="Nadia Ferchichi"
        email="nadia.ferchichi@example.test"
        items={items({ current: "myAppointments" })}
        onSignOut={onSignOut}
      />
    </div>,
  );

const trigger = () => screen.getByRole("button", { name: "Nadia Ferchichi" });

describe("accountMenuItems", () => {
  it("gives the design's rows in order, with My application or Dashboard only when given", () => {
    expect(items().map((item) => item.label)).toEqual(["Find a dentist", "My appointments", "Profile"]);
    expect(items({ application: "/apply" }).map((item) => item.label)).toContain("My application");
    const withDashboard = items({ dashboard: "/dashboard", current: "profile" });
    expect(withDashboard.at(-1)).toMatchObject({ label: "Dashboard", external: true });
    expect(withDashboard.find((item) => item.current)?.label).toBe("Profile");
  });
});

describe("AccountMenu", () => {
  it("opens and closes from its trigger, which says whether it is open", async () => {
    menu();
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(trigger()).toHaveAttribute("aria-haspopup", "true");
    await userEvent.click(trigger());
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(trigger().closest(".dn-account-anchor")).toHaveClass("is-open");
    await userEvent.click(trigger());
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("marks the current page and lists the rows as links", async () => {
    menu();
    await userEvent.click(trigger());
    expect(screen.getByRole("link", { name: "My appointments" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Profile" })).toHaveAttribute("href", "#profile");
  });

  it("closes on Escape and gives the focus back to the trigger", async () => {
    menu();
    await userEvent.click(trigger());
    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Find a dentist" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(trigger()).toHaveFocus();
  });

  it("closes on a press outside", async () => {
    menu();
    await userEvent.click(trigger());
    await userEvent.click(screen.getByText("Outside"));
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("closes when a row is followed, and signs out from its button", async () => {
    const onSignOut = vi.fn();
    menu(onSignOut);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("link", { name: "Profile" }));
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("can be held by the caller", async () => {
    const onOpenChange = vi.fn();
    render(<AccountMenu name="Nadia Ferchichi" items={items()} onSignOut={vi.fn()} open={false} onOpenChange={onOpenChange} />);
    await userEvent.click(trigger());
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });
});
