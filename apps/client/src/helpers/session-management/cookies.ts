/**
 * The session cookies, shared by the client and the dashboard (one origin
 * behind the gateway). Pure helpers: the proxy applies them to a
 * NextResponse, the route handlers to the `next/headers` cookie store.
 *
 * | Cookie         | Holds                | JavaScript | Expires                           |
 * | -------------- | -------------------- | ---------- | --------------------------------- |
 * | `AUTH_SESSION` | the access token     | no         | with the access token (15 min)    |
 * | `API_TOKEN`    | the access token     | yes        | with the access token (15 min)    |
 * | `AUTH_STATUS`  | "authenticated"      | yes        | with the session (30 days, slides)|
 * | `AUTH_REFRESH` | the refresh token    | no         | with the session (30 days, slides)|
 *
 * All are Secure, SameSite=Lax, Path=/. The refresh token is only ever in
 * `AUTH_REFRESH`, which no script can read; `API_TOKEN` stays readable
 * until the next package moves the access token to httpOnly only.
 */
import type { SessionTokens } from "@nizar-repo/auth-types";

export const ACCESS_COOKIE = "AUTH_SESSION";
export const API_TOKEN_COOKIE = "API_TOKEN";
export const STATUS_COOKIE = "AUTH_STATUS";
export const REFRESH_COOKIE = "AUTH_REFRESH";

/** Every session cookie, in the order they are cleared. */
export const SESSION_COOKIES = [
  ACCESS_COOKIE,
  API_TOKEN_COOKIE,
  STATUS_COOKIE,
  REFRESH_COOKIE,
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

/** Something cookies can be set on and deleted from (a store or a response). */
export interface CookieJar {
  set(name: string, value: string, options: CookieOptions): unknown;
  delete(name: string): unknown;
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

/** The `exp` of a JWT (not verified) as a time, or null. */
export const tokenExpiry = (token: string | undefined): Date | null => {
  try {
    const payload = token?.split(".")[1];
    if (!payload) return null;
    const { exp } = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { exp?: unknown };
    return typeof exp === "number" ? new Date(exp * 1000) : null;
  } catch {
    return null;
  }
};

/** Whether a token expiring at `expiry` should be renewed before use now. */
export const needsRenewal = (expiry: Date | null, now: number = Date.now()) =>
  !expiry || expiry.getTime() - now <= RENEW_MARGIN_SECONDS * 1000;

/**
 * The cookies to write for tokens from login, sign-up or refresh. The
 * refresh cookie is written only when the tokens carry a refresh token: a
 * renewal that did not rotate leaves it alone (a parallel renewal may have
 * set the rotated one).
 */
export const sessionCookieWrites = (
  tokens: Pick<
    SessionTokens,
    "accessToken" | "accessTokenExpiresAt" | "refreshToken" | "refreshTokenExpiresAt"
  >
): CookieWrite[] => {
  const accessExpires = date(
    tokens.accessTokenExpiresAt,
    tokenExpiry(tokens.accessToken) ?? new Date(Date.now() + 15 * 60 * 1000)
  );
  const sessionExpires = date(tokens.refreshTokenExpiresAt, accessExpires);
  const writes: CookieWrite[] = [
    { name: ACCESS_COOKIE, value: tokens.accessToken, options: options(true, accessExpires) },
    { name: API_TOKEN_COOKIE, value: tokens.accessToken, options: options(false, accessExpires) },
    { name: STATUS_COOKIE, value: "authenticated", options: options(false, sessionExpires) },
  ];
  if (tokens.refreshToken)
    writes.push({
      name: REFRESH_COOKIE,
      value: tokens.refreshToken,
      options: options(true, sessionExpires),
    });
  return writes;
};

export const applyCookies = (jar: CookieJar, writes: CookieWrite[]) => {
  for (const { name, value, options: cookieOptions } of writes)
    jar.set(name, value, cookieOptions);
};

export const clearSessionCookies = (jar: CookieJar) => {
  for (const name of SESSION_COOKIES) jar.delete(name);
};
