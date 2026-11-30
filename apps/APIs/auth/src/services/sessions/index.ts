/**
 * Server-side sessions and their rotating refresh tokens.
 *
 * A login (or sign-up) creates a session and hands out its first refresh
 * token. `POST /auth/refresh` presents the refresh token and gets a new
 * access token; the refresh token is rotated: the session stores the hash of
 * the new one as current and the hash of the presented one as previous,
 * with the time of the rotation.
 *
 * Parallel renewals (several requests of one page load, two tabs) present
 * the same token at once. The rotation is one conditional update that only
 * matches while the presented token is still the current one, so exactly one
 * request rotates. Every other one finds its token as the previous one,
 * rotated less than GRACE_PERIOD_MS ago, and gets a new access token for the
 * session as it is now, without a refresh token: its caller keeps the one it
 * has, and the browser's cookie jar ends up with the rotated one, which the
 * winning response set. The current token is not rotated again within
 * GRACE_PERIOD_MS of its own issue either (it gets an access token only), so
 * a session rotates at most once per grace period and the token a slow
 * parallel request carries is always still the previous one, never two
 * rotations old.
 *
 * Reuse: the previous token presented after the grace period means the
 * token was copied (its legitimate holder got the rotated one long ago). The
 * session is revoked at once, which also ends the copy's session.
 *
 * An unknown, malformed, expired or revoked token, and a session whose user
 * was deleted, all end in the same InvalidRefreshToken.
 */
import Session, { ISession, USER_AGENT_MAX_LENGTH } from "models/sessions";
import { Types } from "mongoose";
import { findUserWithRole, UserWithRole } from "services/users";

import logger from "helpers/logger";
import {
  hashRefreshToken,
  newRefreshToken,
  refreshTokenSessionId,
  sameHash,
} from "helpers/refreshToken";

import { revokeFilter, revokeSession } from "./revoke";

export { revokeSession, revokeUserSessions } from "./revoke";

/** How long a rotated-out refresh token is still accepted (parallel requests). */
export const GRACE_PERIOD_MS = 30_000;

export const SESSION_LIFETIME_VARIABLE = "SESSION_LIFETIME_DAYS";
export const DEFAULT_SESSION_LIFETIME_DAYS = 30;
export const MAX_SESSION_LIFETIME_DAYS = 365;
const DAY_MS = 24 * 60 * 60 * 1000;

const warnedLifetimes = new Set<string>();

/**
 * How long a session lasts after its last use: SESSION_LIFETIME_DAYS, a
 * whole number of days from 1 to 365, 30 when unset; anything else logs a
 * warning and uses 30.
 */
export const sessionLifetimeMs = (env: NodeJS.ProcessEnv = process.env) => {
  const raw = env[SESSION_LIFETIME_VARIABLE]?.trim();
  if (!raw) return DEFAULT_SESSION_LIFETIME_DAYS * DAY_MS;
  const days = Number(raw);
  if (/^\d+$/.test(raw) && days >= 1 && days <= MAX_SESSION_LIFETIME_DAYS)
    return days * DAY_MS;
  if (!warnedLifetimes.has(raw)) {
    warnedLifetimes.add(raw);
    logger.warn(
      `${SESSION_LIFETIME_VARIABLE} must be a whole number of days from 1 to ` +
        `${MAX_SESSION_LIFETIME_DAYS} (got "${raw}"); using ${DEFAULT_SESSION_LIFETIME_DAYS}`
    );
  }
  return DEFAULT_SESSION_LIFETIME_DAYS * DAY_MS;
};

/** The one answer to any refresh token that does not renew a session. */
export class InvalidRefreshToken extends Error {
  constructor() {
    super("Invalid refresh token");
    this.name = "InvalidRefreshToken";
  }
}

export type LeanSession = ISession;

export interface NewSession {
  session: LeanSession;
  refreshToken: string;
}

const truncateUserAgent = (userAgent: string | undefined) => {
  const text = userAgent?.trim();
  return text ? text.slice(0, USER_AGENT_MAX_LENGTH) : undefined;
};

/** Creates a session for `userId` and its first refresh token. */
export const createSession = async (
  userId: string,
  { userAgent, now = new Date() }: { userAgent?: string; now?: Date } = {}
): Promise<NewSession> => {
  const _id = new Types.ObjectId();
  const refreshToken = newRefreshToken(_id.toString());
  const agent = truncateUserAgent(userAgent);
  const session = await Session.create({
    _id,
    userId,
    refreshTokenHash: hashRefreshToken(refreshToken),
    refreshTokenIssuedAt: now,
    createdAt: now,
    lastUsedAt: now,
    expiresAt: new Date(now.getTime() + sessionLifetimeMs()),
    ...(agent && { userAgent: agent }),
  });
  return { session: session.toObject(), refreshToken };
};

