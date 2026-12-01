/**
 * Server-side sessions and their rotating refresh tokens.
 *
 * A login (or sign-up) creates a session and hands out its first refresh
 * token (generation 0). `POST /auth/refresh` presents the refresh token and
 * gets a new access token; the refresh token is rotated: the session stores
 * the hash of the new one as current (generation + 1) and the hash of the
 * presented one as previous, with the time of the rotation.
 *
 * Every refresh token carries its session id and generation under a MAC
 * (helpers/refreshToken), so a token this server issued is recognised at any
 * age, and a forged one is refused before anything is read or changed.
 *
 * The checks of a renewal, in order (each failure is the same
 * InvalidRefreshToken, answered 401):
 * 1. the shape and the MAC (constant time); a bad MAC changes nothing;
 * 2. the session exists, has a generation (sessions from before generations
 *    cannot be renewed), is not revoked, is not past its sliding expiry nor
 *    its absolute end (createdAt + SESSION_MAX_LIFETIME_DAYS);
 * 3. the token's generation:
 *    - newer than the session's: refused, nothing changes (cannot be issued);
 *    - the current one: its hash must equal the stored current hash;
 *    - the previous one: its hash must equal the stored previous hash; within
 *      GRACE_PERIOD_MS of the rotation that replaced it, an access token
 *      only (a parallel request); after it, REUSE;
 *    - older than the previous one: REUSE.
 *    Reuse revokes the session at once (which also ends whoever holds the
 *    newer tokens) and logs the session id, never the token.
 *
 * Parallel renewals (several requests of one page load, two tabs) present
 * the same token at once. The rotation is one conditional update that only
 * matches while the presented token is still the current one, so exactly one
 * request rotates. Every other one finds its token as the previous one,
 * rotated less than GRACE_PERIOD_MS ago, and gets a new access token for the
 * session as it is now, without a refresh token. The current token is not
 * rotated again within GRACE_PERIOD_MS of its own issue either (it gets an
 * access token only), so a session rotates at most once per grace period and
 * the token a slow parallel request carries is always still the previous
 * one, never two rotations old.
 */
import Session, { ISession, USER_AGENT_MAX_LENGTH } from "models/sessions";
import { Types } from "mongoose";
import { findUserWithRole, UserWithRole } from "services/users";

import logger from "helpers/logger";
import {
  genuineRefreshToken,
  hashRefreshToken,
  newRefreshToken,
  sameHash,
} from "helpers/refreshToken";

import { revokeFilter, revokeSession } from "./revoke";

export { revokeSession, revokeUserSessions } from "./revoke";

/** How long a rotated-out refresh token is still accepted (parallel requests). */
export const GRACE_PERIOD_MS = 30_000;

const DAY_MS = 24 * 60 * 60 * 1000;

const warnedSettings = new Set<string>();

const daysSetting = (
  variable: string,
  fallback: number,
  max: number,
  env: NodeJS.ProcessEnv
) => {
  const raw = env[variable]?.trim();
  if (!raw) return fallback * DAY_MS;
  const days = Number(raw);
  if (/^\d+$/.test(raw) && days >= 1 && days <= max) return days * DAY_MS;
  const key = `${variable}=${raw}`;
  if (!warnedSettings.has(key)) {
    warnedSettings.add(key);
    logger.warn(
      `${variable} must be a whole number of days from 1 to ${max} (got "${raw}"); using ${fallback}`
    );
  }
  return fallback * DAY_MS;
};

export const SESSION_LIFETIME_VARIABLE = "SESSION_LIFETIME_DAYS";
export const DEFAULT_SESSION_LIFETIME_DAYS = 30;
export const MAX_SESSION_LIFETIME_DAYS = 365;

/**
 * How long a session lasts after its last use: SESSION_LIFETIME_DAYS, a
 * whole number of days from 1 to 365, 30 when unset; anything else logs a
 * warning and uses 30.
 */
export const sessionLifetimeMs = (env: NodeJS.ProcessEnv = process.env) =>
  daysSetting(SESSION_LIFETIME_VARIABLE, DEFAULT_SESSION_LIFETIME_DAYS, MAX_SESSION_LIFETIME_DAYS, env);

export const SESSION_MAX_LIFETIME_VARIABLE = "SESSION_MAX_LIFETIME_DAYS";
export const DEFAULT_SESSION_MAX_LIFETIME_DAYS = 90;
export const MAX_SESSION_MAX_LIFETIME_DAYS = 365;

/**
 * The absolute lifetime of a session, from its creation, whatever its use:
 * SESSION_MAX_LIFETIME_DAYS, a whole number of days from 1 to 365, 90 when
 * unset; anything else logs a warning and uses 90. A session never lives
 * past createdAt + this, also while it is used every day.
 */
export const sessionMaxLifetimeMs = (env: NodeJS.ProcessEnv = process.env) =>
  daysSetting(
    SESSION_MAX_LIFETIME_VARIABLE,
    DEFAULT_SESSION_MAX_LIFETIME_DAYS,
    MAX_SESSION_MAX_LIFETIME_DAYS,
    env
  );

/** The absolute end of a session created at `createdAt`. */
export const absoluteEnd = (createdAt: Date) =>
  new Date(createdAt.getTime() + sessionMaxLifetimeMs());

