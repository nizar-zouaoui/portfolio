import { NextRequest, NextResponse } from "next/server";

import { redirectAuth, siteOrigin } from "./helpers/authRedirection";
import { resolveProxySession } from "./helpers/session-management";
import {
  applyCookies,
  clearSessionCookies,
  CookieWrite,
  LEGACY_COOKIES,
} from "./helpers/session-management/cookies";
/**
 * Pages anyone may open. /confirm-email too: a confirmation link may be
 * opened signed out, or in another browser. /forgot-password and
 * /reset-password: whoever forgot their password cannot sign in.
 */
export const publicPaths = [
  "/",
  "/about-us",
  "/doctors",
  "/confirm-email",
  "/forgot-password",
  "/reset-password",
];
// Any other path, an unknown one included, is private: a signed-out visitor
// is sent to sign in first; the page-not-found page (app/not-found.tsx)
// shows to a signed-in visitor, and under the public sections.
/** Public sections: every path under these is public too (/doctors/<slug>). */
export const publicPrefixes = ["/doctors/"];
export const authPaths = ["/login", "/sign-up"];
/**
 * Route handlers that check the session themselves and answer JSON (401
 * when signed out): a redirect to the login page would mean nothing to a
 * fetch. They renew an expired access token themselves too.
 */
export const selfCheckedApiPaths = [
  "/api/session",
  "/api/application",
  "/api/profile",
  "/api/bookings",
];
/** Route handlers under these prefixes check the session themselves too. */
export const selfCheckedApiPrefixes = [
  "/api/bookings/",
  "/api/session/",
  // /api/email/confirm needs no session; /api/email/resend and
  // /api/profile/email answer 401 without one.
  "/api/email/",
  "/api/profile/",
  // /api/password/forgot and /api/password/reset need no session.
  "/api/password/",
];

/**
 * The request as the page will see it: with the renewed cookies in its
 * Cookie header, so server code of this request reads the new tokens.
 */
const forwardWithCookies = (req: NextRequest, writes: CookieWrite[]) => {
  // RequestCookies.set rewrites the request's Cookie header (Next's own
  // pattern for passing changed cookies on to the page).
  for (const { name, value, options } of writes)
    if (options.expires.getTime() > Date.now()) req.cookies.set(name, value);
    else req.cookies.delete(name);
  return NextResponse.next({ request: { headers: new Headers(req.headers) } });
};

/**
 * Deletes the readable token cookie of earlier versions (LEGACY_COOKIES)
 * on any answer to a browser that still sends it, so no script can read a
 * token left over from before this version.
 */
const withoutLegacyCookies = (req: NextRequest, response: NextResponse) => {
  for (const name of LEGACY_COOKIES)
    if (req.cookies.has(name)) response.cookies.delete(name);
  return response;
};

// Next 16 renamed the middleware file convention to proxy (src/proxy.ts,
// exported function "proxy"). Proxy always runs on the Node.js runtime; the
// former middleware ran on the Edge runtime. The JWT check uses WebCrypto,
// which both runtimes provide.
export async function proxy(req: NextRequest) {
  if (
    selfCheckedApiPaths.includes(req.nextUrl.pathname) ||
    selfCheckedApiPrefixes.some((prefix) => req.nextUrl.pathname.startsWith(prefix))
  ) {
    return withoutLegacyCookies(req, NextResponse.next());
  }

  const { pathname } = req.nextUrl;
  const isPublicPath =
    publicPaths.includes(pathname) ||
    publicPrefixes.some((prefix) => pathname.startsWith(prefix));

  if (isPublicPath) {
    return withoutLegacyCookies(req, NextResponse.next());
  }

  const isAuthPath = authPaths.includes(req.nextUrl.pathname);

  try {
    // An expired access token is renewed here from the refresh cookie, so
    // a page keeps working for as long as the session lasts. The renewal
    // counts against the browser's own address (X-Forwarded-For).
    const session = await resolveProxySession(req.cookies, req.headers);
    let response = redirectAuth(req.url, session.authenticated, isAuthPath, req.headers.get("host"));
    if (session.writes) {
      if (response.headers.get("x-middleware-next"))
        response = forwardWithCookies(req, session.writes);
      applyCookies(response.cookies, session.writes);
    } else if (session.clear) {
      clearSessionCookies(response.cookies);
    }
    return withoutLegacyCookies(req, response);
  } catch (error) {
    return withoutLegacyCookies(req, NextResponse.redirect(new URL("/login", siteOrigin(req.url, req.headers.get("host")))));
  }
}

// The proxy stays out of the way of Next's own static files and of the site
// icon (src/app/icon.svg, served as /icon.svg): a signed-out browser asks
// for the icon on every page, and a redirect to the login page would leave
// the tab without one.
export const config = {
  matcher: ["/", "/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
