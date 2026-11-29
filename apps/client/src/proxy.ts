import { NextRequest, NextResponse } from "next/server";

import { redirectAuth } from "./helpers/authRedirection";
import { isAuthenticated } from "./helpers/authStatus.server";
export const publicPaths = ["/", "/about-us"];
export const authPaths = ["/login", "/sign-up"];

// Next 16 renamed the middleware file convention to proxy (src/proxy.ts,
// exported function "proxy"). Proxy always runs on the Node.js runtime; the
// former middleware ran on the Edge runtime. The JWT check uses WebCrypto,
// which both runtimes provide.
export async function proxy(req: NextRequest) {
  if (req.nextUrl.pathname === "/api/session") {
    return NextResponse.next();
  }

  const isPublicPath = publicPaths.includes(req.nextUrl.pathname);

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