/** The sliding expiry after a use at `now`, never past the absolute end. */
const slidingExpiry = (createdAt: Date, now: Date) =>
  new Date(Math.min(now.getTime() + sessionLifetimeMs(), absoluteEnd(createdAt).getTime()));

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

/** Creates a session for `userId` and its first refresh token (generation 0). */
export const createSession = async (
  userId: string,
  { userAgent, now = new Date() }: { userAgent?: string; now?: Date } = {}
): Promise<NewSession> => {
  const _id = new Types.ObjectId();
  const refreshToken = newRefreshToken(_id.toString(), 0);
  const agent = truncateUserAgent(userAgent);
  const session = await Session.create({
    _id,
    userId,
    refreshTokenHash: hashRefreshToken(refreshToken),
    refreshTokenIssuedAt: now,
    refreshGeneration: 0,
    createdAt: now,
    lastUsedAt: now,
    expiresAt: slidingExpiry(now, now),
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

const reuse = async (session: LeanSession, generation: number, now: Date, detail: string) => {
  await revokeSession(session._id, "reuse", now);
  logger.warn(
    `A rotated-out refresh token of session ${session._id.toString()} ` +
      `(generation ${generation}, current ${session.refreshGeneration}) was used ${detail}: session revoked`
  );
  throw new InvalidRefreshToken();
};

/** Whether the session may still be renewed at `now` (not revoked, not past either end). */
const isLive = (session: LeanSession, now: Date) =>
  !session.revokedAt &&
  session.expiresAt.getTime() > now.getTime() &&
  absoluteEnd(session.createdAt).getTime() > now.getTime();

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
  // 1. Shape and MAC: a token this server did not issue changes nothing.
  const genuine = genuineRefreshToken(token);
  if (!genuine) throw new InvalidRefreshToken();
  const { sessionId, generation } = genuine;
  const presented = hashRefreshToken(token as string);

  // Normally one pass; a second when a parallel request rotated the token
  // between the read and the conditional update.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    // 2. The session.
    const session = await Session.findById(sessionId).lean<LeanSession>();
    if (!session) throw new InvalidRefreshToken();
    const current = session.refreshGeneration;
    if (typeof current !== "number") throw new InvalidRefreshToken();
    if (!isLive(session, now)) throw new InvalidRefreshToken();

    // 3. The generation. Both hash comparisons always run, in constant time.
    const isCurrentHash = sameHash(presented, session.refreshTokenHash);
    const isPreviousHash = sameHash(presented, session.previousRefreshTokenHash);
    if (generation > current) throw new InvalidRefreshToken();
    if (generation < current - 1) await reuse(session, generation, now, "two or more rotations later");

    const sinceIssue = now.getTime() - session.refreshTokenIssuedAt.getTime();
    const withinGrace = sinceIssue <= GRACE_PERIOD_MS;
    const isPrevious = generation === current - 1;
    if (isPrevious && !isPreviousHash) throw new InvalidRefreshToken();
    if (!isPrevious && !isCurrentHash) throw new InvalidRefreshToken();
    if (isPrevious && !withinGrace)
      await reuse(session, generation, now, `${Math.round(sinceIssue / 1000)} s after its rotation`);

    const user = await liveUser(session, now);
    const expiresAt = slidingExpiry(session.createdAt, now);

    if (isPrevious || withinGrace) {
      // A parallel request rotated (or this token was issued) moments ago:
      // the session as it is now, without rotating again.
      const touched = await Session.findOneAndUpdate(
        {
          _id: session._id,
          ...revokeFilter,
          expiresAt: { $gt: now },
          refreshGeneration: current,
          [isPrevious ? "previousRefreshTokenHash" : "refreshTokenHash"]: presented,
        },
        { $set: { lastUsedAt: now, expiresAt } },
        { returnDocument: "after" }
      ).lean<LeanSession>();
      if (!touched) continue;
      return { user, session: touched };
    }

    // The current token, issued more than the grace period ago: rotate.
    const refreshToken = newRefreshToken(sessionId, current + 1);
    const rotated = await Session.findOneAndUpdate(
      {
        _id: session._id,
        ...revokeFilter,
        expiresAt: { $gt: now },
        refreshGeneration: current,
        refreshTokenHash: presented,
      },
      {
        $set: {
          refreshTokenHash: hashRefreshToken(refreshToken),
          refreshTokenIssuedAt: now,
          previousRefreshTokenHash: presented,
          refreshGeneration: current + 1,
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
 * Ends the session of any refresh token this server issued for it, of any
 * generation and at any time: a stale token's holder can still end the
 * session that a thief may have rotated away from them. A token that is not
 * genuine (malformed, bad MAC) changes nothing: logout answers the same
 * either way.
 */
export const revokeByRefreshToken = async (
  token: unknown,
  now: Date = new Date()
): Promise<boolean> => {
  const genuine = genuineRefreshToken(token);
  if (!genuine) return false;
  const session = await Session.findById(genuine.sessionId).lean<LeanSession>();
  if (!session) return false;
  if (typeof session.refreshGeneration === "number" && genuine.generation > session.refreshGeneration)
    return false;
  await revokeSession(session._id, "logout", now);
  return true;
};
