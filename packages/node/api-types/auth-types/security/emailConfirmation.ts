/**
 * Confirming an account's email address (email step 2): the shared words of
 * the APIs that refuse an unconfirmed account and of the pages that explain
 * the refusal. Pure code, no dependency.
 *
 * Where a confirmed address is required (decision D38, assumption A32):
 * - online booking by a patient (medical-histories API, POST /bookings);
 * - linking an account to a patient record (medical-histories API,
 *   POST /appointments/:id/link: the account of the booking, checked with
 *   the auth API at that moment);
 * - a doctor application (practices API, POST /applications).
 *
 * The first and the last read the `emailConfirmed` claim of the caller's
 * access token (route-protection `requireConfirmedEmail`); every refusal is
 * a 403 with EMAIL_NOT_CONFIRMED_MESSAGE, so a page recognises it
 * (`isEmailNotConfirmedRefusal`) and offers a new confirmation link.
 */

/** The one message of every refusal of an account whose address is not confirmed. */
export const EMAIL_NOT_CONFIRMED_MESSAGE =
  "Please confirm your email address first: open the link we emailed you, or ask for a new one.";

/** The message of the linking refusal: the booking's account, not the caller, is unconfirmed. */
export const LINKED_ACCOUNT_NOT_CONFIRMED_MESSAGE =
  "This account has not confirmed its email address yet, so it cannot be linked to a patient record. Ask the patient to open the confirmation link we emailed them.";

/** Whether an API (or Next route) answer is the refusal of an unconfirmed account. */
export const isEmailNotConfirmedRefusal = (status: number, body: unknown): boolean =>
  status === 403 &&
  !!body &&
  typeof body === "object" &&
  (body as { message?: unknown }).message === EMAIL_NOT_CONFIRMED_MESSAGE;

/**
 * What a one-time email link is for. The token collection of the auth API
 * keeps them apart: a token works only for its own purpose.
 * - `email-confirmation`: confirms the account's current address;
 * - `email-change`: confirms a new address (the account's `pendingEmail`)
 *   and makes it the login address.
 * - `password-reset`: sets a new password (email step 3, see
 *   security/passwordReset). Unlike the other two, a new reset link does
 *   not void the earlier ones; using one voids them all.
 */
export const EMAIL_TOKEN_PURPOSES = ["email-confirmation", "email-change", "password-reset"] as const;
export type EmailTokenPurpose = (typeof EMAIL_TOKEN_PURPOSES)[number];

/** The one answer of POST /auth/email/confirm to any token that confirms nothing. */
export const INVALID_EMAIL_LINK_MESSAGE =
  "This link does not work any more. It may have been used already, have expired, or have been replaced by a newer one. You can ask for a new link.";

/** The page a confirmation link opens; the token is in the fragment (`#token=...`). */
export const CONFIRM_EMAIL_PATH = "/confirm-email";

/**
 * The shape of a one-time email token: 32 random bytes in base64url (43
 * characters). Anything else is refused before the database is asked.
 */
export const EMAIL_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
