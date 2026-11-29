import { body, param } from "express-validator";

import { isNonNegativeNumber, paginationValidator } from "helpers/validation";

/** Fields an act list can be sorted on. */
export const ACT_SORT_FIELDS = [
  "name",
  "price",
  "description",
  "createdAt",
  "updatedAt",
] as const;

const id = () => param("id", "Invalid Object ID").isMongoId();

const actFields = () => [
  body("name", "Invalid Name").isString().bail().trim().notEmpty(),
  body("price", "Invalid Price").custom(isNonNegativeNumber).toFloat(),
  body("description", "Invalid Description").isString().bail().trim().notEmpty(),
];

export const getActDataValidator = paginationValidator(ACT_SORT_FIELDS);

export const addActDataValidator = actFields();

export const getActDataByIdValidator = [id()];

export const updateActDataValidator = [
  id(),
  ...actFields().map((chain) => chain.optional()),
];

export const deleteActDataValidator = [id()];
