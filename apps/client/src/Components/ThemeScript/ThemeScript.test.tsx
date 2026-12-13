import { renderToStaticMarkup } from "react-dom/server";

import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ThemeScript, { THEME_INIT_SCRIPT } from ".";

type ThemeWindow = Window & {
  __setPreferredTheme?: (theme: string) => void;
  __theme?: string;
};

let systemDark = false;
let changeListeners: (() => void)[] = [];

const stubMatchMedia = () => {
  changeListeners = [];
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return systemDark;
    },
    addEventListener: (_type: string, listener: () => void) =>
      changeListeners.push(listener),
  }));
};

const runScript = () => window.eval(THEME_INIT_SCRIPT);
const root = () => document.documentElement;
const themeColor = () =>
  document.querySelector('meta[name="theme-color"]')!.getAttribute("content");

beforeEach(() => {
  systemDark = false;
  root().classList.remove("dark");
  root().removeAttribute("data-theme");
  document.head.innerHTML = '<meta name="theme-color" content="#000000">';
  window.localStorage.clear();
  stubMatchMedia();
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete (window as ThemeWindow).__setPreferredTheme;
});

describe("theme init script", () => {
  it("uses the dark theme when the system is dark and nothing is stored", () => {
    systemDark = true;
    runScript();
    expect(root()).toHaveClass("dark");
    expect(root()).toHaveAttribute("data-theme", "dark");
    expect(themeColor()).toBe("#152527");
  });

  it("uses the light theme when the system is light and nothing is stored", () => {
    runScript();
    expect(root()).not.toHaveClass("dark");
    expect(root()).toHaveAttribute("data-theme", "light");
    expect(themeColor()).toBe("#ffffff");
  });

  it("uses the stored theme before the system theme", () => {
    systemDark = true;
    window.localStorage.setItem("theme", "light");
    runScript();
    expect(root()).not.toHaveClass("dark");
  });

  it("follows the system when the stored theme is system", () => {
    systemDark = true;
    window.localStorage.setItem("theme", "system");
    runScript();
    expect(root()).toHaveClass("dark");
  });

  it("defines __setPreferredTheme, which applies and stores the theme", () => {
    runScript();
    (window as ThemeWindow).__setPreferredTheme!("dark");
    expect(root()).toHaveClass("dark");
    expect(root()).toHaveAttribute("data-theme", "dark");
    expect(window.localStorage.getItem("theme")).toBe("dark");
    (window as ThemeWindow).__setPreferredTheme!("light");
    expect(root()).not.toHaveClass("dark");
    expect(root()).toHaveAttribute("data-theme", "light");
    expect(window.localStorage.getItem("theme")).toBe("light");
  });

  it("applies the system theme and stores system", () => {
    systemDark = true;
    runScript();
    (window as ThemeWindow).__setPreferredTheme!("light");
    (window as ThemeWindow).__setPreferredTheme!("system");
    expect(root()).toHaveClass("dark");
    expect(window.localStorage.getItem("theme")).toBe("system");
  });

  it("follows a change of the system theme while the preference is system", () => {
    runScript();
    systemDark = true;
    changeListeners.forEach((listener) => listener());
    expect(root()).toHaveClass("dark");
  });

  it("keeps an explicit choice when the system theme changes", () => {
    window.localStorage.setItem("theme", "light");
    runScript();
    systemDark = true;
    changeListeners.forEach((listener) => listener());
    expect(root()).not.toHaveClass("dark");
    expect(window.localStorage.getItem("theme")).toBe("light");
  });

  it("does not fail when the page has no theme-color meta tag", () => {
    document.head.innerHTML = "";
    expect(() => runScript()).not.toThrow();
  });

  it("does not fail when local storage is not available", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => runScript()).not.toThrow();
    vi.restoreAllMocks();
  });
});

describe("ThemeScript component", () => {
  it("is an inline script without a type when rendered on the server", () => {
    // No window, as on the server.
    vi.stubGlobal("window", undefined);
    const html = renderToStaticMarkup(<ThemeScript />);
    vi.unstubAllGlobals();
    expect(html.startsWith("<script id=\"theme-init\">")).toBe(true);
    expect(html).toContain("__setPreferredTheme");
    expect(html).not.toContain("type=");
  });

  it("is a data block when React renders it in the browser, and React logs no error", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { container } = render(<ThemeScript />);
    const script = container.querySelector("script#theme-init");
    expect(script).toHaveAttribute("type", "application/json");
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
