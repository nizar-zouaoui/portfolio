/**
 * Refresh tokens (P29 round 2):
 *
 *   <session id>.<generation>.<secret>.<mac>
 *
 * - session id: 24 hex characters, selects the session document;
 * - generation: the session's rotation counter when the token was issued
 *   (0 at login, +1 at every rotation), a decimal without leading zeros;
 * - secret: 256 random bits, base64url (43 characters);
 * - mac: base64url(HMAC-SHA256(key, "<session id>.<generation>.<secret>")),
 *   43 characters, with key = HMAC-SHA256(JWT_SECRET_KEY,
 *   "dentini/refresh-token/v1"): a key derived from the JWT secret for this
 *   one purpose, never the JWT secret itself.
 *
 * The MAC proves that this server issued the token for that session and
 * generation, without storing every token: any genuine token, however old,
 * can be recognised (reuse detection, logout with a stale token), and a
 * forged one is refused before anything is read or changed.
 *
 * The database keeps only the SHA-256 of the current and of the previous
 * token, compared in constant time; the MAC is compared in constant time too.
 */
import { validateJWTConfig } from "@nizar-repo/route-protection/secureJWT";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const REFRESH_SECRET_BYTES = 32;
export const REFRESH_KEY_LABEL = "dentini/refresh-token/v1";
/** Generations are counted up to here (a rotation every 30 s for 30 years is far less). */
export const MAX_GENERATION = 999_999_999;

export const REFRESH_TOKEN_SHAPE =
  /^([0-9a-f]{24})\.(0|[1-9][0-9]{0,8})\.([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{43})$/;

const refreshKey = () =>
  createHmac("sha256", validateJWTConfig().secret).update(REFRESH_KEY_LABEL).digest();

const macOf = (sessionId: string, generation: number, secret: string) =>
  createHmac("sha256", refreshKey()).update(`${sessionId}.${generation}.${secret}`).digest();

/** A new refresh token for generation `generation` of the session `sessionId`. */
export const newRefreshToken = (sessionId: string, generation: number) => {
  if (!Number.isSafeInteger(generation) || generation < 0 || generation > MAX_GENERATION)
    throw new Error("Invalid refresh token generation");
  const secret = randomBytes(REFRESH_SECRET_BYTES).toString("base64url");
  return `${sessionId}.${generation}.${secret}.${macOf(sessionId, generation, secret).toString("base64url")}`;
};

export type GenuineRefreshToken = { sessionId: string; generation: number };

/**
 * The session id and generation of a refresh token this server issued, or
 * null for anything else: not a string, not the shape, or a MAC that does
 * not verify (compared in constant time). Reads and changes nothing.
 */
export const genuineRefreshToken = (token: unknown): GenuineRefreshToken | null => {
  if (typeof token !== "string") return null;
  const match = REFRESH_TOKEN_SHAPE.exec(token);
  if (!match) return null;
  const [, sessionId, generationText, secret, mac] = match;
  const generation = Number(generationText);
  const presented = Buffer.from(mac, "base64url");
  const expected = macOf(sessionId, generation, secret);
  // 43 base64url characters always decode to 32 bytes; a spelling that does
  // not encode back the same is not the one this server issued.
  if (presented.length !== expected.length || presented.toString("base64url") !== mac) {
    timingSafeEqual(expected, expected);
    return null;
  }
  return timingSafeEqual(presented, expected) ? { sessionId, generation } : null;
};

/** The session id of a well-formed refresh token (not verified), or null. */
export const refreshTokenSessionId = (token: unknown): string | null => {
  if (typeof token !== "string") return null;
  const match = REFRESH_TOKEN_SHAPE.exec(token);
  return match ? match[1] : null;
};

/** SHA-256 hex of a refresh token: the only form the database keeps. */
export const hashRefreshToken = (token: string) =>
  createHash("sha256").update(token, "utf8").digest("hex");

/**
 * Constant-time comparison of two SHA-256 hex hashes. `stored` may be
 * missing (no previous token yet): the comparison still runs, against the
 * candidate itself, and answers false.
 */
export const sameHash = (candidate: string, stored: string | undefined) => {
  const left = Buffer.from(candidate, "hex");
  if (!stored) {
    timingSafeEqual(left, left);
    return false;
  }
  const right = Buffer.from(stored, "hex");
  if (left.length !== right.length) {
    timingSafeEqual(left, left);
    return false;
  }
  return timingSafeEqual(left, right);
};
