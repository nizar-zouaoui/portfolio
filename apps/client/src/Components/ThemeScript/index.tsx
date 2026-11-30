"use client";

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
 * Render this once, in the root layout.
 *
 * On the server it is an inline script, so it runs while the page is parsed,
 * before React hydrates. When React renders it again in the browser (Next
 * does that for a not-found page), a script tag would not run anyway and
 * React logs an error for it. There it is rendered as a data block instead,
 * which React accepts. `next/script` is not used because it renders a plain
 * script tag in that case and triggers the error.
 */
export default function ThemeScript(): React.JSX.Element {
  const type = typeof window === "undefined" ? undefined : "application/json";
  return (
    <script
      id="theme-init"
      type={type}
      // The server sends no type and the browser render has one.
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
    />
  );
}
