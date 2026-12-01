import {
  allowedOrigins,
  DEFAULT_ALLOWED_ORIGIN,
} from "@nizar-repo/auth-types/security/origins";

import { NextResponse } from "next/server";

import { RETURN_PARAM, returnPathFrom, safeReturnPath } from "./returnPath";

/**
 * The origin absolute redirect targets are built on. The browser's host is
 * the `Host` header (the gateway passes it on as the client sent it, so it
 * can be forged); Next's own request URL names the Next server itself
 * (http://localhost:3001 behind the gateway). The host is used only when it
 * is the host of one of the site's configured origins (CORS_ORIGINS, else
 * the origin of BASE_URL: the same list as the CSRF check), with that
 * origin's scheme. Otherwise the first configured origin; only in
 * development with nothing configured, the request URL's origin (as before).
 */
export const siteOrigin = (
  requestUrl: string,
  hostHeader: string | null | undefined,
  env: Record<string, string | undefined> = process.env
): string => {
  let allowed: string[];
  try {
    allowed = allowedOrigins(env);
  } catch {
    allowed = [DEFAULT_ALLOWED_ORIGIN];
  }
  const requested = new URL(requestUrl);
  const host = (hostHeader ?? requested.host).trim().toLowerCase();
  const listed = allowed.find((origin) => new URL(origin).host === host);
  if (listed) return listed;
  const configured = Boolean(env.CORS_ORIGINS?.trim() || env.BASE_URL?.trim());
  if (configured || env.NODE_ENV === "production") return allowed[0];
  return requested.origin;
};

/**
 * Where the proxy sends a request, by session and page:
 * - signed out, on a private page: to the login page, with the page asked
 *   for as the return path (?next=), so login comes back to it;
 * - signed in, on the login or sign-up page: to its validated return path
 *   (?next=, same-site paths only), or home;
 * - otherwise: through.
 */
export const redirectAuth = (
  url: string,
  isAuth: boolean,
  isAuthPath: boolean,
  hostHeader?: string | null
) => {
  const requested = new URL(url);
  const origin = siteOrigin(url, hostHeader);
  if (!isAuth) {
    if (isAuthPath) {
      return NextResponse.next();
    }
    const login = new URL("/login", origin);
    const back = safeReturnPath(`${requested.pathname}${requested.search}`);
    if (back && back !== "/") login.searchParams.set(RETURN_PARAM, back);
    return NextResponse.redirect(login);
  }
  if (isAuth && isAuthPath) {
    return NextResponse.redirect(new URL(returnPathFrom(requested.searchParams) ?? "/", origin));
  }
  return NextResponse.next();
};
