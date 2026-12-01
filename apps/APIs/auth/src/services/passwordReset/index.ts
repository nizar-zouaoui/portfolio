/**
 * Resetting a forgotten password (email step 3), on the one-time link
 * machinery of services/emailLinks with the purpose `password-reset`.
 *
 * Asking for a link (`requestPasswordReset`): the account whose login
 * address is the given email is looked up, and only then, without waiting,
 * a link is issued and its email queued in the background. The caller
 * answers the same whatever happened, and the request takes about the same
 * time whether an account uses the email or not (one lookup either way).
 * Nothing is logged that names the email or tells whether it has an account.
 *
 * The link (models/emailTokens): 32 random bytes in base64url, only their
 * SHA-256 stored, issued for the account's current login address, valid for
 * PASSWORD_RESET_LINK_MINUTES (30 by default). Unlike a confirmation link, a
 * new reset link does NOT void the earlier ones: otherwise anyone who knows
 * a victim's address could keep voiding the link the victim just received.
 * The rate limit per email (helpers/rateLimit) bounds how many there are.
 *
 * Using it (`resetPassword`), after the route checked the new password
 * against the password rules (so a refused password never uses the link):
 * 1. a cheap look for a live record of the token, so a token that resets
 *    nothing costs no scrypt; then the new password is hashed;
 * 2. one atomic findOneAndUpdate takes the record (unused, unexpired, of
 *    this purpose) and marks it used: of two simultaneous uses exactly one
 *    gets it;
 * 3. the account is written only while its login address is still the one
 *    the link was issued for; that same update cancels a pending change of
 *    address (someone who got into the account must not finish moving it
 *    to their own address after the owner reset the password);
 * 4. the password of the account's classic auth is replaced with the
 *    current scheme (helpers/password); an account without one (created by
 *    an administrator, never signed in) gets its classic auth now: the
 *    mailbox is the proof;
 * 4b. the failed-login counts of the account's email are cleared (helpers/
 *    rateLimit `clearFailedLoginsOf`), so the owner signs in at once; the
 *    per-network-address counts stay;
 * 5. every session of the account ends (its refresh tokens stop working at
 *    once; an access token already issued keeps working until it expires,
 *    15 minutes at most by default);
 * 6. the address is marked confirmed if it was not (A33: the reset proved
 *    the mailbox), the links of a pending change and every other reset link
 *    of the account are voided;
 * 7. a `password-changed` notice is queued (to a confirmed address only).
 * The account is not signed in: it signs in with the new password. Every
 * link failure is the same 400 INVALID_RESET_LINK_MESSAGE.
 */
import { AuthMethods } from "@nizar-repo/auth-types";
import { EMAIL_TOKEN_PATTERN } from "@nizar-repo/auth-types/security/emailConfirmation";
import { INVALID_RESET_LINK_MESSAGE } from "@nizar-repo/auth-types/security/passwordReset";
import createHttpError from "http-errors";
import Auth from "models/auth";
import EmailToken, { IEmailToken } from "models/emailTokens";
import User from "models/users";
import {
  hashEmailToken,
  issueEmailToken,
  queueLinkEmail,
  voidEmailTokens,
} from "services/emailLinks";
import { revokeUserSessions } from "services/sessions/revoke";

import { normaliseEmail } from "helpers/email";
import logger from "helpers/logger";
import { hashPassword } from "helpers/password";
import { clearFailedLoginsOf } from "helpers/rateLimit";

/** The template names of the notifications API this service queues. */
export const PASSWORD_TEMPLATES = {
  RESET: "password-reset",
  CHANGED: "password-changed",
} as const;

export const RESET_LINK_MINUTES_VARIABLE = "PASSWORD_RESET_LINK_MINUTES";
export const DEFAULT_RESET_LINK_MINUTES = 30;
export const MIN_RESET_LINK_MINUTES = 5;
export const MAX_RESET_LINK_MINUTES = 120;

const MINUTE_MS = 60_000;
const warnedSettings = new Set<string>();

/**
 * How long a reset link works: PASSWORD_RESET_LINK_MINUTES, a whole number
 * of minutes from 5 to 120, 30 when unset; anything else logs a warning and
 * uses 30.
 */
export const resetLinkMinutes = (env: NodeJS.ProcessEnv = process.env): number => {
  const raw = env[RESET_LINK_MINUTES_VARIABLE]?.trim();
  if (!raw) return DEFAULT_RESET_LINK_MINUTES;
  const minutes = Number(raw);
  if (/^\d+$/.test(raw) && minutes >= MIN_RESET_LINK_MINUTES && minutes <= MAX_RESET_LINK_MINUTES)
    return minutes;
  const key = `${RESET_LINK_MINUTES_VARIABLE}=${raw}`;
  if (!warnedSettings.has(key)) {
    warnedSettings.add(key);
    logger.warn(
      `${RESET_LINK_MINUTES_VARIABLE} must be a whole number of minutes from ${MIN_RESET_LINK_MINUTES} to ${MAX_RESET_LINK_MINUTES} (got "${raw}"); using ${DEFAULT_RESET_LINK_MINUTES}`
    );
  }
  return DEFAULT_RESET_LINK_MINUTES;
};

