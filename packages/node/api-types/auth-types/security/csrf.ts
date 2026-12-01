/**
 * The session-bound CSRF token: the one implementation, shared by the APIs
 * (route-protection checks it) and the Next server (which sets it in the
 * readable CSRF_TOKEN cookie and checks it on its own routes).
 *
 *   key   = HMAC-SHA256(JWT secret, "dentini/csrf-token/v1")
 *   token = base64url(HMAC-SHA256(key, "sid:" + session id))   (43 characters)
 *
 * The key is derived from the JWT secret for this one purpose (domain
 * separation), so the token is never a MAC made with the JWT secret itself
 * and cannot be confused with a JWT signature. The token depends only on the
 * session id (`sid` claim of the access token, also the selector of the
 * refresh token), so it stays the same across renewals of one session and
 * is useless for any other session.
 *
 * It uses Web Crypto (`globalThis.crypto.subtle`), which Node (18+), the
 * Next server and browsers all provide: this package has no Node types and
 * must not depend on anything. Verification is `crypto.subtle.verify`, the
 * MAC check of the platform, which compares in constant time; no string or
 * byte comparison of the secret value is done here.
 */

/** Purpose label of the derived key; change the version to invalidate every token. */
export const CSRF_KEY_LABEL = "dentini/csrf-token/v1";

/** 32 bytes in base64url without padding. */
export const CSRF_TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;

const encoder = new TextEncoder();

const bytes = (text: string): Uint8Array<ArrayBuffer> =>
  new Uint8Array(encoder.encode(text));

const toBase64Url = (data: Uint8Array): string => {
  let binary = "";
  for (const byte of data) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const fromBase64Url = (value: string): Uint8Array<ArrayBuffer> => {
  const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
};

const hmacKey = (raw: Uint8Array<ArrayBuffer>, usage: "sign" | "verify") =>
  crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, [usage]);

const sidMessage = (sid: string) => bytes(`sid:${sid}`);

/** The derived key's bytes: HMAC-SHA256(secret, CSRF_KEY_LABEL). */
const derivedKey = async (secret: string): Promise<Uint8Array<ArrayBuffer>> => {
  const master = await hmacKey(bytes(secret), "sign");
  return new Uint8Array(await crypto.subtle.sign("HMAC", master, bytes(CSRF_KEY_LABEL)));
};

const usable = (secret: unknown, sid: unknown): secret is string =>
  typeof secret === "string" && secret.length > 0 && typeof sid === "string" && sid.length > 0;

/** The CSRF token of session `sid`. Throws without a secret or a session id. */
export const csrfTokenFor = async (secret: string, sid: string): Promise<string> => {
  if (!usable(secret, sid)) throw new Error("A CSRF token needs the secret and a session id");
  const key = await hmacKey(await derivedKey(secret), "sign");
  return toBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, sidMessage(sid))));
};

/**
 * Whether `presented` is the CSRF token of session `sid`. False (never a
 * throw) for anything else: no secret, no session id, not a string, not
 * exactly 43 base64url characters, a non-canonical encoding, or the token of
 * another session. The MAC is checked by `crypto.subtle.verify`.
 */
export const verifyCsrfToken = async (
  secret: string | undefined,
  sid: string | undefined,
  presented: unknown
): Promise<boolean> => {
  try {
    if (!usable(secret, sid)) return false;
    if (typeof presented !== "string" || !CSRF_TOKEN_SHAPE.test(presented)) return false;
    const mac = fromBase64Url(presented);
    // 43 characters carry 258 bits; only one spelling decodes to these 32
    // bytes and encodes back the same, so a token has exactly one form.
    if (mac.length !== 32 || toBase64Url(mac) !== presented) return false;
    const key = await hmacKey(await derivedKey(secret), "verify");
    return await crypto.subtle.verify("HMAC", key, mac, sidMessage(sid as string));
  } catch {
    return false;
  }
};
