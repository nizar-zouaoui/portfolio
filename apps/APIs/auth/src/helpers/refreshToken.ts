/**
 * Refresh tokens: `<session id>.<secret>`, where the session id (24 hex
 * characters) only selects the session document and the secret is 256
 * random bits in base64url (43 characters). The whole token is URL-safe.
 *
 * The database keeps only the SHA-256 of the whole token. A presented token
 * is found by its session id and its hash is compared with the stored ones
 * in constant time, so the lookup never compares secret material in the
 * database (the selector/validator construction).
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const REFRESH_SECRET_BYTES = 32;

const REFRESH_TOKEN_SHAPE = /^([0-9a-f]{24})\.([A-Za-z0-9_-]{43})$/;

/** A new refresh token for the session `sessionId`. */
export const newRefreshToken = (sessionId: string) =>
  `${sessionId}.${randomBytes(REFRESH_SECRET_BYTES).toString("base64url")}`;

/** The session id of a well-formed refresh token, or null for anything else. */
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
