import { NextResponse } from "next/server";

import { RETURN_PARAM, returnPathFrom, safeReturnPath } from "./returnPath";

/**
 * Where the proxy sends a request, by session and page:
 * - signed out, on a private page: to the login page, with the page asked
 *   for as the return path (?next=), so login comes back to it;
 * - signed in, on the login or sign-up page: to its validated return path
 *   (?next=, same-site paths only), or home;
 * - otherwise: through.
 */
export const redirectAuth = (url: string, isAuth: boolean, isAuthPath: boolean) => {
  const requested = new URL(url);
  if (!isAuth) {
    if (isAuthPath) {
      return NextResponse.next();
    }
    const login = new URL("/login", url);
    const back = safeReturnPath(`${requested.pathname}${requested.search}`);
    if (back && back !== "/") login.searchParams.set(RETURN_PARAM, back);
    return NextResponse.redirect(login);
  }
  if (isAuth && isAuthPath) {
    return NextResponse.redirect(new URL(returnPathFrom(requested.searchParams) ?? "/", url));
  }
  return NextResponse.next();
};
