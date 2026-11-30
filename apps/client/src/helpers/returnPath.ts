/**
 * The "come back here afterwards" path carried in the address (?next=...)
 * through login, sign-up and the profile page. Only a path of this site is
 * ever followed: never another origin, never a protocol-relative "//host",
 * never a backslash trick, never the login or sign-up page itself.
 */

/** The query parameter that carries the return path. */
export const RETURN_PARAM = "next";

/** Longest return path accepted. */
export const RETURN_PATH_MAX = 2000;

const BASE = "https://dentini.invalid";
const LOOPING_PATHS = ["/login", "/sign-up"];

/**
 * `value` as a same-site path ("/book?doctor=a&act=b"), or null when it is
 * not one. The path, query and fragment are kept as they were sent.
 */
export const safeReturnPath = (value: unknown): string | null => {
  if (typeof value !== "string" || value.length === 0 || value.length > RETURN_PATH_MAX)
    return null;
  // A path of this site starts with exactly one "/" and holds no backslash
  // (browsers read "/\host" as "//host") and no control character or space.
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (
    value.includes("\\") ||
    [...value].some((char) => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127)
  )
    return null;
  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;
  if (LOOPING_PATHS.includes(url.pathname)) return null;
  return `${url.pathname}${url.search}${url.hash}`;
};

/** The return path of a query (`?next=`), validated, or null. */
export const returnPathFrom = (
  params: URLSearchParams | Record<string, string | string[] | undefined>
): string | null => {
  const raw =
    params instanceof URLSearchParams
      ? params.getAll(RETURN_PARAM)
      : ([] as string[]).concat(params[RETURN_PARAM] ?? []);
  return raw.length === 1 ? safeReturnPath(raw[0]) : null;
};

/** The return path of the page's own address (browser only), or null. */
export const returnPathFromLocation = (): string | null => {
  if (typeof window === "undefined") return null;
  return returnPathFrom(new URLSearchParams(window.location.search));
};

/** `page` with the return path attached, when there is a valid one. */
export const withReturnPath = (page: string, next: string | null | undefined) => {
  const safe = safeReturnPath(next);
  if (!safe) return page;
  const query = new URLSearchParams({ [RETURN_PARAM]: safe });
  return `${page}${page.includes("?") ? "&" : "?"}${query.toString()}`;
};

export const loginHref = (next?: string | null) => withReturnPath("/login", next);
export const signUpHref = (next?: string | null) => withReturnPath("/sign-up", next);
