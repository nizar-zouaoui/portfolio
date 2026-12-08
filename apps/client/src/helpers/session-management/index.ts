// Server code only: signs in and up with the auth API, reads and writes the
// httpOnly session cookies and renews them with the refresh token. No token
// ever leaves the server side: not in an answer, a page prop, the HTML or a
// readable cookie.
import type { SessionTokens } from "@nizar-repo/auth-types";
import { claimsFromPayload, SessionClaims } from "@nizar-repo/auth-types/security/claims";
import { parseCookieHeader, singleCookie } from "@nizar-repo/auth-types/security/cookies";
import { csrfTokenFor } from "@nizar-repo/auth-types/security/csrf";
import "server-only";

import { cookies, headers } from "next/headers";

import {
  ACCESS_COOKIE,
  applyCookies,
  clearSessionCookies,
  CookieWrite,
  needsRenewal,
  REFRESH_COOKIE,
  sessionCookieWrites,
  tokenExpiry,
  tokenPayload,
  USERNAME_COOKIE,
} from "./cookies";
import { SESSION_STATUS, UpdateSessionReturnType } from "./SessionTypes";
import { createAuthApi } from "../authApi.server";
import { jwtSecret } from "../authStatus.server";
import { forwardedClientAddress } from "../clientAddress";
import verifyJwt, { verifiedJwtPayload } from "../verify-jwt";

type Tokens = Pick<
  SessionTokens,
  "accessToken" | "accessTokenExpiresAt" | "refreshToken" | "refreshTokenExpiresAt"
> &
  Partial<Pick<SessionTokens, "username">>;

type CookieStore = { get(name: string): { value: string } | undefined };

/**
 * A session cookie of the request being handled, or undefined. When the
 * request sent two cookies of that name (one planted for another path or by
 * another host), it is undefined too: the Next server fails closed like the
 * APIs (Next's own cookie store would silently keep one of them).
 */
export const sessionCookie = async (store: CookieStore, name: string) => {
  try {
    const raw = parseCookieHeader((await headers()).get("cookie"));
    if (singleCookie(raw, name).status === "duplicate") return undefined;
  } catch {
    // Outside a request: only the store.
  }
  return store.get(name)?.value || undefined;
};

/** The browser's address of the request being handled (see clientAddress.ts). */
const requestClientAddress = async () => {
  try {
    return forwardedClientAddress(await headers());
  } catch {
    // Outside a request (should not happen): no address, the stricter case.
    return undefined;
  }
};

/** The HTTP status of an auth API answer, or undefined for a connection failure. */
const statusOf = (error: unknown): number | undefined => {
  const status = (error as { response?: { status?: unknown } } | null)?.response?.status;
  return typeof status === "number" ? status : undefined;
};

/**
 * The CSRF token of the session an access token belongs to (its `sid`).
 * The token comes straight from the auth API's answer. Throws when the
 * secret or the session id is missing: no session is set up without it.
 */
export const csrfTokenOfAccessToken = async (accessToken: string) => {
  const secret = jwtSecret();
  const sid = tokenPayload(accessToken)?.sid;
  if (!secret || typeof sid !== "string" || !sid)
    throw new Error("The session's CSRF token cannot be derived");
  return csrfTokenFor(secret, sid);
};

/** Every cookie to write for tokens from login, sign-up or a renewal. */
export const sessionWrites = async (tokens: Tokens): Promise<CookieWrite[]> =>
  sessionCookieWrites(tokens, await csrfTokenOfAccessToken(tokens.accessToken));

/** The claims browser code may know, from tokens the auth API just answered. */
export const claimsOfTokens = (
  tokens: Pick<SessionTokens, "accessToken" | "refreshTokenExpiresAt" | "username">
): SessionClaims | null =>
  claimsFromPayload(tokenPayload(tokens.accessToken), {
    username: tokens.username,
    sessionExpiresAt: tokens.refreshTokenExpiresAt,
  });

export type Renewal =
  | { status: "renewed"; tokens: SessionTokens }
  /** The auth API refused the refresh token: the session is over. */
  | { status: "rejected" }
  /** The auth API could not be asked (down, or 429): nothing is known. */
  | { status: "unavailable" };

/**
 * Asks the auth API for a new access token (and, when it rotates, a new
 * refresh token) with `refreshToken`, for the browser at `clientAddress`
 * (its failed renewals are counted per address). Never throws.
 */
