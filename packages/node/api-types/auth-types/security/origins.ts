/**
 * The site's own origins: the one allow-list behind the APIs' CORS headers
 * (custom-router/cors.ts), the APIs' CSRF origin check (route-protection) and
 * the Next server's origin check on its own routes.
 *
 * `CORS_ORIGINS` is a comma-separated list of origins (scheme, host and port,
 * for example `https://localhost:3000,https://clinic.example.com`). When it
 * is unset or empty, the origin of `BASE_URL` is the only one, or
 * `https://localhost:3000` when `BASE_URL` is unset too. `*` and anything
 * that is not an http(s) origin throw, so a misconfigured app fails at
 * start-up.
 *
 * Pure code: callers pass the environment (`process.env`).
 */

export const DEFAULT_ALLOWED_ORIGIN = "https://localhost:3000";

export type Environment = Record<string, string | undefined>;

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
export const allowedOrigins = (env: Environment): string[] => {
  const listed = (env.CORS_ORIGINS ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (listed.length === 0) {
    const base = env.BASE_URL?.trim();
    return [base ? toOrigin(base, "BASE_URL") : DEFAULT_ALLOWED_ORIGIN];
  }
  if (listed.indexOf("*") !== -1)
    throw new Error(
      "CORS_ORIGINS: '*' is not allowed (the APIs send credentials); list the origins"
    );
  return [...new Set(listed.map((entry) => toOrigin(entry)))];
};

/**
 * Whether a request's `Origin` header is one of `allowed`, exactly. Browsers
 * send the serialised origin (lower-case host, no default port), which is
 * what `toOrigin` produces. A missing header, `null` (an opaque origin) or
 * several joined values are never allowed.
 */
export const isAllowedOrigin = (origin: unknown, allowed: readonly string[]) =>
  typeof origin === "string" && origin !== "" && allowed.indexOf(origin) !== -1;

/**
 * The `Sec-Fetch-Site` rule: when a browser sends it, it must say
 * `same-origin`; when it is missing (older browsers, non-browser clients),
 * the `Origin` check alone decides.
 */
export const isSameOriginFetch = (secFetchSite: unknown) =>
  secFetchSite === undefined || secFetchSite === null || secFetchSite === "same-origin";
