/**
 * One-time email links (email step 2): confirming the account's address,
 * and confirming a new address before it replaces the old one (A35). The
 * password reset (step 3, services/passwordReset) reuses it with its own
 * purpose and lifetime.
 *
 * A link's token is 32 random bytes from node:crypto in base64url; the
 * database keeps only its SHA-256 hash (models/emailTokens), together with
 * the account, the purpose, the address the link was issued for, its expiry
 * (EMAIL_CONFIRMATION_LINK_HOURS, 24 by default) and when it was used.
 *
 * Rules:
 * - a link works once: one atomic findOneAndUpdate takes a record that is
 *   not used and not expired and marks it used, so of two simultaneous uses
 *   exactly one gets it;
 * - a link is void when the address it was issued for is no longer the one
 *   it would confirm (the account's `email` for a confirmation, its
 *   `pendingEmail` for a change): the account is only written by a filter on
 *   that address;
 * - issuing a confirmation or change link for an account voids the earlier
 *   unused ones of that purpose (marked used), so only the newest works
 *   (password reset links do not: services/passwordReset);
 * - every failure is the same INVALID_EMAIL_LINK_MESSAGE.
 *
 * The emails are queued with the notifications API (queueEmail("auth")),
 * with an idempotency key made of the record's id and `notAfter` set to the
 * link's expiry. Queueing never fails the request that caused it: an error
 * is logged without the token, and the account can ask for a new link.
 */
import {
  EMAIL_TOKEN_PATTERN,
  EmailTokenPurpose,
  INVALID_EMAIL_LINK_MESSAGE,
} from "@nizar-repo/auth-types/security/emailConfirmation";
import { queueEmail, QueueEmailError } from "@nizar-repo/notifications-sdk";
import createHttpError from "http-errors";
import Auth from "models/auth";
import EmailToken, { IEmailToken } from "models/emailTokens";
import User from "models/users";
import { isValidObjectId, Types } from "mongoose";
import { createHash, randomBytes } from "node:crypto";

import { isAccountEmailTaken, normaliseEmail } from "helpers/email";
import logger from "helpers/logger";

/** The template names of the notifications API this service queues. */
export const EMAIL_TEMPLATES = {
  CONFIRMATION: "email-confirmation",
  CHANGE_CONFIRMATION: "email-change-confirmation",
  CHANGE_REQUESTED: "email-change-requested",
} as const;

export const EMAIL_LINK_HOURS_VARIABLE = "EMAIL_CONFIRMATION_LINK_HOURS";
export const DEFAULT_EMAIL_LINK_HOURS = 24;
export const MAX_EMAIL_LINK_HOURS = 168;

const HOUR_MS = 60 * 60 * 1000;
const warnedSettings = new Set<string>();

/**
 * How long a confirmation link works: EMAIL_CONFIRMATION_LINK_HOURS, a whole
 * number of hours from 1 to 168, 24 when unset; anything else logs a
 * warning and uses 24.
 */
export const emailLinkHours = (env: NodeJS.ProcessEnv = process.env): number => {
  const raw = env[EMAIL_LINK_HOURS_VARIABLE]?.trim();
  if (!raw) return DEFAULT_EMAIL_LINK_HOURS;
  const hours = Number(raw);
  if (/^\d+$/.test(raw) && hours >= 1 && hours <= MAX_EMAIL_LINK_HOURS) return hours;
  const key = `${EMAIL_LINK_HOURS_VARIABLE}=${raw}`;
  if (!warnedSettings.has(key)) {
    warnedSettings.add(key);
    logger.warn(
      `${EMAIL_LINK_HOURS_VARIABLE} must be a whole number of hours from 1 to ${MAX_EMAIL_LINK_HOURS} (got "${raw}"); using ${DEFAULT_EMAIL_LINK_HOURS}`
    );
  }
  return DEFAULT_EMAIL_LINK_HOURS;
};

/** A new token: 32 random bytes, base64url (43 characters). */
export const newEmailToken = () => randomBytes(32).toString("base64url");

/** What is stored instead of the token: its SHA-256, hex. */
export const hashEmailToken = (token: string) =>
  createHash("sha256").update(token, "utf8").digest("hex");

/** The one answer to a link that confirms nothing. */
export const invalidEmailLink = () => createHttpError(400, INVALID_EMAIL_LINK_MESSAGE);

export type IssuedEmailToken = { record: IEmailToken; token: string };

/**
 * Stores a new link for `userId`, `purpose` and the address `email`, valid
 * for `lifetimeMs` (the confirmation links' setting by default), then voids
 * every other unused link of that account and purpose, unless `keepOthers`
 * (password reset links: see services/passwordReset). Inserting first and
 * voiding "all but mine" after means that two links issued at the same
 * moment never both stay valid.
 */
