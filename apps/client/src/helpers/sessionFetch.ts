/**
 * The browser's calls to this app's own session-backed routes
 * (/api/profile, /api/bookings, /api/application). Those routes renew an
 * expired access token themselves, so a 401 normally means the session is
 * over. Still, a 401 gets one more chance: the session is renewed once
 * (PUT /api/session, shared by every call that needs it at the same time)
 * and the call is sent once more. If that does not help, the visitor is sent
 * to the login page with the current page as the return path.
 *
 * Nothing here reads or stores a token: the session lives in httpOnly
 * cookies the browser sends by itself. State-changing calls carry the
 * session's CSRF token (helpers/csrf), read again for every call, so a retry
 * after a renewal sends the current one.
 */
import { withCsrf } from "./csrf";
import { loginHref } from "./returnPath";

export const SESSION_ROUTE = "/api/session";

let renewing: Promise<boolean> | null = null;

/** Renews the session once for every caller waiting at the same time. */
export const renewSessionOnce = (): Promise<boolean> => {
  renewing ??= fetch(
    SESSION_ROUTE,
    withCsrf({
      method: "PUT",
      headers: { "Content-Type": "application/json" },
    })
  )
    .then(async (response) => {
      if (!response.ok) return false;
      const body = (await response.json()) as { sessionStatus?: unknown } | null;
      return body?.sessionStatus === "SESSION_UPDATED";
    })
    .catch(() => false)
    .finally(() => {
      renewing = null;
    });
  return renewing;
};

/** A full page load of `url` (an object, so tests can replace it). */
export const browserNavigation = {
  goTo: (url: string) => window.location.assign(url),
};

/** Sends the visitor to the login page, coming back to this page afterwards. */
export const sendToLogin = () => {
  const { pathname, search, hash } = window.location;
  browserNavigation.goTo(loginHref(`${pathname}${search}${hash}`));
};

/**
 * `fetch` for a session-backed route: on a 401, renew once and retry once;
 * still 401 (or the renewal failed): send the visitor to login. The last
 * answer is returned either way.
 */
export const fetchWithSession = async (
  input: string,
  init?: RequestInit
): Promise<Response> => {
  const first = await fetch(input, withCsrf(init));
  if (first.status !== 401) return first;
  if (!(await renewSessionOnce())) {
    sendToLogin();
    return first;
  }
  const second = await fetch(input, withCsrf(init));
  if (second.status === 401) sendToLogin();
  return second;
};
