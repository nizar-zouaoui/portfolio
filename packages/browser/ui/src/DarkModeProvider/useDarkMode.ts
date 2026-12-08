import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

type ITheme = "dark" | "light" | "system";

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

export const useDarkMode = () => {
  const { theme, changeTheme } = useContext(DarkModeContext);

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

    changeTheme(newTheme);
    // Safely access the global theme function
    if (
      typeof window !== "undefined" &&
      window &&
      typeof window.__setPreferredTheme === "function"
    ) {
      window.__setPreferredTheme(newTheme);
    }
  }, [changeTheme, theme]);

  return { theme, toggleDarkMode };
};