export const renewSession = async (
  refreshToken: string,
  clientAddress?: string
): Promise<Renewal> => {
  try {
    const tokens = await createAuthApi({ clientAddress }).refresh({ body: { refreshToken } });
    return { status: "renewed", tokens };
  } catch (error) {
    const status = statusOf(error);
    if (status === 400 || status === 401 || status === 422) return { status: "rejected" };
    return { status: "unavailable" };
  }
};

export type SignInBody =
  | { kind: "login"; email: string; password: string }
  | { kind: "sign-up"; email: string; username: string; password: string };

export type SignInResult =
  | { ok: true; status: 200 | 201; tokens: SessionTokens }
  /** The auth API's refusal (401, 400, 422, 429...) or 502 when it could not be asked. */
  | { ok: false; status: number; body: unknown; retryAfter?: string };

/**
 * Logs in or signs up at the auth API for the browser at `clientAddress`,
 * and on success writes the session cookies. The answer of a refusal is the
 * auth API's (it never contains the password: the API leaves it out of its
 * field errors, and so does this function).
 */
export const signIn = async (
  body: SignInBody,
  clientAddress: string | undefined
): Promise<SignInResult> => {
  const authApi = createAuthApi({ clientAddress });
  let tokens: SessionTokens;
  try {
    tokens =
      body.kind === "login"
        ? await authApi.classicSignIn({ body: { email: body.email, password: body.password } })
        : await authApi.classicSignUp({
            body: { email: body.email, username: body.username, password: body.password },
          });
  } catch (error) {
    const status = statusOf(error);
    if (status === undefined || status >= 500)
      return { ok: false, status: 502, body: { message: AUTH_UNAVAILABLE_MESSAGE } };
    const response = (error as { response?: { data?: unknown; headers?: Record<string, unknown> } })
      .response;
    const retryAfter = response?.headers?.["retry-after"];
    return {
      ok: false,
      status,
      body: withoutValues(response?.data),
      ...(typeof retryAfter === "string" && { retryAfter }),
    };
  }
  applyCookies(await cookies(), await sessionWrites(tokens));
  return { ok: true, status: body.kind === "login" ? 200 : 201, tokens };
};

export const AUTH_UNAVAILABLE_MESSAGE =
  "Signing in is not possible right now. Please try again in a moment.";

/** An error answer without the submitted values of its field errors. */
const withoutValues = (body: unknown): unknown => {
  if (!body || typeof body !== "object") return { message: "Request refused" };
  const { message, fields, timestamp } = body as Record<string, unknown>;
  return {
    ...(typeof message === "string" && { message }),
    ...(typeof timestamp === "string" && { timestamp }),
    ...(Array.isArray(fields) && {
      fields: fields.map((field) => {
        const { path, msg, location, type } = (field ?? {}) as Record<string, unknown>;
        return { path, msg, location, type };
      }),
    }),
  };
};

/**
 * Renews the session from the refresh cookie and writes the new cookies.
 * The new access token, or null: without a refresh cookie, or when the auth
 * API refused it (the cookies are then cleared) or could not be asked (the
 * cookies are kept).
 */
