/**
 * The session cookies, shared by the client and the dashboard (one origin
 * behind the gateway). Pure helpers: the proxy applies them to a
 * NextResponse, the route handlers to the `next/headers` cookie store.
 *
 * | Cookie                | Holds                    | JavaScript | Expires                            |
 * | --------------------- | ------------------------ | ---------- | ---------------------------------- |
 * | `__Host-AUTH_SESSION` | the access token         | no         | with the access token (15 min)     |
 * | `__Host-AUTH_REFRESH` | the refresh token        | no         | with the session (30 days, slides) |
 * | `__Host-CSRF_TOKEN`   | the session's CSRF token | yes        | with the session (30 days, slides) |
 * | `__Host-AUTH_STATUS`  | "authenticated"          | yes        | with the session (30 days, slides) |
 * | `__Host-AUTH_USERNAME`| the account's username   | no         | with the session (30 days, slides) |
 *
 * The `__Host-` prefix: browsers accept them only Secure, with Path=/ and
 * no Domain, from this host over HTTPS, so nobody else can plant one.
 * All are Secure, SameSite=Lax, Path=/. No token is readable by a script:
 * the APIs take the access token from the httpOnly AUTH_SESSION cookie
 * themselves. The CSRF token is readable on purpose (pages copy it into the
 * X-CSRF-Token header); it is not a credential. The cookies of earlier
 * versions (unprefixed names, API_TOKEN) are only ever deleted.
 */
import type { SessionTokens } from "@nizar-repo/auth-types";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_STATUS_COOKIE,
  CSRF_TOKEN_COOKIE,
  LEGACY_SESSION_COOKIES,
  REFRESH_TOKEN_COOKIE,
} from "@nizar-repo/auth-types/security/cookies";
import "server-only";

export const ACCESS_COOKIE = ACCESS_TOKEN_COOKIE;
export const STATUS_COOKIE = AUTH_STATUS_COOKIE;
export const REFRESH_COOKIE = REFRESH_TOKEN_COOKIE;
export const CSRF_COOKIE = CSRF_TOKEN_COOKIE;
/**
 * The account's username, for display only (the navbar's name button on
 * pages without an AuthProvider). The access token does not carry it; the
 * auth API answers it at login, sign-up and renewal, and the Next server
 * keeps it here (httpOnly: only GET /api/session reads it, and only next to
 * a valid access token). Written with every session write, deleted with the
 * other session cookies.
 */
export const USERNAME_COOKIE = "__Host-AUTH_USERNAME";

/**
 * Cookies earlier versions set and this one only deletes: the unprefixed
 * session cookies and the readable copy of the access token. Browsers that
 * still hold them lose them at their next request to this app (the proxy)
 * and whenever the session cookies change.
 */
export const LEGACY_COOKIES = LEGACY_SESSION_COOKIES;

/** Every session cookie, in the order they are cleared (legacy ones included). */
export const SESSION_COOKIES = [
  ACCESS_COOKIE,
  CSRF_COOKIE,
  STATUS_COOKIE,
  REFRESH_COOKIE,
  USERNAME_COOKIE,
  ...LEGACY_COOKIES,
] as const;

/**
 * An access token with less than this left is renewed before it is used,
 * so a call never starts with a token about to expire.
 */
export const RENEW_MARGIN_SECONDS = 10;

export type CookieOptions = {
  httpOnly: boolean;
  secure: true;
  sameSite: "lax";
  path: "/";
  expires: Date;
};

export type CookieWrite = { name: string; value: string; options: CookieOptions };

/**
 * A deletion: an empty, expired cookie with the same attributes. Browsers
 * refuse any Set-Cookie for a `__Host-` name without `Secure` and
 * `Path=/`, the deletion included, so the attributes are always sent.
 */
export type DeletedCookie = { name: string; path: "/"; secure: true; sameSite: "lax" };

/** Something cookies can be set on and deleted from (a store or a response). */
export interface CookieJar {
  set(name: string, value: string, options: CookieOptions): unknown;
  delete(cookie: DeletedCookie): unknown;
}

const options = (httpOnly: boolean, expires: Date): CookieOptions => ({
  httpOnly,
  secure: true,
  sameSite: "lax",
  path: "/",
  expires,
});

const date = (iso: string | undefined, fallback: Date) => {
  const value = iso ? new Date(iso) : undefined;
  return value && !Number.isNaN(value.getTime()) ? value : fallback;
};

/** The payload of a JWT (not verified), or null. */
export const tokenPayload = (token: string | undefined): Record<string, unknown> | null => {
  try {
    const payload = token?.split(".")[1];
    if (!payload) return null;
    const value: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

/** The `exp` of a JWT (not verified) as a time, or null. */
export const tokenExpiry = (token: string | undefined): Date | null => {
  const exp = tokenPayload(token)?.exp;
  return typeof exp === "number" ? new Date(exp * 1000) : null;
};

/** Whether a token expiring at `expiry` should be renewed before use now. */
export const needsRenewal = (expiry: Date | null, now: number = Date.now()) =>
  !expiry || expiry.getTime() - now <= RENEW_MARGIN_SECONDS * 1000;

/**
 * The cookies to write for tokens from login, sign-up or refresh, with the
 * session's CSRF token. The refresh cookie is written only when the tokens
 * carry a refresh token: a renewal that did not rotate leaves it alone (a
 * parallel renewal may have set the rotated one). The legacy readable token
 * cookie is deleted (an expired write) every time.
 */
export const sessionCookieWrites = (
  tokens: Pick<
    SessionTokens,
    "accessToken" | "accessTokenExpiresAt" | "refreshToken" | "refreshTokenExpiresAt"
  > & { username?: string | null },
  csrfToken: string
): CookieWrite[] => {
  const accessExpires = date(
    tokens.accessTokenExpiresAt,
    tokenExpiry(tokens.accessToken) ?? new Date(Date.now() + 15 * 60 * 1000)
  );
  const sessionExpires = date(tokens.refreshTokenExpiresAt, accessExpires);
  const writes: CookieWrite[] = [
    { name: ACCESS_COOKIE, value: tokens.accessToken, options: options(true, accessExpires) },
    { name: CSRF_COOKIE, value: csrfToken, options: options(false, sessionExpires) },
    { name: STATUS_COOKIE, value: "authenticated", options: options(false, sessionExpires) },
  ];
  if (tokens.refreshToken)
    writes.push({
      name: REFRESH_COOKIE,
      value: tokens.refreshToken,
      options: options(true, sessionExpires),
    });
  // The name only when the auth API answered one; otherwise a name left by
  // an earlier session is deleted, so a wrong name is never shown.
  writes.push(
    tokens.username
      ? { name: USERNAME_COOKIE, value: tokens.username, options: options(true, sessionExpires) }
      : { name: USERNAME_COOKIE, value: "", options: options(true, new Date(0)) }
  );
  for (const name of LEGACY_COOKIES)
    writes.push({ name, value: "", options: options(false, new Date(0)) });
  return writes;
};

export const applyCookies = (jar: CookieJar, writes: CookieWrite[]) => {
  for (const { name, value, options: cookieOptions } of writes)
    jar.set(name, value, cookieOptions);
};

export const clearSessionCookies = (jar: CookieJar) => {
  for (const name of SESSION_COOKIES) jar.delete({ name, path: "/", secure: true, sameSite: "lax" });
};
