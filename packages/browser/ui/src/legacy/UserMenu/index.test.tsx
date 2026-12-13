import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import UserMenu, { type IUserMenuItem } from "./index";

const items: IUserMenuItem[] = [
  {
    key: "profile",
    render: (props) => (
      <a href="#profile" {...props}>
        Profile
      </a>
    ),
  },
  {
    key: "appointments",
    render: (props) => (
      <a href="#appointments" {...props}>
        My appointments
      </a>
    ),
  },
];

const open = () => userEvent.click(screen.getByRole("button", { name: /ann/ }));

describe("UserMenu", () => {
  it("is a disclosure button that starts closed", () => {
    render(<UserMenu username="ann" email="ann@example.com" onLogout={vi.fn()} />);
    const button = screen.getByRole("button", { name: /ann/ });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("ann@example.com")).not.toBeInTheDocument();
  });

  it("lists the app's links in order, before Sign out", async () => {
    render(<UserMenu username="ann" items={items} onLogout={vi.fn()} />);
    await open();

    const button = screen.getByRole("button", { name: /ann/ });
    expect(button).toHaveAttribute("aria-expanded", "true");
    const list = screen.getByRole("list");
    expect(button).toHaveAttribute("aria-controls", list.parentElement?.id);
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Profile",
      "My appointments",
    ]);
    const signOut = screen.getByRole("button", { name: "Sign out" });
    expect(list.compareDocumentPosition(signOut) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows no list without items (the dashboard's use)", async () => {
    render(<UserMenu username="ann" onLogout={vi.fn()} />);
    await open();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("closes when a link is followed", async () => {
    render(<UserMenu username="ann" items={items} onLogout={vi.fn()} />);
    await open();
    await userEvent.click(screen.getByRole("link", { name: "Profile" }));
    expect(screen.queryByRole("link", { name: "Profile" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /ann/ })).toHaveAttribute("aria-expanded", "false");
  });

  it("reaches every item with Tab, in order, and the links are real links", async () => {
    render(<UserMenu username="ann" items={items} onLogout={vi.fn()} />);
    await open();
    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Profile" })).toHaveFocus();
    expect(screen.getByRole("link", { name: "Profile" })).toHaveAttribute("href", "#profile");
    await userEvent.tab();
    expect(screen.getByRole("link", { name: "My appointments" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Sign out" })).toHaveFocus();
  });

  it("closes on Escape and puts the focus back on the button", async () => {
    render(<UserMenu username="ann" items={items} onLogout={vi.fn()} />);
    await open();
    await userEvent.tab();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /ann/ })).toHaveFocus();
  });

  it("closes on a click outside", async () => {
    render(
      <>
        <p>elsewhere</p>
        <UserMenu username="ann" items={items} onLogout={vi.fn()} />
      </>
    );
    await open();
    await userEvent.click(screen.getByText("elsewhere"));
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("signs out and closes", async () => {
    const onLogout = vi.fn();
    render(<UserMenu username="ann" items={items} onLogout={onLogout} />);
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(onLogout).toHaveBeenCalledOnce();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
