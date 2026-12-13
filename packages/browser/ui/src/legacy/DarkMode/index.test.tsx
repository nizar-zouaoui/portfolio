import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import DarkMode from "./index";
import DarkModeProvider from "../../DarkModeProvider";
import { useDarkMode } from "../../DarkModeProvider/useDarkMode";

const setPreferredTheme = vi.fn();

const ThemeName = () => <p data-testid="theme">{useDarkMode().theme}</p>;

beforeEach(() => {
  window.localStorage.clear();
  window.__setPreferredTheme = setPreferredTheme;
});

afterEach(() => {
  setPreferredTheme.mockReset();
  delete window.__setPreferredTheme;
  window.localStorage.clear();
});

describe("DarkMode toggle", () => {
  const renderToggle = () =>
    render(
      <DarkModeProvider>
        <ThemeName />
        <DarkMode />
      </DarkModeProvider>
    );

  it("is a button with an accessible name", () => {
    renderToggle();
    expect(
      screen.getByRole("button", { name: "Toggle color theme" })
    ).toBeInTheDocument();
  });

  it("cycles system, light, dark, system", async () => {
    const user = userEvent.setup();
    renderToggle();
    const toggle = screen.getByRole("button", { name: "Toggle color theme" });
    const seen: (string | null)[] = [];
    for (let i = 0; i < 4; i++) {
      seen.push(screen.getByTestId("theme").textContent);
      await user.click(toggle);
    }
    seen.push(screen.getByTestId("theme").textContent);
    expect(seen).toEqual(["system", "light", "dark", "system", "light"]);
  });

  it("tells the page script about each new theme", async () => {
    const user = userEvent.setup();
    renderToggle();
    const toggle = screen.getByRole("button", { name: "Toggle color theme" });
    await user.click(toggle);
    await user.click(toggle);
    await user.click(toggle);
    expect(setPreferredTheme.mock.calls).toEqual([
      ["light"],
      ["dark"],
      ["system"],
    ]);
  });

  it("works from the keyboard", async () => {
    const user = userEvent.setup();
    renderToggle();
    await user.tab();
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("theme")).toHaveTextContent("light");
    await user.keyboard(" ");
    expect(screen.getByTestId("theme")).toHaveTextContent("dark");
  });

  it("shows the current theme in its title", () => {
    window.localStorage.setItem("theme", "light");
    renderToggle();
    expect(
      screen.getByRole("button", { name: "Toggle color theme" })
    ).toHaveAttribute("title", "Theme: light");
  });

  it("still switches when the page script is missing", async () => {
    delete window.__setPreferredTheme;
    renderToggle();
    await userEvent.click(
      screen.getByRole("button", { name: "Toggle color theme" })
    );
    expect(screen.getByTestId("theme")).toHaveTextContent("light");
  });
});
