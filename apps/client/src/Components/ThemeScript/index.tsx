import Script from "next/script";

/**
 * Runs before React hydrates: puts the stored (or system) theme on <html> so
 * the page never flashes the wrong theme, and defines the
 * `window.__setPreferredTheme` function the theme toggle calls.
 */
export const THEME_INIT_SCRIPT = `(function () {
  function setThemeColor(color) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", color);
  }

  function changeTheme(newTheme) {
    window.__theme = newTheme;
    if (newTheme === "light") {
      document.documentElement.classList.remove("dark");
      setThemeColor("#ffffff");
    } else {
      document.documentElement.classList.add("dark");
      setThemeColor("#111827");
    }
  }

  var prefersDarkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  var preferredTheme;

  try {
    preferredTheme = localStorage.getItem("theme");
  } catch (error) {}

  // "light", "dark" or "system" (follow the operating system)
  var preference = preferredTheme || "system";

  window.__setPreferredTheme = function (newTheme) {
    preference = newTheme;
    if (newTheme !== "system") {
      changeTheme(newTheme);
    } else {
      changeTheme(prefersDarkQuery.matches ? "dark" : "light");
    }

    try {
      localStorage.setItem("theme", newTheme);
    } catch (err) {}
  };

  // An explicit choice stays; only the system preference follows the system.
  prefersDarkQuery.addEventListener("change", function () {
    if (preference === "system") {
      changeTheme(prefersDarkQuery.matches ? "dark" : "light");
    }
  });

  if (preferredTheme && preferredTheme !== "system") {
    changeTheme(preferredTheme);
  } else {
    changeTheme(prefersDarkQuery.matches ? "dark" : "light");
  }
})();`;

/**
 * Render this once, in the root layout (Next only allows beforeInteractive
 * scripts there). Rendered in a nested client layout it warns on every client
 * navigation.
 */
export default function ThemeScript(): React.JSX.Element {
  return (
    <Script id="theme-init" strategy="beforeInteractive">
      {THEME_INIT_SCRIPT}
    </Script>
  );
}
