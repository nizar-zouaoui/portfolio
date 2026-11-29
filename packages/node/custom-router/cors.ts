/**
 * CORS allow-list shared by the three APIs.
 *
 *   import cors from "cors";
 *   import { corsOptionsFromEnv } from "@nizar-repo/custom-router/cors";
 *   app.use(cors(corsOptionsFromEnv()));
 *
 * `CORS_ORIGINS` is a comma-separated list of origins (scheme, host and port,
 * for example `https://localhost:3000,https://clinic.example.com`). When it is
 * unset or empty, the origin of `BASE_URL` is allowed, or
 * `https://localhost:3000` when `BASE_URL` is unset too.
 *
 * - A request whose `Origin` is on the list gets
 *   `Access-Control-Allow-Origin: <that origin>` and
 *   `Access-Control-Allow-Credentials: true`; its preflight `OPTIONS` is
 *   answered 204 by `cors`.
 * - A request from any other origin gets no CORS header at all and is handled
 *   as usual (it is not an error response): the browser then refuses to give
 *   the response to the page. Its preflight `OPTIONS` reaches the app like any
 *   other request (Express answers 200 with an `Allow` header for a known
 *   path, 404 JSON otherwise), without CORS headers, so the browser stops.
 * - A request without `Origin` (curl, server-to-server calls, a same-origin
 *   GET) gets no CORS header and works as before.
 *
 * The shape returned is the subset of the `cors` package's options that is
 * used, so this package does not depend on `cors`.
 */

export const DEFAULT_CORS_ORIGIN = "https://localhost:3000";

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

/** `https://Example.com:443/path` -> `https://example.com`; throws on anything that is not an http(s) origin. */
export const toOrigin = (value: string, variable = "CORS_ORIGINS"): string => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(
      `${variable}: "${value}" is not an origin (expected for example https://localhost:3000)`
    );
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new Error(`${variable}: "${value}" must start with https:// or http://`);
  return url.origin;
};

/** The allowed origins, normalised and without duplicates. */
export const allowedCorsOrigins = (
  env: NodeJS.ProcessEnv = process.env
): string[] => {
  const listed = (env.CORS_ORIGINS ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (listed.length === 0) {
    const fallback = env.BASE_URL?.trim()
      ? toOrigin(env.BASE_URL.trim(), "BASE_URL")
      : DEFAULT_CORS_ORIGIN;
    return [fallback];
  }
  if (listed.includes("*"))
    throw new Error(
      "CORS_ORIGINS: '*' is not allowed (the APIs send credentials); list the origins"
    );
  return [...new Set(listed.map((entry) => toOrigin(entry)))];
};

/**
 * Options for `cors()`. Reads the environment once, when called, and throws
 * on an invalid entry so a misconfigured API fails at start-up.
 */
export const corsOptionsFromEnv = (
  env: NodeJS.ProcessEnv = process.env
): CorsAllowListOptions => {
  const allowed = new Set(allowedCorsOrigins(env));
  return {
    origin: (requestOrigin, callback) =>
      callback(
        null,
        requestOrigin !== undefined && allowed.has(requestOrigin)
          ? requestOrigin
          : false
      ),
    credentials: true,
  };
};
