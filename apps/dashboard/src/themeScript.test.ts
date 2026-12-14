/**
 * public/static/theme.js, the script index.html runs before React: it puts
 * the theme on <html> and defines window.__setPreferredTheme.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import THEME_SCRIPT from "../public/static/theme.js?raw";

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

const runScript = () => window.eval(THEME_SCRIPT);
const setSystemTheme = (dark: boolean) => {
  systemDark = dark;
  changeListeners.forEach((listener) => listener());
};
const root = () => document.documentElement;
const themeColor = () =>
  document
    .querySelector('meta[name="theme-color"]')
    ?.getAttribute("content");

beforeEach(() => {
  systemDark = false;
  root().removeAttribute("data-theme");
  document.head.innerHTML = '<meta name="theme-color" content="#000000">';
  window.localStorage.clear();
  stubMatchMedia();
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete (window as ThemeWindow).__setPreferredTheme;
});

describe("dashboard theme script", () => {
  it("uses the stored theme before the system theme", () => {
    systemDark = true;
    window.localStorage.setItem("theme", "light");
    runScript();
    expect(root()).toHaveAttribute("data-theme", "light");
    expect(themeColor()).toBe("#ffffff");
  });

  it("follows the system when nothing is stored", () => {
    systemDark = true;
    runScript();
    expect(root()).toHaveAttribute("data-theme", "dark");
    // data-theme alone switches the theme: no class on <html>.
    expect(root().classList).toHaveLength(0);
    expect(themeColor()).toBe("#152527");
  });

  it("keeps an explicit choice when the system theme changes", () => {
    window.localStorage.setItem("theme", "dark");
    runScript();
    expect(root()).toHaveAttribute("data-theme", "dark");

    setSystemTheme(true);
    setSystemTheme(false);

    expect(root()).toHaveAttribute("data-theme", "dark");
    expect(window.localStorage.getItem("theme")).toBe("dark");
  });

  it("keeps a choice made with the toggle when the system theme changes", () => {
    runScript();
    (window as ThemeWindow).__setPreferredTheme!("dark");

    setSystemTheme(true);
    setSystemTheme(false);

    expect(root()).toHaveAttribute("data-theme", "dark");
    expect(window.localStorage.getItem("theme")).toBe("dark");
  });

  it("follows system theme changes while the preference is system", () => {
    window.localStorage.setItem("theme", "system");
    runScript();
    expect(root()).toHaveAttribute("data-theme", "light");

    setSystemTheme(true);
    expect(root()).toHaveAttribute("data-theme", "dark");
    setSystemTheme(false);
    expect(root()).toHaveAttribute("data-theme", "light");
    expect(window.localStorage.getItem("theme")).toBe("system");
  });

  it("uses a valid light theme colour and works without the meta tag", () => {
    runScript();
    expect(themeColor()).toBe("#ffffff");

    document.head.innerHTML = "";
    expect(() => (window as ThemeWindow).__setPreferredTheme!("dark")).not.toThrow();
    expect(root()).toHaveAttribute("data-theme", "dark");
  });
});
