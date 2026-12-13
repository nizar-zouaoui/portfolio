import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import DarkModeProvider from "./index";
import { useDarkMode } from "./useDarkMode";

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

describe("DarkModeProvider", () => {
  it("renders its children inside a main element", () => {
    render(
      <DarkModeProvider>
        <p>content</p>
      </DarkModeProvider>
    );
    expect(screen.getByRole("main")).toHaveTextContent("content");
  });

  it("takes a custom class name", () => {
    render(<DarkModeProvider className="custom">x</DarkModeProvider>);
    expect(screen.getByRole("main")).toHaveClass("custom");
  });

  it("renders no element of its own when bare (a shell has the main element)", () => {
    const { container } = render(
      <DarkModeProvider bare>
        <ThemeName />
      </DarkModeProvider>
    );
    expect(screen.queryByRole("main")).not.toBeInTheDocument();
    expect(container.firstElementChild).toBe(screen.getByTestId("theme"));
  });

  it("starts on the system theme when nothing is stored", () => {
    render(
      <DarkModeProvider>
        <ThemeName />
      </DarkModeProvider>
    );
    expect(screen.getByTestId("theme")).toHaveTextContent("system");
  });

  it("starts on the theme stored by the bootstrap script", () => {
    window.localStorage.setItem("theme", "dark");
    render(
      <DarkModeProvider>
        <ThemeName />
      </DarkModeProvider>
    );
    expect(screen.getByTestId("theme")).toHaveTextContent("dark");
  });
});

describe("useDarkMode without a provider", () => {
  it("falls back to the system theme", () => {
    render(<ThemeName />);
    expect(screen.getByTestId("theme")).toHaveTextContent("system");
  });
});

describe("useDarkMode setTheme", () => {
  const SetDark = () => {
    const { setTheme } = useDarkMode();
    return (
      <button type="button" onClick={() => setTheme("dark")}>
        Dark
      </button>
    );
  };

  it("sets the theme and tells the page script", async () => {
    render(
      <DarkModeProvider>
        <ThemeName />
        <SetDark />
      </DarkModeProvider>
    );
    await userEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(screen.getByTestId("theme")).toHaveTextContent("dark");
    expect(setPreferredTheme).toHaveBeenCalledWith("dark");
  });
});
