import type { RegisterOptions } from "react-hook-form";

import { FORGOT_PASSWORD_PATH } from "@nizar-repo/auth-types/security/passwordReset";

/** The parts of react-hook-form's rules these use: fit for any form's field. */
export type PasswordRules = Pick<RegisterOptions, "required" | "minLength" | "validate">;

/**
 * The rules of a new password in the browser, with their messages: the
 * sign-up form and the password reset form use these, so both ask for the
 * same thing. The auth API checks its own rules again (at least 8
 * characters, at most 1024).
 */
export const NEW_PASSWORD_RULES: PasswordRules = {
  required: "Password is required",
  minLength: {
    value: 8,
    message: "Password must be at least 8 characters long",
  },
  validate: (value: string) => {
    if (!/[A-Z]/.test(value)) {
      return "Password must contain at least one uppercase letter";
    }
    if (!/[a-z]/.test(value)) {
      return "Password must contain at least one lowercase letter";
    }
    if (!/\d/.test(value)) {
      return "Password must contain at least one number";
    }
    if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>?]/.test(value)) {
      return "Password must contain at least one special character";
    }
    return true;
  },
};

export const NEW_PASSWORD_HELP_TEXT =
  "Must include: uppercase, lowercase, number, and special character";

/** The repeat field: required, and equal to the password field's value. */
export const repeatPasswordRules = (password: () => string): PasswordRules => ({
  required: "Please confirm your password",
  validate: (value: string) => value === password() || "Passwords do not match",
});

/** Where the sign-in form's "Forgot your password?" link leads (the Next client's page). */
export const FORGOT_PASSWORD_HREF = FORGOT_PASSWORD_PATH;
