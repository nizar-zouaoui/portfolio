import { NextRequest, NextResponse } from "next/server";

import { redirectAuth } from "./helpers/authRedirection";
import { resolveProxySession } from "./helpers/session-management";
import {
  applyCookies,
  clearSessionCookies,
  CookieWrite,
} from "./helpers/session-management/cookies";
export const publicPaths = ["/", "/about-us", "/doctors"];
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
export const selfCheckedApiPrefixes = ["/api/bookings/", "/api/session/"];

/**
 * The request as the page will see it: with the renewed cookies in its
 * Cookie header, so server code of this request reads the new tokens.
 */
const forwardWithCookies = (req: NextRequest, writes: CookieWrite[]) => {
  // RequestCookies.set rewrites the request's Cookie header (Next's own
  // pattern for passing changed cookies on to the page).
  for (const { name, value } of writes) req.cookies.set(name, value);
  return NextResponse.next({ request: { headers: new Headers(req.headers) } });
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
    return NextResponse.next();
  }

  const { pathname } = req.nextUrl;
  const isPublicPath =
    publicPaths.includes(pathname) ||
    publicPrefixes.some((prefix) => pathname.startsWith(prefix));

  if (isPublicPath) {
    return NextResponse.next();
  }

  const isAuthPath = authPaths.includes(req.nextUrl.pathname);

  try {
    // An expired access token is renewed here from the refresh cookie, so
    // a page keeps working for as long as the session lasts.
    const session = await resolveProxySession(req.cookies);
    let response = redirectAuth(req.url, session.authenticated, isAuthPath);
    if (session.writes) {
      if (response.headers.get("x-middleware-next"))
        response = forwardWithCookies(req, session.writes);
      applyCookies(response.cookies, session.writes);
    } else if (session.clear) {
      clearSessionCookies(response.cookies);
    }
    return response;
  } catch (error) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
}

export const config = {
  matcher: ["/", "/((?!_next/static|_next/image|favicon.ico).*)"],
};