export const renewFromCookie = async (): Promise<string | null> => {
  const store = await cookies();
  const refreshToken = await sessionCookie(store, REFRESH_COOKIE);
  if (!refreshToken) return null;
  const renewal = await renewSession(refreshToken, await requestClientAddress());
  if (renewal.status === "renewed") {
    applyCookies(store, await sessionWrites(renewal.tokens));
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
  const token = await sessionCookie(await cookies(), ACCESS_COOKIE);
  if (token && (await verifyJwt(token, secret)) && !needsRenewal(tokenExpiry(token)))
    return token;
  return renewFromCookie();
};

/**
 * GET /api/session: what browser code may know, without any side effect
 * (no renewal). `claims` come from a valid access cookie; when it expired
 * but a refresh cookie exists, the session is there (`authenticated`) and
 * the page renews it with PUT to learn the claims. `username` is the one the
 * server kept at login or renewal (the httpOnly USERNAME_COOKIE, read only
 * next to a valid access token), null when none was kept; `sessionExpiresAt`
 * is null here (not in the token): PUT and the sign-in routes answer it.
 */
export const currentSession = async (): Promise<{
  authenticated: boolean;
  claims: SessionClaims | null;
}> => {
  const store = await cookies();
  const secret = jwtSecret();
  const token = await sessionCookie(store, ACCESS_COOKIE);
  const payload = token && secret ? await verifiedJwtPayload(token, secret) : null;
  const username = payload ? await sessionCookie(store, USERNAME_COOKIE) : undefined;
  const claims = payload ? claimsFromPayload(payload, { username }) : null;
  return {
    authenticated: Boolean(claims || (await sessionCookie(store, REFRESH_COOKIE))),
    claims,
  };
};

/**
 * PUT /api/session: renews the session (rotating the refresh token) so the
 * page gets the account as it is now (a new role, a new practice), its
 * claims and fresh cookies. No refresh cookie or a refused one: the session
 * is over and the cookies are cleared.
 */
export const updateSession = async (): Promise<UpdateSessionReturnType> => {
  const store = await cookies();
  const refreshToken = await sessionCookie(store, REFRESH_COOKIE);
  if (!refreshToken) {
    clearSessionCookies(store);
    return { sessionStatus: SESSION_STATUS.SESSION_DELETED, userData: null, claims: null };
  }
  const renewal = await renewSession(refreshToken, await requestClientAddress());
  if (renewal.status === "renewed") {
    applyCookies(store, await sessionWrites(renewal.tokens));
    return {
      sessionStatus: SESSION_STATUS.SESSION_UPDATED,
      userData: { email: renewal.tokens.email, username: renewal.tokens.username },
      claims: claimsOfTokens(renewal.tokens),
    };
  }
  if (renewal.status === "rejected") {
    clearSessionCookies(store);
    return { sessionStatus: SESSION_STATUS.SESSION_DELETED, userData: null, claims: null };
  }
  return { sessionStatus: SESSION_STATUS.SESSION_UNAVAILABLE, userData: null, claims: null };
};

/**
 * DELETE /api/session: ends this session at the auth API (its refresh
 * token is revoked) and clears the cookies, whatever the API answered.
 */
export const deleteSession = async () => {
  const store = await cookies();
  const refreshToken = await sessionCookie(store, REFRESH_COOKIE);
  if (refreshToken) {
    try {
      await createAuthApi({ clientAddress: await requestClientAddress() }).logout({
        body: { refreshToken },
      });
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
  const store = await cookies();
  const secret = jwtSecret();
  if (!secret) return "failed";
  const clientAddress = await requestClientAddress();
  const refreshToken = await sessionCookie(store, REFRESH_COOKIE);
  const access = await sessionCookie(store, ACCESS_COOKIE);

  // A valid access token with time left, else one renewed from the refresh
  // cookie (an expired access token must not stop "sign out everywhere").
  let token =
    access && (await verifyJwt(access, secret)) && !needsRenewal(tokenExpiry(access)) ? access : null;
  let renewal: Renewal | null = null;
  if (!token && refreshToken) {
    renewal = await renewSession(refreshToken, clientAddress);
    if (renewal.status === "renewed") token = renewal.tokens.accessToken;
  }
  if (!token && !refreshToken) return "signed-out";

  if (token) {
    try {
      await createAuthApi({ accessToken: token, clientAddress }).logoutAll();
    } catch {
      return "failed";
    }
  } else {
    // The renewal was refused (a stale or revoked refresh token) or the auth
    // API could not be asked: logout with the refresh cookie ends the
    // session of any genuine token of it, also one a thief rotated away.
    try {
      await createAuthApi({ clientAddress }).logout({ body: { refreshToken: refreshToken! } });
    } catch {
      if (renewal?.status !== "rejected") return "failed";
    }
  }
  clearSessionCookies(store);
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
  requestCookies: RequestCookies,
  requestHeaders?: { get(name: string): string | null }
): Promise<ProxySession> => {
  const secret = jwtSecret();
  if (!secret) return { authenticated: false };
  // Two cookies of one name (one planted for another path) fail closed:
  // no session, nothing renewed.
  const raw = parseCookieHeader(requestHeaders?.get("cookie"));
  if (singleCookie(raw, ACCESS_COOKIE).status === "duplicate") return { authenticated: false };
  if (singleCookie(raw, REFRESH_COOKIE).status === "duplicate") return { authenticated: false };
  const token = requestCookies.get(ACCESS_COOKIE)?.value;
  const valid = Boolean(token && (await verifyJwt(token, secret)));
  if (valid && !needsRenewal(tokenExpiry(token))) return { authenticated: true };

  const refreshToken = requestCookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return { authenticated: valid };
  const renewal = await renewSession(refreshToken, forwardedClientAddress(requestHeaders));
  if (renewal.status === "renewed")
    return { authenticated: true, writes: await sessionWrites(renewal.tokens) };
  if (renewal.status === "rejected") return { authenticated: false, clear: true };
  return { authenticated: valid };
};
