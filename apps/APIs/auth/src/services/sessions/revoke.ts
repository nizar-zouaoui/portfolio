/**
 * Ending sessions. Kept apart from services/sessions (which reads users) so
 * that services/users can end a deleted user's sessions without an import
 * cycle.
 */
import Session, { RevokeReason } from "models/sessions";
import { Types } from "mongoose";

export const revokeFilter = { revokedAt: { $exists: false } };

const revokeUpdate = (reason: RevokeReason, now: Date) => ({
  $set: { revokedAt: now, revokedReason: reason, expiresAt: now },
});

/** Revokes one session (no-op when it is already revoked). */
export const revokeSession = async (
  sessionId: Types.ObjectId | string,
  reason: RevokeReason,
  now: Date = new Date()
) => {
  await Session.updateOne({ _id: sessionId, ...revokeFilter }, revokeUpdate(reason, now));
};

/** Revokes every session of `userId`; answers how many were still open. */
export const revokeUserSessions = async (
  userId: string,
  reason: RevokeReason,
  now: Date = new Date()
) => {
  const { modifiedCount } = await Session.updateMany(
    { userId, ...revokeFilter },
    revokeUpdate(reason, now)
  );
  return modifiedCount;
};

