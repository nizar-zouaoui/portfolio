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
 * Checks an HS256 JWT: three parts, header algorithm HS256, a valid HMAC
 * signature for `secret`, and an `exp` (when present) that is still in the
 * future. Never throws: anything malformed is simply not valid.
 */
async function verifyJwt(token: string, secret: string): Promise<boolean> {
  try {
    if (typeof token !== "string" || !secret) return false;

    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const [header, payload, signature] = parts;
    if (!header || !payload || !signature) return false;

    // The header is attacker controlled: only accept the algorithm used to sign.
    const headerJson = parseJsonPart(header) as { alg?: unknown } | null;
    if (!headerJson || headerJson.alg !== "HS256") return false;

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
    if (!valid) return false;

    // exp is in seconds since the epoch
    const claims = parseJsonPart(payload) as { exp?: unknown } | null;
    if (!claims || typeof claims !== "object") return false;
    if (claims.exp !== undefined) {
      if (typeof claims.exp !== "number") return false;
      if (claims.exp * 1000 <= Date.now()) return false;
    }

    return true;
  } catch {
    return false;
  }
}
export default verifyJwt;
