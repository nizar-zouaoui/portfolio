/**
 * The browser's side of email confirmation and of the change of address.
 * It calls this app's own routes only (the auth API is never called from
 * the browser, and the browser holds no token):
 * - /api/email/confirm: uses a link's token (no session needed);
 * - /api/email/resend: sends the account's link again;
 * - /api/profile/email: asks for a new address (POST) or cancels it (DELETE).
 *
 * A confirmation link carries its token in the fragment (#token=...), which
 * browsers never send to a server nor in a Referer header. The page reads
 * it, removes it from the address bar at once, and posts it in a body:
 * never in a query string, a log or analytics.
 */
import {
  EMAIL_NOT_CONFIRMED_MESSAGE,
  EMAIL_TOKEN_PATTERN,
  INVALID_EMAIL_LINK_MESSAGE,
  isEmailNotConfirmedRefusal,
} from "@nizar-repo/auth-types/security/emailConfirmation";

import { type Result,toFailure } from "./patientClient";
import { fetchWithSession } from "./sessionFetch";

export { EMAIL_NOT_CONFIRMED_MESSAGE, INVALID_EMAIL_LINK_MESSAGE, isEmailNotConfirmedRefusal };

export const EMAIL_CONFIRM_ROUTE = "/api/email/confirm";
export const EMAIL_RESEND_ROUTE = "/api/email/resend";
export const PROFILE_EMAIL_ROUTE = "/api/profile/email";

export type LinkPurpose = "email-confirmation" | "email-change";

const CONNECTION_MESSAGE = "The request could not be sent: check your connection and try again.";

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
};

const JSON_HEADERS = { "Content-Type": "application/json" };

/**
 * The token of a confirmation link's fragment ("#token=..."), or null when
 * there is none or it cannot be one.
 */
export const tokenFromFragment = (hash: string): string | null => {
  const fragment = hash.startsWith("#") ? hash.slice(1) : hash;
  const token = new URLSearchParams(fragment).get("token");
  return token && EMAIL_TOKEN_PATTERN.test(token) ? token : null;
};

/** Uses a link's token. No session needed: a plain call, the Origin is the check. */
export const confirmEmail = async (token: string): Promise<Result<{ purpose: LinkPurpose }>> => {
  try {
    const response = await fetch(EMAIL_CONFIRM_ROUTE, {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ token }),
      // Nothing of this page goes along in a Referer header.
      referrerPolicy: "no-referrer",
    });
    const body = await readJson(response);
    if (!response.ok) return toFailure(response.status, body);
    const purpose = (body as { purpose?: unknown } | undefined)?.purpose;
    return { ok: true, value: { purpose: purpose === "email-change" ? "email-change" : "email-confirmation" } };
  } catch {
    return { ok: false, status: 0, message: CONNECTION_MESSAGE, fields: {} };
  }
};

/** Sends the account's link again; the answer's message is the same whether or not one was sent. */
export const resendEmailLink = async (
  purpose: LinkPurpose = "email-confirmation"
): Promise<Result<{ message: string }>> => {
  try {
    const response = await fetchWithSession(EMAIL_RESEND_ROUTE, {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ purpose }),
    });
    const body = await readJson(response);
    if (!response.ok) return toFailure(response.status, body);
    const message = (body as { message?: unknown } | undefined)?.message;
    return { ok: true, value: { message: typeof message === "string" ? message : "A new link is on its way." } };
  } catch {
    return { ok: false, status: 0, message: CONNECTION_MESSAGE, fields: {} };
  }
};

/** Asks for a new address: the current password goes along, as typed. */
export const requestEmailChange = async (email: string, currentPassword: string): Promise<Result<true>> => {
  try {
    const response = await fetchWithSession(PROFILE_EMAIL_ROUTE, {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ email, currentPassword }),
    });
    if (response.ok) return { ok: true, value: true };
    return toFailure(response.status, await readJson(response));
  } catch {
    return { ok: false, status: 0, message: CONNECTION_MESSAGE, fields: {} };
  }
};

/** Cancels the pending change of address. */
export const cancelEmailChange = async (): Promise<Result<true>> => {
  try {
    const response = await fetchWithSession(PROFILE_EMAIL_ROUTE, {
      method: "DELETE",
      headers: JSON_HEADERS,
    });
    if (response.ok) return { ok: true, value: true };
    return toFailure(response.status, await readJson(response));
  } catch {
    return { ok: false, status: 0, message: CONNECTION_MESSAGE, fields: {} };
  }
};

/** Whether a failed call of this app's routes is the refusal of an unconfirmed account. */
export const isNotConfirmedFailure = (failure: { status: number; message: string }) =>
  isEmailNotConfirmedRefusal(failure.status, { message: failure.message });

/** A token taken from the address bar and not handed out yet. */
let taken: string | null = null;

/**
 * Removes the fragment from the address bar at once (history.replaceState,
 * keeping the path and the query), so a link's token is not kept in the
 * history, shown in the address bar or saved in a bookmark, and keeps its
 * token for `takeTokenFromAddressBar`. The page calls it as soon as its
 * code loads.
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
