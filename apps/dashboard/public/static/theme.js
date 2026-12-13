// Runs before React: puts the stored (or system) theme on <html> so the page
// never flashes the wrong theme, and defines the window.__setPreferredTheme
// function the theme toggle calls. Same logic as the client's
// THEME_INIT_SCRIPT (apps/client/src/Components/ThemeScript).
(function () {
  function setThemeColor(color) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", color);
  }

  // The design system switches every token on data-theme. The dark class is
  // for the old components only (their dark: utilities). The colours are the
  // --surface token of each theme (the bars): the meta tag needs a literal.
  function changeTheme(newTheme) {
    window.__theme = newTheme;
    var dark = newTheme !== "light";
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    if (dark) {
      document.documentElement.classList.add("dark");
      setThemeColor("#152527");
    } else {
      document.documentElement.classList.remove("dark");
      setThemeColor("#ffffff");
    }
  }

  var prefersDarkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  var preferredTheme;

  try {
    // Obtain the local user theme setting if available
    preferredTheme = localStorage.getItem("theme");
  } catch (error) {
    // localStorage unavailable: fall back to the system preference.
  }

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
    } catch (err) {
      // localStorage unavailable: the choice lasts for this page only.
    }
  };

  // An explicit choice stays; only the system preference follows the system.
  // (This used to store "system" on every change of the system theme, which
  // threw away the user's explicit light or dark choice.)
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
})();
