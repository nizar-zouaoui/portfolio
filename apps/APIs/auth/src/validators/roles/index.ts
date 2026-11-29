import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { body, param } from "express-validator";

export const MAX_ROLE_NAME_LENGTH = 50;

const name = () =>
  body("name", "Invalid name")
    .isString()
    .bail()
    .trim()
    .isLength({ min: 1, max: MAX_ROLE_NAME_LENGTH });

const accessResources = (optional: boolean) => {
  const chains = [
    body("accessResources", "Invalid access resources").isArray(),
    body("accessResources.*", "Invalid access resource").isObject(),
    body("accessResources.*.accessPrivilege", "Invalid accessPrivilege")
      .isString()
      .bail()
      .isIn(Object.values(ACCESS_PRIVILEGE)),
    body("accessResources.*.resource", "Invalid resource")
      .isString()
      .bail()
      .isIn(Object.values(RESOURCE)),
  ];
  if (optional) chains[0] = chains[0].optional();
  return chains;
};

const id = () => param("id", "Invalid Object ID").isMongoId();

export const createRoleValidator = [name(), ...accessResources(false)];

export const updateRoleValidator = [
  id(),
  name().optional(),
  ...accessResources(true),
];

export const getRoleByIdValidator = [id()];

export const deleteRoleValidator = [id()];

export const assignRoleValidator = [
  body("userId", "Invalid Object user Id").isString().bail().isMongoId(),
  body("roleId", "Invalid Object role Id").isString().bail().isMongoId(),
];