export interface Renewal {
  user: UserWithRole;
  session: LeanSession;
  /** The rotated refresh token; absent when this renewal did not rotate. */
  refreshToken?: string;
}

/** The user of a session, or the session is revoked and the token refused. */
const liveUser = async (session: LeanSession, now: Date) => {
  const user = await findUserWithRole(session.userId);
  if (user) return user;
  await revokeSession(session._id, "user-deleted", now);
  throw new InvalidRefreshToken();
};

/**
 * Renews a session from its refresh token (see the module comment): a new
 * access token is the caller's to issue from the answer's user (the role and
 * practice as they are in the database now) and session. Throws
 * InvalidRefreshToken for anything that does not renew.
 */
export const refreshSession = async (
  token: unknown,
  now: Date = new Date()
): Promise<Renewal> => {
  const sessionId = refreshTokenSessionId(token);
  if (!sessionId) throw new InvalidRefreshToken();
  const presented = hashRefreshToken(token as string);
  const lifetime = sessionLifetimeMs();
  const expiresAt = new Date(now.getTime() + lifetime);

  // Normally one pass; a second when a parallel request rotated the token
  // between the read and the conditional update.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const session = await Session.findById(sessionId).lean<LeanSession>();
    if (!session) throw new InvalidRefreshToken();

    // Both comparisons always run, in constant time.
    const isCurrent = sameHash(presented, session.refreshTokenHash);
    const isPrevious = sameHash(presented, session.previousRefreshTokenHash);
    if (!isCurrent && !isPrevious) throw new InvalidRefreshToken();
    if (session.revokedAt || session.expiresAt.getTime() <= now.getTime())
      throw new InvalidRefreshToken();

    const sinceIssue = now.getTime() - session.refreshTokenIssuedAt.getTime();
    const withinGrace = sinceIssue <= GRACE_PERIOD_MS;

    if (isPrevious && !withinGrace) {
      await revokeSession(session._id, "reuse", now);
      logger.warn(
        `A rotated-out refresh token of session ${session._id.toString()} was used ` +
          `${Math.round(sinceIssue / 1000)} s after its rotation: session revoked`
      );
      throw new InvalidRefreshToken();
    }

    const user = await liveUser(session, now);

    if (isPrevious || withinGrace) {
      // A parallel request rotated (or this token was issued) moments ago:
      // the session as it is now, without rotating again.
      const touched = await Session.findOneAndUpdate(
        {
          _id: session._id,
          ...revokeFilter,
          expiresAt: { $gt: now },
          [isPrevious ? "previousRefreshTokenHash" : "refreshTokenHash"]: presented,
        },
        { $set: { lastUsedAt: now, expiresAt } },
        { returnDocument: "after" }
      ).lean<LeanSession>();
      if (!touched) continue;
      return { user, session: touched };
    }

    // The current token, issued more than the grace period ago: rotate.
    const refreshToken = newRefreshToken(sessionId);
    const rotated = await Session.findOneAndUpdate(
      {
        _id: session._id,
        ...revokeFilter,
        expiresAt: { $gt: now },
        refreshTokenHash: presented,
      },
      {
        $set: {
          refreshTokenHash: hashRefreshToken(refreshToken),
          refreshTokenIssuedAt: now,
          previousRefreshTokenHash: presented,
          lastUsedAt: now,
          expiresAt,
        },
      },
      { returnDocument: "after" }
    ).lean<LeanSession>();
    if (rotated) return { user, session: rotated, refreshToken };
    // Lost the race to a parallel rotation (or the session was just
    // revoked): look again.
  }
  throw new InvalidRefreshToken();
};

/**
 * Ends the session of a refresh token (current or previous one, at any
 * time). Anything else, malformed tokens included, changes nothing: logout
 * answers the same either way.
 */
export const revokeByRefreshToken = async (
  token: unknown,
  now: Date = new Date()
): Promise<boolean> => {
  const sessionId = refreshTokenSessionId(token);
  if (!sessionId) return false;
  const presented = hashRefreshToken(token as string);
  const session = await Session.findById(sessionId).lean<LeanSession>();
  if (!session) return false;
  const isCurrent = sameHash(presented, session.refreshTokenHash);
  const isPrevious = sameHash(presented, session.previousRefreshTokenHash);
  if (!isCurrent && !isPrevious) return false;
  await revokeSession(session._id, "logout", now);
  return true;
};
