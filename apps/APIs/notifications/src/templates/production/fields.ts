/**
 * Data fields the production templates share, with their express-validator
 * rules (checked when an email is queued, templates/registry).
 */
import {
  CONFIRM_EMAIL_PATH,
  EMAIL_TOKEN_PATTERN,
} from "@nizar-repo/auth-types/security/emailConfirmation";
import {
  FORGOT_PASSWORD_PATH,
  RESET_PASSWORD_PATH,
} from "@nizar-repo/auth-types/security/passwordReset";
import type { ParamSchema } from "express-validator";

import type { RenderContext } from "../registry";

/** A one-time link's token as the auth API makes it: 32 bytes, base64url. */
export const tokenField: ParamSchema = {
  isString: { bail: true },
  matches: { options: EMAIL_TOKEN_PATTERN },
};

/** How many hours the link works (the auth API's setting, 1 to 168). */
export const validHoursField: ParamSchema = {
  isInt: { options: { min: 1, max: 168 } },
  toInt: true,
};

/** "24 hours", "1 hour". */
export const hoursText = (hours: number) => `${hours} hour${hours === 1 ? "" : "s"}`;

/**
 * The confirmation page with the token in the fragment: browsers never send
 * the fragment to a server or in a Referer header.
 */
export const confirmLink = (token: string, { link }: RenderContext) =>
  link(CONFIRM_EMAIL_PATH, { fragment: { token } });

/** How many minutes a short-lived link works (the auth API's setting, 5 to 120). */
export const validMinutesField: ParamSchema = {
  isInt: { options: { min: 1, max: 1440 } },
  toInt: true,
};

/** "30 minutes", "1 minute". */
export const minutesText = (minutes: number) => `${minutes} minute${minutes === 1 ? "" : "s"}`;

/** The reset page with the token in the fragment, like the confirmation link. */
export const resetLink = (token: string, { link }: RenderContext) =>
  link(RESET_PASSWORD_PATH, { fragment: { token } });

/** The page where a new reset link is asked for (no token). */
export const forgotPasswordLink = ({ link }: RenderContext) => link(FORGOT_PASSWORD_PATH);
