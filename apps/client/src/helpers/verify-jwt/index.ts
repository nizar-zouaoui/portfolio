// Server code only (the proxy, the route handlers): browser code never
// holds a token to check.
import "server-only";

const encoder = new TextEncoder();

/** base64url (the JWT alphabet, no padding) to bytes; throws on bad input. */
const base64UrlToBytes = (value: string): Uint8Array<ArrayBuffer> => {
  // The proxy runs on Node.js, whose atob() rejects the base64url alphabet
  // ("-", "_") that JWT parts use, so map it to standard base64.
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
};

const parseJsonPart = (value: string): unknown =>
  JSON.parse(new TextDecoder().decode(base64UrlToBytes(value)));

/**
 * The payload of an HS256 JWT whose signature is valid for `secret`, or
 * null: three parts, header algorithm HS256, a valid HMAC signature, a JSON
 * object payload with a numeric `exp`, and (unless `allowExpired`) that `exp`
 * in the future. Never throws. `allowExpired` is for reading the session id
 * of a session whose access token just expired (the CSRF check); it never
 * makes a token usable. `token` is `unknown` because the function checks it
 * itself: anything that is not a string is simply not a token.
 */
export async function verifiedJwtPayload(
  token: unknown,
  secret: string,
  { allowExpired = false }: { allowExpired?: boolean } = {}
): Promise<Record<string, unknown> | null> {
  try {
    if (typeof token !== "string" || !secret) return null;

    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;
    if (!header || !payload || !signature) return null;

    // The header is attacker controlled: only accept the algorithm used to sign.
    const headerJson = parseJsonPart(header) as { alg?: unknown } | null;
    if (!headerJson || headerJson.alg !== "HS256") return null;

    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlToBytes(signature),
      encoder.encode(`${header}.${payload}`)
    );
    if (!valid) return null;

    // exp is in seconds since the epoch
    const claims = parseJsonPart(payload) as { exp?: unknown } | null;
    if (!claims || typeof claims !== "object" || Array.isArray(claims)) return null;
    // Every token this system issues expires: no numeric exp, no token.
    if (typeof claims.exp !== "number" || !Number.isFinite(claims.exp)) return null;
    if (!allowExpired && claims.exp * 1000 <= Date.now()) return null;

    return claims as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Checks an HS256 JWT: three parts, header algorithm HS256, a valid HMAC
 * signature for `secret`, and a numeric `exp` that is still in the
 * future. Never throws: anything malformed is simply not valid.
 */
async function verifyJwt(token: unknown, secret: string): Promise<boolean> {
  return (await verifiedJwtPayload(token, secret)) !== null;
}
export default verifyJwt;
