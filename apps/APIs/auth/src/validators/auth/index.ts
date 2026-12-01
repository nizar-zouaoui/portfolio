import { body } from "express-validator";

/** Longest password accepted (bounds the hashing work per request). */
export const MAX_PASSWORD_LENGTH = 1024;
/**
 * Shortest password a new account may have: the sign-up form's rule, now
 * checked on the password as typed. Login accepts any length, so an older
 * account with a shorter password can still sign in.
 */
export const MIN_NEW_PASSWORD_LENGTH = 8;
export const MAX_USERNAME_LENGTH = 64;

/**
 * What a browser tab loaded before the password was sent as typed submits:
 * the SHA-256 hex digest of the password. Sign-up refuses it as a new
 * password (with a hint to reload), because the account would otherwise
 * store the digest as its password and the typed password would never work.
 */
export const DIGEST_LIKE_PASSWORD = /^[0-9a-f]{64}$/i;
export const STALE_PAGE_MESSAGE =
  "This page is out of date. Reload it and try again.";

const email = () =>
  body("email", "Invalid email").isString().bail().trim().isEmail();

const password = () =>
  body("password", "Invalid password")
    .isString()
    .bail()
    .isLength({ min: 1, max: MAX_PASSWORD_LENGTH });

const newPassword = () =>
  body("password", "Invalid password")
    .isString()
    .bail()
    .isLength({ max: MAX_PASSWORD_LENGTH })
    .bail()
    .isLength({ min: MIN_NEW_PASSWORD_LENGTH })
    .withMessage(
      `Password must be at least ${MIN_NEW_PASSWORD_LENGTH} characters long`
    )
    .bail()
    .not()
    .matches(DIGEST_LIKE_PASSWORD)
    .withMessage(STALE_PAGE_MESSAGE);

export const username = () =>
  body("username", "Invalid username")
    .isString()
    .bail()
    .trim()
    .isLength({ min: 1, max: MAX_USERNAME_LENGTH });

export const classicSignInValidator = [email(), password()];

export const classicSignUpValidator = [email(), newPassword(), username()];

/** POST /auth/email/resend: which link to send again (the address by default). */
export const resendEmailLinkValidator = [
  body("purpose", "purpose must be email-confirmation or email-change")
    .optional()
    .isIn(["email-confirmation", "email-change"]),
];

/** POST /auth/password/forgot: an email (nothing else is looked at). */
export const forgotPasswordValidator = [
  body("email", "Invalid email").isString().bail().trim().isLength({ max: 320 }).bail().isEmail(),
];

/**
 * POST /auth/password/reset: the new password must follow the rules of a
 * new account's password, checked here, before the link is looked at, so
 * a refused password never uses it. The token is not checked here: every
 * token that resets nothing gets the one fixed 400 from the service.
 */
export const resetPasswordValidator = [newPassword()];
