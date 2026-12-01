/**
 * CORS options for the four APIs, from the site's origins.
 *
 *   import cors from "cors";
 *   import { allowedOrigins } from "@nizar-repo/auth-types/security/origins";
 *   import { corsOptionsFor } from "@nizar-repo/custom-router/cors";
 *   app.use(cors(corsOptionsFor(allowedOrigins(process.env))));
 *
 * The list itself (`CORS_ORIGINS`, else the origin of `BASE_URL`, else
 * `https://localhost:3000`) is computed by `allowedOrigins` in
 * `@nizar-repo/auth-types/security/origins`, the same list the APIs' CSRF
 * check and the Next server's origin check use. The pages and the APIs share
 * one origin behind the gateway, so browsers need no CORS at all; the list
 * holds only the site's own origins.
 *
 * - A request whose `Origin` is on the list gets
 *   `Access-Control-Allow-Origin: <that origin>` and
 *   `Access-Control-Allow-Credentials: true`; its preflight `OPTIONS` is
 *   answered 204 by `cors`.
 * - A request from any other origin gets no CORS header at all (in
 *   particular never `Access-Control-Allow-Credentials`): the browser then
 *   refuses to give the response to the page, and refuses to send a
 *   preflighted request (one with `X-CSRF-Token`, a JSON body or a method
 *   other than GET, HEAD and POST). Its preflight `OPTIONS` reaches the app
 *   like any other request (Express answers 200 with an `Allow` header for a
 *   known path, 404 JSON otherwise), without CORS headers, so the browser
 *   stops. A simple cross-site request is not refused here: the CSRF check
 *   of route-protection refuses it when it relies on the session cookie.
 * - A request without `Origin` (curl, server-to-server calls, a same-origin
 *   GET) gets no CORS header and works as before.
 *
 * The shape returned is the subset of the `cors` package's options that is
 * used, so this package does not depend on `cors`.
 */

export type CorsOriginCallback = (
  error: Error | null,
  allow?: string | false
) => void;

export interface CorsAllowListOptions {
  origin: (
    requestOrigin: string | undefined,
    callback: CorsOriginCallback
  ) => void;
  credentials: true;
}

/** Options for `cors()` that allow exactly the origins in `allowed` (already normalised). */
export const corsOptionsFor = (allowed: readonly string[]): CorsAllowListOptions => {
  if (allowed.length === 0 || allowed.includes("*"))
    throw new Error("CORS needs a list of origins, never '*' (the APIs send credentials)");
  const origins = new Set(allowed);
  return {
    origin: (requestOrigin, callback) =>
      callback(
        null,
        requestOrigin !== undefined && origins.has(requestOrigin) ? requestOrigin : false
      ),
    credentials: true,
  };
};
