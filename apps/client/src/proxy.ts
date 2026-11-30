import { NextRequest, NextResponse } from "next/server";

import { redirectAuth } from "./helpers/authRedirection";
import { isAuthenticated } from "./helpers/authStatus.server";
export const publicPaths = ["/", "/about-us", "/doctors"];
/** Public sections: every path under these is public too (/doctors/<slug>). */
export const publicPrefixes = ["/doctors/"];
export const authPaths = ["/login", "/sign-up"];
/**
 * Route handlers that check the session themselves and answer JSON (401
 * when signed out): a redirect to the login page would mean nothing to a
 * fetch.
 */
export const selfCheckedApiPaths = [
  "/api/session",
  "/api/application",
  "/api/profile",
  "/api/bookings",
];
/** Route handlers under these prefixes check the session themselves too. */
export const selfCheckedApiPrefixes = ["/api/bookings/"];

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
    const authenticated = await isAuthenticated();
    return redirectAuth(req.url, authenticated, isAuthPath);
  } catch (error) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
}

export const config = {
  matcher: ["/", "/((?!_next/static|_next/image|favicon.ico).*)"],
};
