/**
 * The browser's calls to this app's own session-backed routes
 * (/api/profile, /api/bookings, /api/application). Those routes renew an
 * expired access token themselves, so a 401 normally means the session is
 * over. Still, a 401 gets one more chance: the session is renewed once
 * (PUT /api/session, shared by every call that needs it at the same time)
 * and the call is sent once more. If that does not help, the visitor is sent
 * to the login page with the current page as the return path.
 *
 * The same one place keeps the email-confirmation claim current: a 403
 * that refuses an account whose address is not confirmed (online booking,
 * a doctor application) may come from a token issued before the address
 * was confirmed in another tab or browser. The session is then renewed once
 * (the new token carries the claim as it is now) and, when the renewal says
 * the address is confirmed, the call is sent once more. Every renewal is
 * announced to the page (SESSION_RENEWED_EVENT) so what it shows follows.
 *
 * Nothing here reads or stores a token: the session lives in httpOnly
 * cookies the browser sends by itself. State-changing calls carry the
 * session's CSRF token (helpers/csrf), read again for every call, so a retry
 * after a renewal sends the current one.
 */
import { isEmailNotConfirmedRefusal } from "@nizar-repo/auth-types/security/emailConfirmation";

import { withCsrf } from "./csrf";
import { loginHref } from "./returnPath";

export const SESSION_ROUTE = "/api/session";

/** Dispatched on `window` after every renewal made here; `detail` is the session answer. */
export const SESSION_RENEWED_EVENT = "dentini:session-renewed";

/** What PUT /api/session answered (only what this module reads). */
export type RenewedSession = {
  sessionStatus?: unknown;
  userData?: { email: string; username: string } | null;
  claims?: { emailConfirmed?: unknown } | null;
};

let renewing: Promise<RenewedSession | null> | null = null;

/**
 * Renews the session once for every caller waiting at the same time, and
 * resolves with the answer when it renewed (null otherwise).
 */
export const renewSession = (): Promise<RenewedSession | null> => {
  renewing ??= fetch(
    SESSION_ROUTE,
    withCsrf({
      method: "PUT",
      headers: { "Content-Type": "application/json" },
    })
  )
    .then(async (response) => {
      if (!response.ok) return null;
      const body = (await response.json()) as RenewedSession | null;
      if (body?.sessionStatus !== "SESSION_UPDATED") return null;
      if (typeof window !== "undefined")
        window.dispatchEvent(new CustomEvent(SESSION_RENEWED_EVENT, { detail: body }));
      return body;
    })
    .catch(() => null)
    .finally(() => {
      renewing = null;
    });
  return renewing;
};

/** Renews the session once for every caller waiting at the same time. */
export const renewSessionOnce = async (): Promise<boolean> => (await renewSession()) !== null;

/** Whether an answer is the refusal of an account whose address is not confirmed. */
const isNotConfirmedAnswer = async (response: Response) => {
  if (response.status !== 403) return false;
  try {
    return isEmailNotConfirmedRefusal(403, await response.clone().json());
  } catch {
    return false;
  }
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
 * still 401 (or the renewal failed): send the visitor to login. On the
 * refusal of an unconfirmed account, renew once and retry once only if the
 * address is confirmed now. The last answer is returned either way.
 */
export const fetchWithSession = async (
  input: string,
  init?: RequestInit
): Promise<Response> => {
  const first = await fetch(input, withCsrf(init));
  if (await isNotConfirmedAnswer(first)) {
    // Confirmed meanwhile (another tab or browser)? The renewed token says.
    const renewed = await renewSession();
    if (renewed?.claims?.emailConfirmed !== true) return first;
    return fetch(input, withCsrf(init));
  }
  if (first.status !== 401) return first;
  if (!(await renewSessionOnce())) {
    sendToLogin();
    return first;
  }
  const second = await fetch(input, withCsrf(init));
  if (second.status === 401) sendToLogin();
  return second;
};
