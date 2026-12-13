/**
 * The page a visitor was sent to sign in from (`/login?next=/patients`), and
 * the way back to it once signed in (proposal P19). The router is created
 * from the browser's address when the session changes, so these functions
 * set the address just before the session state changes; the new router
 * then starts on the right page.
 */

/** The dashboard's base path (the router's basename). */
export const DASHBOARD_BASE = "/dashboard";

/** The pages a signed-out visitor may open: they need no sign-in. */
const OPEN_PATHS = new Set(["/", "/about-us", "/login"]);

/** The address inside the dashboard ("/patients?page=2"), or null outside it. */
const currentPage = (): { path: string; search: string } | null => {
  const { pathname, search } = window.location;
  if (pathname !== DASHBOARD_BASE && !pathname.startsWith(`${DASHBOARD_BASE}/`)) return null;
  const path = pathname.slice(DASHBOARD_BASE.length) || "/";
  return { path, search };
};

/**
 * A `next` value that is safe to follow: a path inside the dashboard
 * ("/patients/12"), never another site ("//evil.example", "https://...")
 * and never the sign-in itself.
 */
export const safeNext = (next: string | null | undefined): string | null => {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  const path = next.split(/[?#]/)[0];
  if (path === "/login") return null;
  return next;
};

/**
 * Sends a visitor who is (now) signed out on a page that needs a sign-in to
 * the sign-in, with that page in `?next=`. On an open page nothing changes.
 */
export const goToSignIn = () => {
  const page = currentPage();
  if (!page || OPEN_PATHS.has(page.path)) return;
  const next = encodeURIComponent(`${page.path}${page.search}`);
  window.history.replaceState(window.history.state, "", `${DASHBOARD_BASE}/login?next=${next}`);
};

/** After signing in: to the page in `?next=`, when the sign-in has one. */
export const goToNextAfterSignIn = () => {
  const page = currentPage();
  if (!page || page.path !== "/login") return;
  const next = safeNext(new URLSearchParams(page.search).get("next"));
  if (!next) return;
  window.history.replaceState(window.history.state, "", `${DASHBOARD_BASE}${next}`);
};
