/**
 * Where an API request's access token comes from, and the cross-site request
 * forgery (CSRF) check for tokens the browser sent by itself.
 *
 * Token source, in this order:
 * 1. An `Authorization` header. When the header is there at all, it decides:
 *    it must be `Bearer <jwt>` with a valid token, or the request is a 401;
 *    the cookie is not looked at. Service tokens, the Next server's own
 *    calls, tests and API clients use it. A browser page cannot make another
 *    site's page send it, so it needs no CSRF check.
 * 2. Otherwise the httpOnly `AUTH_SESSION` cookie, which browsers send to
 *    the APIs because the pages and the APIs share the gateway's origin.
 *    Sent more than once (another path or domain set one too): 401. Absent:
 *    401 "Authorization header is required", as before.
 *
 * CSRF check, only when the token came from the cookie and the method is not
 * GET, HEAD or OPTIONS (which never change state in these APIs); every
 * failure is a 403 with one fixed message:
 * - `Origin` must be one of the site's origins (CORS_ORIGINS, else the origin
 *   of BASE_URL; see auth-types/security/origins.ts); a missing `Origin` is
 *   refused;
 * - `Sec-Fetch-Site`, when sent, must be `same-origin`;
 * - the token must carry a session id (`sid`), and `X-CSRF-Token` must be that
 *   session's CSRF token (auth-types/security/csrf.ts), checked with the
 *   platform's MAC verification (constant time).
 */
import {
  ACCESS_TOKEN_COOKIE,
  isSafeMethod,
  parseCookieHeader,
  singleCookie,
} from "@nizar-repo/auth-types/security/cookies";
import { verifyCsrfToken } from "@nizar-repo/auth-types/security/csrf";
import {
  allowedOrigins,
  isAllowedOrigin,
  isSameOriginFetch,
} from "@nizar-repo/auth-types/security/origins";
import { Request } from "express";
import createError from "http-errors";

import {
  JWT_SHAPE,
  validateAuthHeader,
  validateJWTConfig,
  verifyAccessToken,
} from "./secureJWT";
import { TokenPayloadType } from "./tokenPayloadType";

/**
 * What reading the token and checking CSRF use of a request: its headers and
 * method. Every Express `Request`, whatever its params, body and query
 * types, is one.
 */
export type TokenRequest = Pick<Request, "headers" | "method">;

/** The one message of every refused CSRF check. */
export const CSRF_REFUSED_MESSAGE = "Request refused: cross-site request check failed";

export type TokenSource = "header" | "cookie";

/** The request's access token and where it came from; 401 when there is none or it is malformed. */
export const requestToken = (req: TokenRequest): { token: string; source: TokenSource } => {
  if (req.headers.authorization !== undefined)
    return { token: validateAuthHeader(req.headers.authorization), source: "header" };

  const cookie = singleCookie(parseCookieHeader(req.headers.cookie), ACCESS_TOKEN_COOKIE);
  if (cookie.status === "duplicate") throw createError(401, "Invalid session cookie");
  if (cookie.status === "absent") throw createError(401, "Authorization header is required");
  if (!JWT_SHAPE.test(cookie.value)) throw createError(401, "Invalid token");
  return { token: cookie.value, source: "cookie" };
};

const refuse = () => createError(403, CSRF_REFUSED_MESSAGE);

/**
 * The CSRF check of a cookie-authenticated, state-changing request (see the
 * top of this file). Resolves when it passes; rejects with the 403 otherwise.
 */
export const checkCsrf = async (
  req: TokenRequest,
  payload: TokenPayloadType,
  env: Record<string, string | undefined> = process.env
): Promise<void> => {
  if (!isAllowedOrigin(req.headers.origin, allowedOrigins(env))) throw refuse();
  if (!isSameOriginFetch(req.headers["sec-fetch-site"])) throw refuse();
  if (!payload.sid) throw refuse();
  const presented = req.headers["x-csrf-token"];
  if (!(await verifyCsrfToken(validateJWTConfig().secret, payload.sid, presented)))
    throw refuse();
};

/**
 * The verified token payload of a request: the token from the header or the
 * cookie (401 when missing or invalid), then, for a cookie and a method that
 * may change state, the CSRF check (403).
 */
export const authenticateRequest = async (req: TokenRequest): Promise<TokenPayloadType> => {
  const { token, source } = requestToken(req);
  const payload = verifyAccessToken(token);
  if (source === "cookie" && !isSafeMethod(req.method)) await checkCsrf(req, payload);
  return payload;
};
