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

export const updateUserValidator = [
  id(),
  username().optional(),
  email().optional(),
];

export const updateMeValidator = [username().optional(), email().optional()];

export const getUserByIdValidator = [id()];

export const deleteUserValidator = [id()];
