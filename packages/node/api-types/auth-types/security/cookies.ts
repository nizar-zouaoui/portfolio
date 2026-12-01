/**
 * The session cookies the Next client sets on the site's one origin (the
 * gateway), and the parser the APIs and the Next server read them with.
 *
 * | Cookie                | Holds                                  | JavaScript |
 * | --------------------- | -------------------------------------- | ---------- |
 * | `__Host-AUTH_SESSION` | the access token                       | no         |
 * | `__Host-AUTH_REFRESH` | the refresh token                      | no         |
 * | `__Host-CSRF_TOKEN`   | the session's CSRF token (not secret)  | yes        |
 * | `__Host-AUTH_STATUS`  | "authenticated" (a hint for the pages) | yes        |
 *
 * The `__Host-` prefix makes browsers accept these cookies only when they
 * are Secure, have `Path=/` and no `Domain`, and are set by this exact host
 * over HTTPS: a sibling subdomain or a plain-HTTP response cannot plant a
 * session cookie of its own (P29 round 2).
 *
 * Pure code, no Node or browser API: shared by route-protection (the APIs),
 * the Next server and, for the readable CSRF cookie's name, browser code.
 */

/** The access token (httpOnly). The APIs read it when no Bearer header is sent. */
export const ACCESS_TOKEN_COOKIE = "__Host-AUTH_SESSION";
/** The refresh token (httpOnly). Only the Next server reads it. */
export const REFRESH_TOKEN_COOKIE = "__Host-AUTH_REFRESH";
/** The session's CSRF token: readable on purpose, it is not a credential. */
export const CSRF_TOKEN_COOKIE = "__Host-CSRF_TOKEN";
/** "authenticated" while a session exists: a readable hint, never trusted. */
export const AUTH_STATUS_COOKIE = "__Host-AUTH_STATUS";

/**
 * Names of earlier versions, never read and only ever deleted from browsers
 * that still send them: the unprefixed session cookies and the readable
 * copy of the access token.
 */
export const LEGACY_SESSION_COOKIES: readonly string[] = [
  "AUTH_SESSION",
  "AUTH_REFRESH",
  "CSRF_TOKEN",
  "AUTH_STATUS",
  "API_TOKEN",
];

/** The request header that must repeat the CSRF token on state-changing calls. */
export const CSRF_HEADER = "X-CSRF-Token";

/** Methods that never change state: no CSRF check. */
export const SAFE_METHODS: readonly string[] = ["GET", "HEAD", "OPTIONS"];

export const isSafeMethod = (method: string | undefined) =>
  SAFE_METHODS.indexOf(String(method ?? "").toUpperCase()) !== -1;

/**
 * Parses a `Cookie` request header (`a=1; b=2`) into every value of every
 * name, in order. Names are case-sensitive and kept as sent; a value wrapped
 * in double quotes is unwrapped; nothing is URL-decoded (the session cookies
 * hold only URL-safe characters). Pairs without "=" or without a name are
 * skipped. Several `Cookie` headers arrive joined with "; " (Node does that),
 * so they parse as one.
 *
 * A name can appear more than once (a cookie set for another path or
 * domain): the caller decides what that means. For the session cookies it
 * means "refuse" (see `singleCookie`).
 */
export const parseCookieHeader = (
  header: string | null | undefined
): Map<string, string[]> => {
  const cookies = new Map<string, string[]>();
  if (typeof header !== "string" || header === "") return cookies;
  for (const pair of header.split(";")) {
    const equals = pair.indexOf("=");
    if (equals < 0) continue;
    const name = pair.slice(0, equals).trim();
    if (!name) continue;
    let value = pair.slice(equals + 1).trim();
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"'))
      value = value.slice(1, -1);
    const values = cookies.get(name);
    if (values) values.push(value);
    else cookies.set(name, [value]);
  }
  return cookies;
};

export type SingleCookie =
  | { status: "absent" }
  /** Sent more than once: which one the server set cannot be known. */
  | { status: "duplicate" }
  | { status: "present"; value: string };

/**
 * One cookie of a parsed header. An empty value counts as absent. More than
 * one occurrence (even with equal values) is "duplicate": a second cookie of
 * the same name can only come from another path or domain, that is from
 * someone other than this site's session code, so callers fail closed.
 */
export const singleCookie = (
  cookies: Map<string, string[]>,
  name: string
): SingleCookie => {
  const values = cookies.get(name) ?? [];
  if (values.length > 1) return { status: "duplicate" };
  if (values.length === 0 || values[0] === "") return { status: "absent" };
  return { status: "present", value: values[0] };
};