export const issueEmailToken = async (
  userId: string,
  purpose: EmailTokenPurpose,
  email: string,
  {
    now = new Date(),
    lifetimeMs = emailLinkHours() * HOUR_MS,
    keepOthers = false,
  }: { now?: Date; lifetimeMs?: number; keepOthers?: boolean } = {}
): Promise<IssuedEmailToken> => {
  const token = newEmailToken();
  const record = await EmailToken.create({
    userId,
    purpose,
    email: normaliseEmail(email),
    tokenHash: hashEmailToken(token),
    expiresAt: new Date(now.getTime() + lifetimeMs),
    createdAt: now,
  });
  if (!keepOthers) await voidEmailTokens(userId, purpose, { except: record._id, now });
  return { record: record.toObject(), token };
};

/** Marks the unused links of an account and purpose used (they stop working). */
export const voidEmailTokens = async (
  userId: string,
  purpose: EmailTokenPurpose,
  { except, now = new Date() }: { except?: Types.ObjectId; now?: Date } = {}
) => {
  await EmailToken.updateMany(
    {
      userId,
      purpose,
      usedAt: { $exists: false },
      ...(except !== undefined && { _id: { $ne: except } }),
    },
    { $set: { usedAt: now } }
  );
};

/**
 * Queues one email with the notifications API. Never throws: a failure is
 * logged with the template, the account and the status only (never the
 * data, which holds the token), and the account can ask for a new link.
 */
export const queueLinkEmail = async (
  template: string,
  userId: string,
  idempotencyKey: string,
  data: Record<string, string | number>,
  notAfter?: Date,
  { anonymous = false }: { anonymous?: boolean } = {}
) => {
  try {
    await queueEmail("auth", {
      template,
      to: { userId },
      data,
      idempotencyKey,
      ...(notAfter && { notAfter: notAfter.toISOString() }),
    });
    return true;
  } catch (error) {
    const status = error instanceof QueueEmailError ? (error.status ?? "no answer") : "error";
    // `anonymous`: the log line names no account, so it never tells which
    // addresses have one (a password reset asked for by anyone).
    logger.error(
      anonymous
        ? `An email ${template} could not be queued (${status})`
        : `The email ${template} for account ${userId} could not be queued (${status}); the account can ask for a new link`
    );
    return false;
  }
};

/** The data every link email carries: the token and how long it works. */
const linkData = ({ record, token }: IssuedEmailToken) => ({
  token,
  validHours: Math.max(1, Math.round((record.expiresAt.getTime() - record.createdAt.getTime()) / HOUR_MS)),
});

/** A new confirmation link for the account's current address, emailed to it. */
export const sendConfirmationLink = async (userId: string, email: string) => {
  const issued = await issueEmailToken(userId, "email-confirmation", email);
  return queueLinkEmail(
    EMAIL_TEMPLATES.CONFIRMATION,
    userId,
    `${EMAIL_TEMPLATES.CONFIRMATION}:${issued.record._id.toString()}`,
    linkData(issued),
    issued.record.expiresAt
  );
};

/**
 * Sign-up's confirmation email, started after the account exists and never
 * awaited by the sign-up: whatever happens here (the notifications API
 * down or slow, a database error), the sign-up has already succeeded.
 */
export const sendConfirmationLinkInBackground = (userId: string, email: string): Promise<void> =>
  sendConfirmationLink(userId, email).then(
    () => undefined,
    () => {
      logger.error(`The confirmation link of account ${userId} could not be issued`);
    }
  );

/**
 * A new address partly hidden, for the notice to the current address:
 * the first letter (two for a longer name) of the name and of the domain,
 * the rest replaced by "***", the top-level domain kept.
 * "anna.smith@example.com" -> "an***@e***.com".
 */
export const maskEmail = (email: string) => {
  const at = email.lastIndexOf("@");
  if (at < 1) return "***";
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const dot = domain.lastIndexOf(".");
  const name = dot > 0 ? domain.slice(0, dot) : domain;
  const tld = dot > 0 ? domain.slice(dot) : "";
  const shown = local.length > 4 ? 2 : 1;
  return `${local.slice(0, shown)}***@${name.slice(0, 1)}***${tld}`;
};

/** A link for the pending address, emailed to it. */
const sendChangeLink = async (userId: string, pendingEmail: string) => {
  const issued = await issueEmailToken(userId, "email-change", pendingEmail);
  await queueLinkEmail(
    EMAIL_TEMPLATES.CHANGE_CONFIRMATION,
    userId,
    `${EMAIL_TEMPLATES.CHANGE_CONFIRMATION}:${issued.record._id.toString()}`,
    linkData(issued),
    issued.record.expiresAt
  );
  return issued;
};

