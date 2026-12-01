/**
 * Resetting a forgotten password (email step 3): the shared words of the
 * auth API, the Next server's routes and the pages. Pure code, no
 * dependency.
 *
 * - Asking for a link (POST /auth/password/forgot `{ email }`) is always
 *   answered with FORGOT_PASSWORD_MESSAGE, whether an account uses the
 *   address or not.
 * - The link opens RESET_PASSWORD_PATH with its token in the fragment
 *   (`#token=...`, the same shape as every one-time email token,
 *   EMAIL_TOKEN_PATTERN). It works once, for 30 minutes by default.
 * - Using it (POST /auth/password/reset `{ token, password }`) answers
 *   INVALID_RESET_LINK_MESSAGE for every link that resets nothing; the
 *   password rules keep their own messages.
 */

/** The one answer to a request for a reset link, whether an account uses the address or not. */
export const FORGOT_PASSWORD_MESSAGE =
  "If an account uses this address, a link to reset its password is on its way. Check your inbox.";

/** The one answer to a reset link that resets nothing (unknown, used, expired, or for an older address). */
export const INVALID_RESET_LINK_MESSAGE =
  "This link does not work any more. It may have been used already, have expired, or have been issued for another address. You can ask for a new link.";

/** What a successful reset answers. The account is not signed in: it signs in with the new password. */
export const PASSWORD_RESET_DONE_MESSAGE =
  "Your password has been changed and every device was signed out. Sign in with your new password.";

/** The page a reset link opens; the token is in the fragment (`#token=...`). */
export const RESET_PASSWORD_PATH = "/reset-password";

/** The page where a reset link is asked for. */
export const FORGOT_PASSWORD_PATH = "/forgot-password";
