"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

/** The stored theme choice: light, dark, or follow the system. */
export type ITheme = "dark" | "light" | "system";

declare global {
  interface Window {
    /**
     * Applies and stores the preferred theme. Defined by the theme script
     * each app runs before its first paint (the client's ThemeScript, the
     * dashboard's public/static/theme.js); absent when that script did not run.
     */
    __setPreferredTheme?: (theme: ITheme) => void;
  }
}
export const DarkModeContext = createContext<{
  theme: ITheme;
  changeTheme: (newTheme: ITheme) => void;
}>({
  theme: "system",
  changeTheme: () => null,
});

export const useDarkModeContext = () => {
  const [mode, setMode] = useState<ITheme>("system");

  useEffect(() => {
    const initialTheme =
      typeof window !== "undefined"
        ? (window?.localStorage.getItem("theme") as ITheme | undefined)
        : "system";

    setMode(initialTheme || "system");
  }, []);

  return {
    value: {
      theme: mode,
      changeTheme: setMode,
    },
  };
};

/** Applies and stores a theme through the page's theme script (when it ran). */
const applyTheme = (theme: ITheme) => {
  if (typeof window !== "undefined" && typeof window.__setPreferredTheme === "function") {
    window.__setPreferredTheme(theme);
  }
};

export const useDarkMode = () => {
  const { theme, changeTheme } = useContext(DarkModeContext);

  /**
   * Sets the theme directly (the three-way ThemeSwitch): the provider's
   * state, and the page's theme script, which puts `data-theme` on <html>
   * and stores the choice.
   */
  const setTheme = useCallback(
    (newTheme: ITheme) => {
      changeTheme(newTheme);
      applyTheme(newTheme);
    },
    [changeTheme],
  );

  const toggleDarkMode = useCallback(() => {
    let newTheme: typeof theme;

    switch (theme) {
      case "light":
        newTheme = "dark";
        break;
      case "dark":
        newTheme = "system";
        break;

      default:
        newTheme = "light";
        break;
    }

    setTheme(newTheme);
  }, [setTheme, theme]);

  return { theme, setTheme, toggleDarkMode };
};
