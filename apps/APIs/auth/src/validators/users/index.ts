import { isPracticeId } from "@nizar-repo/shared-types/practices";
import {
  isBirthDate,
  normaliseFullName,
  normalisePhoneNumber,
  PROFILE_LIMITS,
} from "@nizar-repo/shared-types/profile";
import { body, param } from "express-validator";
import { MAX_PASSWORD_LENGTH, username } from "validators/auth";

const email = () =>
  body("email", "Invalid email").isString().bail().trim().isEmail();

const id = () => param("id", "Invalid Object ID").isMongoId();

export const createUserValidator = [
  username(),
  email(),
  body("roleId", "Invalid Object role Id").optional().isString().bail().isMongoId(),
];

/**
 * The account's practice, on the admin route only: a 24-hex id sets it, null
 * clears it. Whether that practice exists is not checked here (the auth API
 * does not call the practices API).
 */
const practiceId = () =>
  body("practiceId", "Invalid practice id: a 24-character hexadecimal id or null")
    .optional()
    .custom((value: unknown) => value === null || isPracticeId(value));

export const updateUserValidator = [
  id(),
  username().optional(),
  email().optional(),
  practiceId(),
];

/** POST /users/:id/practice-membership: a 24-hex practice id, required. */
export const setPracticeMembershipValidator = [
  id(),
  body("practiceId", "Invalid practice id: a 24-character hexadecimal id").custom(
    (value: unknown) => isPracticeId(value)
  ),
];

/** GET /users/:id/contact: a valid account id. */
export const getUserContactValidator = [id()];

/** GET /users/:id/email-confirmation: a valid account id. */
export const getEmailConfirmationValidator = [id()];

/** null or "" means "clear this field". */
const isClear = (value: unknown) => value === null || value === "";

/**
 * The profile fields of PATCH /users/me: optional; null or "" clears one;
 * otherwise the rules of @nizar-repo/shared-types/profile (the same as the
 * patient details of an online booking). The value is normalised (trimmed).
 */
export const profileFields = () => [
  body("fullName", `Full name must be ${PROFILE_LIMITS.FULL_NAME_MIN} to ${PROFILE_LIMITS.FULL_NAME_MAX} letters, spaces, hyphens, apostrophes or dots`)
    .optional()
    .custom((value: unknown) => isClear(value) || normaliseFullName(value) !== null)
    .customSanitizer((value: unknown) => (isClear(value) ? null : normaliseFullName(value))),
  body("birthDate", `Birth date must be a real date (YYYY-MM-DD) from ${PROFILE_LIMITS.BIRTH_DATE_MIN}, before today`)
    .optional()
    .custom((value: unknown) => isClear(value) || isBirthDate(value))
    .customSanitizer((value: unknown) => (isClear(value) ? null : value)),
  body("phoneNumber", "Invalid Phone Number: digits, spaces and + ( ) - . (3 to 30 characters)")
    .optional()
    .custom((value: unknown) => isClear(value) || normalisePhoneNumber(value) !== null)
    .customSanitizer((value: unknown) => (isClear(value) ? null : normalisePhoneNumber(value))),
];

/**
 * The current password that a change of email needs (checked by the
 * controller, never echoed back): text up to the password limit. Whether it
 * is required depends on the stored address, so the controller decides.
 */
const currentPassword = () =>
  body("currentPassword", "Invalid current password")
    .optional()
    .isString()
    .bail()
    .isLength({ max: MAX_PASSWORD_LENGTH });

export const updateMeValidator = [
  username().optional(),
  email().optional(),
  currentPassword(),
  ...profileFields(),
];

export const getUserByIdValidator = [id()];

export const deleteUserValidator = [id()];
