/**
 * The browser's side of the CSRF protection: state-changing calls to this
 * app's routes repeat the session's CSRF token, read from the readable
 * CSRF_TOKEN cookie, in the X-CSRF-Token header. The token is not a
 * credential (it is useless without the httpOnly session cookies, and
 * another site cannot read it); it proves the call comes from a page of
 * this site. It is read at every call, so a call after a renewal or a new
 * login always sends the current one.
 */
import {
  CSRF_HEADER,
  CSRF_TOKEN_COOKIE,
  isSafeMethod,
} from "@nizar-repo/auth-types/security/cookies";

/** The CSRF token from the readable cookie, or null. */
export const readCsrfToken = (): string | null => {
  if (typeof document === "undefined") return null;
  for (const pair of document.cookie.split(";")) {
    const [name, ...rest] = pair.trim().split("=");
    if (name === CSRF_TOKEN_COOKIE) return rest.join("=") || null;
  }
  return null;
};

/** `init` with the X-CSRF-Token header added when its method may change state. */
export const withCsrf = (init: RequestInit = {}): RequestInit => {
  if (isSafeMethod(init.method ?? "GET")) return init;
  const token = readCsrfToken();
  if (!token) return init;
  const headers = new Headers(init.headers);
  headers.set(CSRF_HEADER, token);
  return { ...init, headers };
};
