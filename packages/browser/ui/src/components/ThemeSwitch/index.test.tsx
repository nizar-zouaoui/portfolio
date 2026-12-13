import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import ThemeSwitch, { ThemeRow } from "./index";
import DarkModeProvider from "../../DarkModeProvider";

describe("ThemeSwitch", () => {
  afterEach(() => {
    delete window.__setPreferredTheme;
  });

  it("is a group of three toggle buttons named Light, Dark and System", () => {
    render(<ThemeSwitch value="dark" />);
    const group = screen.getByRole("group", { name: "Colour theme" });
    expect(group).toHaveClass("dn-theme-switch");
    expect(screen.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "System" })).toHaveAttribute("aria-pressed", "false");
  });

  it("tells the caller the choice when it holds the value", async () => {
    const onChange = vi.fn();
    render(<ThemeSwitch value="light" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "System" }));
    expect(onChange).toHaveBeenCalledWith("system");
    expect(screen.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "true");
  });

  it("without a value, sets the provider's theme and the page script's", async () => {
    const setPreferredTheme = vi.fn();
    window.__setPreferredTheme = setPreferredTheme;
    render(
      <DarkModeProvider>
        <ThemeSwitch />
      </DarkModeProvider>,
    );
    expect(screen.getByRole("button", { name: "System" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(screen.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true");
    expect(setPreferredTheme).toHaveBeenCalledWith("dark");
  });

  it("is reached with Tab and chosen with the keyboard", async () => {
    const onChange = vi.fn();
    render(<ThemeSwitch value="light" onChange={onChange} />);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Light" })).toHaveFocus();
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith("dark");
  });
});

describe("ThemeRow", () => {
  it("names the switch by its row label, or keeps the switch's own name", () => {
    const { unmount } = render(<ThemeRow value="light" />);
    expect(screen.getByRole("group", { name: "Theme" })).toBeInTheDocument();
    unmount();
    render(<ThemeRow value="light" nameBy="label" />);
    expect(screen.getByRole("group", { name: "Colour theme" })).toBeInTheDocument();
    expect(screen.getByText("Theme")).not.toHaveAttribute("id");
  });
});
