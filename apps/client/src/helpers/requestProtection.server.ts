// Server code only: the cross-site request forgery (CSRF) check of this
// app's own state-changing routes, the counterpart of route-protection's
// check in the APIs. Every route handler for POST, PUT, PATCH or DELETE
// calls `refuseCrossSite` first (a test enumerates the route files).
import {
  ACCESS_TOKEN_COOKIE,
  CSRF_HEADER,
  isSafeMethod,
  parseCookieHeader,
  REFRESH_TOKEN_COOKIE,
  singleCookie,
} from "@nizar-repo/auth-types/security/cookies";
import { verifyCsrfToken } from "@nizar-repo/auth-types/security/csrf";
import {
  allowedOrigins,
  isAllowedOrigin,
  isSameOriginFetch,
} from "@nizar-repo/auth-types/security/origins";
import "server-only";

import { NextResponse } from "next/server";

import { jwtSecret } from "./authStatus.server";
import { verifiedJwtPayload } from "./verify-jwt";

/** The one message of every refusal (the same as the APIs'). */
export const CSRF_REFUSED_MESSAGE = "Request refused: cross-site request check failed";

/**
 * The refresh token's shape: <session id (24 hex)>.<generation>.<secret>.<MAC>
 * (the auth API checks the MAC; here only the session id is taken).
 */
const REFRESH_TOKEN_SHAPE =
  /^([0-9a-f]{24})\.(?:0|[1-9][0-9]{0,8})\.[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/;

export type SessionId =
  | { status: "none" }
  | { status: "known"; sid: string }
  /** Session cookies are there but name no usable session: refuse. */
  | { status: "unusable" };

/**
 * The session a request's cookies belong to, for the CSRF check: the `sid`
 * of the access cookie when its signature is valid (also once expired: the
 * session outlives its 15-minute tokens), else the session id that the
 * refresh cookie starts with. No session cookie at all: "none". A duplicated
 * session cookie, cookies that name no session, or an access cookie and a
 * refresh cookie of two different sessions: "unusable" (fail closed).
 */
export const sessionIdOfCookies = async (
  cookieHeader: string | null,
  secret: string | undefined
): Promise<SessionId> => {
  const cookies = parseCookieHeader(cookieHeader);
  const access = singleCookie(cookies, ACCESS_TOKEN_COOKIE);
  const refresh = singleCookie(cookies, REFRESH_TOKEN_COOKIE);
  if (access.status === "duplicate" || refresh.status === "duplicate") return { status: "unusable" };
  if (access.status === "absent" && refresh.status === "absent") return { status: "none" };
  if (!secret) return { status: "unusable" };

  const payload =
    access.status === "present"
      ? await verifiedJwtPayload(access.value, secret, { allowExpired: true })
      : null;
  const fromAccess = typeof payload?.sid === "string" && payload.sid ? payload.sid : undefined;
  const fromRefresh =
    refresh.status === "present" ? REFRESH_TOKEN_SHAPE.exec(refresh.value)?.[1] : undefined;

  if (fromAccess && fromRefresh && fromAccess !== fromRefresh) return { status: "unusable" };
  const sid = fromAccess ?? fromRefresh;
  return sid ? { status: "known", sid } : { status: "unusable" };
};

const refused = () => NextResponse.json({ message: CSRF_REFUSED_MESSAGE }, { status: 403 });

/**
 * The CSRF check of a route handler, or null when the request may go on.
 *
 * - GET, HEAD and OPTIONS: never checked (they must not change state).
 * - Always: `Origin` must be one of the site's origins (CORS_ORIGINS, else
 *   the origin of BASE_URL; the same list as the APIs'), a missing `Origin`
 *   is refused, and `Sec-Fetch-Site`, when sent, must be `same-origin`. This
 *   alone protects login and sign-up, where no session exists yet (login
 *   CSRF: another site signing the visitor in to an account it chose).
 * - When the request carries session cookies (`session: "check"`):
 *   `X-CSRF-Token` must be the CSRF token of that session
 *   (auth-types/security/csrf.ts, a constant-time MAC check).
 *
 * A refusal is a 403 `{ message }` with one fixed message.
 */
export const refuseCrossSite = async (
  req: Request,
  { session }: { session: "check" | "ignore" } = { session: "check" }
): Promise<NextResponse | null> => {
  if (isSafeMethod(req.method)) return null;
  const headers = req.headers;
  let allowed: string[];
  try {
    allowed = allowedOrigins(process.env);
  } catch {
    return refused();
  }
  if (!isAllowedOrigin(headers.get("origin"), allowed)) return refused();
  if (!isSameOriginFetch(headers.get("sec-fetch-site") ?? undefined)) return refused();
  if (session === "ignore") return null;

  const secret = jwtSecret();
  const sessionId = await sessionIdOfCookies(headers.get("cookie"), secret);
  if (sessionId.status === "none") return null;
  if (sessionId.status === "unusable") return refused();
  const valid = await verifyCsrfToken(secret, sessionId.sid, headers.get(CSRF_HEADER));
  return valid ? null : refused();
};
