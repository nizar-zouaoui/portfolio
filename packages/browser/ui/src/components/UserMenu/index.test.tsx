import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import UserMenu from "./index";

describe("UserMenu", () => {
  const setup = (onThemeChange = vi.fn(), onSignOut = vi.fn()) =>
    render(
      <UserMenu
        name="Amira Ben Salah"
        email="amira.bensalah@example.test"
        roleName="Dentist"
        patientSiteHref="/"
        onSignOut={onSignOut}
        theme={{ value: "light", onChange: onThemeChange }}
      />,
    );
  const trigger = () => screen.getByRole("button", { name: /^Amira Ben Salah/ });

  it("names its trigger by the name and the role, apart", () => {
    setup();
    expect(screen.getByRole("button", { name: "Amira Ben Salah, Dentist" })).toHaveAttribute("aria-haspopup", "true");
  });

  it("shows the name, the role and, open, the patient site, the theme and Sign out", async () => {
    setup();
    await userEvent.click(trigger());
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Patient site" })).toHaveAttribute("href", "/");
    expect(screen.getAllByRole("group", { name: "Colour theme" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("changes the theme without closing, closes on Escape with the focus back", async () => {
    const onThemeChange = vi.fn();
    setup(onThemeChange);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(onThemeChange).toHaveBeenCalledWith("dark");
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Escape}");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(trigger()).toHaveFocus();
  });

  it("signs out and closes", async () => {
    const onSignOut = vi.fn();
    setup(vi.fn(), onSignOut);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });
});
