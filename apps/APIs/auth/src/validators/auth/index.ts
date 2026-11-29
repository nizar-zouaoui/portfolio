import { body } from "express-validator";

/** Longest password value accepted (bounds the hashing work per request). */
export const MAX_PASSWORD_LENGTH = 1024;
export const MAX_USERNAME_LENGTH = 64;

const email = () =>
  body("email", "Invalid email").isString().bail().trim().isEmail();

const password = () =>
  body("password", "Invalid password")
    .isString()
    .bail()
    .isLength({ min: 1, max: MAX_PASSWORD_LENGTH });

export const username = () =>
  body("username", "Invalid username")
    .isString()
    .bail()
    .trim()
    .isLength({ min: 1, max: MAX_USERNAME_LENGTH });

export const classicSignInValidator = [email(), password()];

export const classicSignUpValidator = [email(), password(), username()];
