/**
 * The browser's side of a one-time email link (a confirmation link, a
 * password reset link): its token is in the fragment (#token=...), which
 * browsers never send to a server nor in a Referer header. The page that a
 * link opens takes it out of the address bar at once and keeps it in
 * memory, then posts it in a request body when the visitor acts: never in a
 * query string, a log or analytics.
 */
import { EMAIL_TOKEN_PATTERN } from "@nizar-repo/auth-types/security/emailConfirmation";

/**
 * The token of a link's fragment ("#token=..."), or null when there is none
 * or it cannot be one.
 */
export const tokenFromFragment = (hash: string): string | null => {
  const fragment = hash.startsWith("#") ? hash.slice(1) : hash;
  const token = new URLSearchParams(fragment).get("token");
  return token && EMAIL_TOKEN_PATTERN.test(token) ? token : null;
};

/** A token taken from the address bar and not handed out yet. */
let taken: string | null = null;

/**
 * Removes the fragment from the address bar at once (history.replaceState,
 * keeping the path and the query), so a link's token is not kept in the
 * history, shown in the address bar or saved in a bookmark, and keeps its
 * token for `takeTokenFromAddressBar`. A page that a link opens calls it as
 * soon as its code loads.
 */
export const clearTokenFromAddressBar = () => {
  if (typeof window === "undefined") return;
  const { hash, pathname, search } = window.location;
  if (!hash) return;
  taken = tokenFromFragment(hash) ?? taken;
  window.history.replaceState(window.history.state, "", `${pathname}${search}`);
};

/**
 * The link's token, once: from the address bar (which is cleared) or as
 * `clearTokenFromAddressBar` kept it. A second call answers null, so a
 * token is never posted twice by one page load.
 */
export const takeTokenFromAddressBar = (): string | null => {
  clearTokenFromAddressBar();
  const token = taken;
  taken = null;
  return token;
};

/** For tests: forget the token taken from the address bar. */
export const resetTakenTokenForTests = () => {
  taken = null;
};
