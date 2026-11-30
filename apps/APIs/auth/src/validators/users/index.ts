import { isPracticeId } from "@nizar-repo/shared-types/practices";
import { body, param } from "express-validator";
import { username } from "validators/auth";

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

export const updateMeValidator =[username().optional(), email().optional()];

export const getUserByIdValidator = [id()];

export const deleteUserValidator = [id()];
