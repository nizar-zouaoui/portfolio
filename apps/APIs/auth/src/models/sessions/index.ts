import { model, Schema, Types } from "mongoose";

/** Why a session was ended before its time. */
export const REVOKE_REASONS = [
  "logout",
  "logout-all",
  "reuse",
  "user-deleted",
] as const;
export type RevokeReason = (typeof REVOKE_REASONS)[number];

/** Longest user-agent text kept with a session. */
export const USER_AGENT_MAX_LENGTH = 200;

/**
 * How long a session document is kept after `expiresAt`. MongoDB's TTL
 * monitor deletes it then; until that, an expired session is simply
 * refused. A revoked session gets `expiresAt` = the time of the revocation,
 * so it is deleted this long after that.
 */
export const SESSION_RETENTION_SECONDS = 7 * 24 * 60 * 60;

/**
 * One login: the server-side state of a refresh token (services/sessions).
 * The refresh token itself is never stored, only SHA-256 hashes of the
 * current one and of the one before it. No IP address is stored.
 */
export interface ISession {
  _id: Types.ObjectId;
  userId: string;
  /** SHA-256 (hex) of the current refresh token. */
  refreshTokenHash: string;
  /** When the current refresh token was issued: at login, or at its rotation. */
  refreshTokenIssuedAt: Date;
  /** SHA-256 (hex) of the refresh token the last rotation replaced. */
  previousRefreshTokenHash?: string;
  createdAt: Date;
  lastUsedAt: Date;
  /** The session ends at this time unless it is used again (sliding). */
  expiresAt: Date;
  revokedAt?: Date;
  revokedReason?: RevokeReason;
  /** The browser's User-Agent header at login, truncated; for the owner's information only. */
  userAgent?: string;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: { type: String, required: true },
    refreshTokenHash: { type: String, required: true },
    refreshTokenIssuedAt: { type: Date, required: true },
    previousRefreshTokenHash: { type: String, required: false },
    createdAt: { type: Date, required: true },
    lastUsedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, required: false },
    revokedReason: { type: String, enum: REVOKE_REASONS, required: false },
    userAgent: { type: String, required: false, maxlength: USER_AGENT_MAX_LENGTH },
  },
  { versionKey: false }
);
// Sign out everywhere and deleting a user end every session of one user.
sessionSchema.index({ userId: 1 });
// Expired (and revoked) sessions are deleted some time after expiresAt.
sessionSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: SESSION_RETENTION_SECONDS }
);

const Session = model<ISession>("Session", sessionSchema, "sessions");

export default Session;
