// Server code only: reads and writes the httpOnly session cookies and talks
// to the auth API with the refresh token, which never leaves the server
// side (no page, no props, no readable cookie).
import type { SessionTokens } from "@nizar-repo/auth-types";
import { createApi } from "sdks";
import "server-only";

import { cookies } from "next/headers";

import {
  ACCESS_COOKIE,
  applyCookies,
  clearSessionCookies,
  CookieWrite,
  needsRenewal,
  REFRESH_COOKIE,
  sessionCookieWrites,
  tokenExpiry,
} from "./cookies";
import { SESSION_STATUS, UpdateSessionReturnType } from "./SessionTypes";
import { jwtSecret } from "../authStatus.server";
import verifyJwt from "../verify-jwt";

export type Renewal =
  | { status: "renewed"; tokens: SessionTokens }
  /** The auth API refused the refresh token: the session is over. */
  | { status: "rejected" }
  /** The auth API could not be asked (down, or 429): nothing is known. */
  | { status: "unavailable" };

/**
 * Asks the auth API for a new access token (and, when it rotates, a new
 * refresh token) with `refreshToken`. Never throws.
 */
export const renewSession = async (refreshToken: string): Promise<Renewal> => {
  // One SDK per call: a shared one would carry a token between requests.
  const { authSDK } = createApi();
  try {
    const tokens = await authSDK.refresh({ body: { refreshToken } });
    return { status: "renewed", tokens };
  } catch (error) {
    // An HTTP answer of the auth API carries its status; a connection
    // failure has none.
    const status = (error as { response?: { status?: unknown } } | null)?.response?.status;
    if (status === 400 || status === 401 || status === 422) return { status: "rejected" };
    return { status: "unavailable" };
  }
};

/** Writes the session cookies for tokens from login, sign-up or a renewal. */
export const createSession = async (
  tokens: Pick<
    SessionTokens,
    "accessToken" | "accessTokenExpiresAt" | "refreshToken" | "refreshTokenExpiresAt"
  >
) => {
  applyCookies(await cookies(), sessionCookieWrites(tokens));
};

/**
 * Renews the session from the refresh cookie and writes the new cookies.
 * The new access token, or null: without a refresh cookie, or when the auth
 * API refused it (the cookies are then cleared) or could not be asked (the
 * cookies are kept).
 */
export const renewFromCookie = async (): Promise<string | null> => {
  const store = await cookies();
  const refreshToken = store.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return null;
  const renewal = await renewSession(refreshToken);
  if (renewal.status === "renewed") {
    applyCookies(store, sessionCookieWrites(renewal.tokens));
    return renewal.tokens.accessToken;
  }
  if (renewal.status === "rejected") clearSessionCookies(store);
  return null;
};

/**
 * The session's access token for a call to an API: the cookie's token when
 * its signature is valid and it has more than a few seconds left, else a
 * renewed one (the cookies are updated), else null (signed out).
 */
export const sessionToken = async (): Promise<string | null> => {
  const secret = jwtSecret();
  if (!secret) return null;
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (token && (await verifyJwt(token, secret)) && !needsRenewal(tokenExpiry(token)))
    return token;
  return renewFromCookie();
};

/**
 * PUT /api/session: renews the session (rotating the refresh token) so the
 * page gets the account as it is now (a new role, a new practice) and fresh
 * cookies. No refresh cookie or a refused one: the session is over and the
 * cookies are cleared.
 */
export const updateSession = async (): Promise<UpdateSessionReturnType> => {
  const store = await cookies();
  const refreshToken = store.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    clearSessionCookies(store);
    return { sessionStatus: SESSION_STATUS.SESSION_DELETED, userData: null };
  }
  const renewal = await renewSession(refreshToken);
  if (renewal.status === "renewed") {
    applyCookies(store, sessionCookieWrites(renewal.tokens));
    return {
      sessionStatus: SESSION_STATUS.SESSION_UPDATED,
      userData: { email: renewal.tokens.email, username: renewal.tokens.username },
    };
  }
  if (renewal.status === "rejected") {
    clearSessionCookies(store);
    return { sessionStatus: SESSION_STATUS.SESSION_DELETED, userData: null };
  }
  return { sessionStatus: SESSION_STATUS.SESSION_UNAVAILABLE, userData: null };
};

/**
 * DELETE /api/session: ends this session at the auth API (its refresh
 * token is revoked) and clears the cookies, whatever the API answered.
 */
export const deleteSession = async () => {
  const store = await cookies();
  const refreshToken = store.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    const { authSDK } = createApi();
    try {
      await authSDK.logout({ body: { refreshToken } });
    } catch {
      // The cookies go anyway; the session then ends at its expiry.
      console.error("The session could not be ended at the auth API");
    }
  }
  clearSessionCookies(store);
};

export type SignOutEverywhereResult = "done" | "signed-out" | "failed";

/**
 * Ends every session of the signed-in account (POST /auth/logout-all with
 * the session's access token, renewed first when needed), then clears this
 * browser's cookies. Other browsers lose their session at their next
 * renewal, at the latest when their access token expires.
 */
export const signOutEverywhere = async (): Promise<SignOutEverywhereResult> => {
  const token = await sessionToken();
  if (!token) return "signed-out";
  const { authSDK } = createApi(token);
  try {
    await authSDK.logoutAll();
  } catch {
    return "failed";
  }
  clearSessionCookies(await cookies());
  return "done";
};

/** What the proxy knows about a request's session, and what to write back. */
export type ProxySession = {
  authenticated: boolean;
  /** Cookies of a renewal, for the response (and the forwarded request). */
  writes?: CookieWrite[];
  /** The refresh token was refused: clear every session cookie. */
  clear?: boolean;
};

type RequestCookies = { get(name: string): { value: string } | undefined };

/**
 * The session of a request, for the proxy (src/proxy.ts), which cannot use
 * the `next/headers` store to write: a valid access token with time left
 * is a session; otherwise the refresh cookie is used to renew it (the
 * cookies to write are returned); a refused refresh token is no session and
 * its cookies are cleared; when the auth API cannot be asked, a still valid
 * access token is kept and anything else is no session (cookies kept).
 */
export const resolveProxySession = async (
  requestCookies: RequestCookies
): Promise<ProxySession> => {
  const secret = jwtSecret();
  if (!secret) return { authenticated: false };
  const token = requestCookies.get(ACCESS_COOKIE)?.value;
  const valid = Boolean(token && (await verifyJwt(token, secret)));
  if (valid && !needsRenewal(tokenExpiry(token))) return { authenticated: true };

  const refreshToken = requestCookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return { authenticated: valid };
  const renewal = await renewSession(refreshToken);
  if (renewal.status === "renewed")
    return { authenticated: true, writes: sessionCookieWrites(renewal.tokens) };
  if (renewal.status === "rejected") return { authenticated: false, clear: true };
  return { authenticated: valid };
};