/**
 * The account asked to change its address to `newEmail` (its password was
 * checked by the caller): the address becomes `pendingEmail` (the login
 * address does not change yet), a link goes to it, and a notice to the
 * current address, with the new one partly hidden. Asking again replaces
 * the pending address and its link.
 */
export const requestEmailChange = async (userId: string, newEmail: string) => {
  const pendingEmail = normaliseEmail(newEmail);
  const { matchedCount } = await User.updateOne(
    { _id: userId },
    { $set: { pendingEmail } },
    { runValidators: true }
  );
  if (matchedCount !== 1) throw createHttpError(404, "User Not Found!");
  const issued = await sendChangeLink(userId, pendingEmail);
  await queueLinkEmail(
    EMAIL_TEMPLATES.CHANGE_REQUESTED,
    userId,
    `${EMAIL_TEMPLATES.CHANGE_REQUESTED}:${issued.record._id.toString()}`,
    { maskedNewEmail: maskEmail(pendingEmail), validHours: linkData(issued).validHours },
    issued.record.expiresAt
  );
};

/** Cancels the pending address change: the address and its link are gone. */
export const cancelEmailChange = async (userId: string) => {
  await User.updateOne({ _id: userId }, { $unset: { pendingEmail: "" } });
  await voidEmailTokens(userId, "email-change");
};

/**
 * An administrator changed the account's address (it applies at once): the
 * new address is not confirmed, any pending change is dropped, and a
 * confirmation link goes to the new address.
 */
export const emailChangedByAdmin = async (userId: string, email: string) => {
  await voidEmailTokens(userId, "email-change");
  await sendConfirmationLink(userId, email);
};

export type ResendPurpose = Extract<EmailTokenPurpose, "email-confirmation" | "email-change">;

/**
 * Sends the account's link again, when there is something to confirm: its
 * unconfirmed address, or its pending new address. Otherwise nothing. The
 * caller answers the same either way.
 */
export const resendLink = async (userId: string, purpose: ResendPurpose) => {
  if (!isValidObjectId(userId)) return;
  const user = await User.findById(userId, { email: 1, emailConfirmedAt: 1, pendingEmail: 1 }).lean();
  if (!user) return;
  if (purpose === "email-change") {
    if (user.pendingEmail) await sendChangeLink(userId, user.pendingEmail);
    return;
  }
  if (!user.emailConfirmedAt) await sendConfirmationLink(userId, user.email);
};

const DUPLICATE_KEY = 11000;
const isDuplicateKeyError = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === DUPLICATE_KEY;

/**
 * Uses a link: one atomic update takes an unused, unexpired record of this
 * token and marks it used; the account is then written only if the address
 * the link was issued for is still the one it confirms. Answers what was
 * confirmed; every failure is the same 400.
 */
export const confirmEmailToken = async (
  token: unknown,
  now: Date = new Date()
): Promise<{ purpose: ResendPurpose }> => {
  if (typeof token !== "string" || !EMAIL_TOKEN_PATTERN.test(token)) throw invalidEmailLink();
  const record = await EmailToken.findOneAndUpdate(
    {
      tokenHash: hashEmailToken(token),
      purpose: { $in: ["email-confirmation", "email-change"] },
      usedAt: { $exists: false },
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
    { returnDocument: "after" }
  ).lean<IEmailToken>();
  if (!record) throw invalidEmailLink();

  if (record.purpose === "email-confirmation") {
    const { matchedCount } = await User.updateOne(
      { _id: record.userId, email: record.email },
      { $set: { emailConfirmedAt: now } }
    );
    if (matchedCount !== 1) throw invalidEmailLink();
    return { purpose: "email-confirmation" };
  }

  // A change: the new address must still be free (it was free when asked
  // for); the unique index on users decides between two racing accounts.
  if (await isAccountEmailTaken(record.email, { exceptUserId: record.userId }))
    throw invalidEmailLink();
  try {
    const { matchedCount } = await User.updateOne(
      { _id: record.userId, pendingEmail: record.email },
      {
        $set: { email: record.email, emailConfirmedAt: now },
        $unset: { pendingEmail: "" },
      }
    );
    if (matchedCount !== 1) throw invalidEmailLink();
  } catch (error) {
    if (isDuplicateKeyError(error)) throw invalidEmailLink();
    throw error;
  }
  // What a new email changes besides the account: it is the login email of
  // the account's auths too (as services/users does).
  await Auth.updateMany({ userId: record.userId }, { $set: { email: record.email } });
  return { purpose: "email-change" };
};

/** Whether the account's address is confirmed now; null for an unknown account. */
export const isEmailConfirmed = async (userId: string): Promise<boolean | null> => {
  if (!isValidObjectId(userId)) return null;
  const user = await User.findById(userId, { emailConfirmedAt: 1 }).lean();
  if (!user) return null;
  return Boolean(user.emailConfirmedAt);
};