/** The one answer to a reset link that resets nothing. */
export const invalidResetLink = () => createHttpError(400, INVALID_RESET_LINK_MESSAGE);

/** Issues a reset link for the account's address and queues its email. */
export const sendResetLink = async (userId: string, email: string, now: Date = new Date()) => {
  const minutes = resetLinkMinutes();
  const { record, token } = await issueEmailToken(userId, "password-reset", email, {
    now,
    lifetimeMs: minutes * MINUTE_MS,
    keepOthers: true,
  });
  return queueLinkEmail(
    PASSWORD_TEMPLATES.RESET,
    userId,
    `${PASSWORD_TEMPLATES.RESET}:${record._id.toString()}`,
    { token, validMinutes: minutes },
    record.expiresAt,
    { anonymous: true }
  );
};

/**
 * A request for a reset link for `email`. The account is looked up in
 * every case (so the time does not depend on `send`); when there is one and
 * `send` is true, its link is issued and emailed in the background, never
 * awaited. Resolves to nothing either way: the caller answers the same.
 */
export const requestPasswordReset = async (email: string, { send = true }: { send?: boolean } = {}) => {
  const user = await User.findOne({ email: normaliseEmail(email) }, { email: 1 }).lean();
  if (!user || !send) return;
  const userId = user._id.toString();
  const address = user.email;
  // Started on the next turn of the event loop, so not even the synchronous
  // start of the issuing (building the token record) is part of the answer's
  // time: it is the same for an address with an account and one without.
  setImmediate(() => {
    sendResetLink(userId, address).catch(() => {
      // No account and no email in this line: it must not tell which
      // addresses have an account.
      logger.error("A password reset link could not be issued");
    });
  });
};

/**
 * Sets the account's classic password in ONE upsert on the account and the
 * method: an account created by an administrator has no classic auth until
 * now (it could never sign in), and gets one here; two resets at the same
 * moment can never make two. Should both upserts insert at once, the second
 * one loses to the unique address and is tried again, which then finds the
 * first one's record and only sets the password.
 */
const setClassicPassword = async (userId: string, email: string, passwordHash: string) => {
  const upsert = () =>
    Auth.updateOne(
      { userId, authMethod: AuthMethods.CLASSIC },
      { $set: { password: passwordHash }, $setOnInsert: { email } },
      { upsert: true }
    );
  let result;
  try {
    result = await upsert();
  } catch (error) {
    if ((error as { code?: unknown }).code !== 11000) throw error;
    result = await upsert();
  }
  if (result.upsertedId)
    await User.updateOne({ _id: userId }, { $addToSet: { auths: result.upsertedId.toString() } });
};

/**
 * Uses a reset link (see the module comment). `password` was checked
 * against the password rules by the route. Every link failure is the same
 * 400; what happens after the link was taken never fails silently.
 */
export const resetPassword = async (
  token: unknown,
  password: string,
  now: Date = new Date()
): Promise<void> => {
  if (typeof token !== "string" || !EMAIL_TOKEN_PATTERN.test(token)) throw invalidResetLink();
  const live = {
    tokenHash: hashEmailToken(token),
    purpose: "password-reset" as const,
    usedAt: { $exists: false },
    expiresAt: { $gt: now },
  };
  // 1. No scrypt for a token that resets nothing.
  if (!(await EmailToken.exists(live))) throw invalidResetLink();
  const passwordHash = await hashPassword(password);

  // 2. The one use.
  const record = await EmailToken.findOneAndUpdate(
    live,
    { $set: { usedAt: now } },
    { returnDocument: "after" }
  ).lean<IEmailToken>();
  if (!record) throw invalidResetLink();
  const { userId } = record;

  // 3. Only for the address the link was issued for; a pending change of
  // address is cancelled in the same update.
  const { matchedCount } = await User.updateOne(
    { _id: userId, email: record.email },
    { $unset: { pendingEmail: "" } }
  );
  if (matchedCount !== 1) throw invalidResetLink();

  // 4. The new password, in the current scheme.
  await setClassicPassword(userId, record.email, passwordHash);
  // The failed logins of this email no longer hold the owner back: the
  // per-email counters go (from every network address), the per-address
  // ones stay.
  await clearFailedLoginsOf(record.email);

  // 5. Every session ends.
  await revokeUserSessions(userId, "password-reset", now);

  // 6. The mailbox is proved; the other links of the account stop working.
  await User.updateOne(
    { _id: userId, email: record.email, emailConfirmedAt: { $exists: false } },
    { $set: { emailConfirmedAt: now } }
  );
  await voidEmailTokens(userId, "email-change", { now });
  await voidEmailTokens(userId, "password-reset", { now });

  // 7. The notice, in the background (queueLinkEmail never throws): the
  // notifications API being slow never slows the reset.
  void queueLinkEmail(
    PASSWORD_TEMPLATES.CHANGED,
    userId,
    `${PASSWORD_TEMPLATES.CHANGED}:${record._id.toString()}`,
    {}
  );
};
