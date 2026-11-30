import { ACT_DURATION_LIMITS } from "@nizar-repo/medical-histories-types";
import { body, param } from "express-validator";

import {
  archivablePaginationValidator,
  isNonNegativeNumber,
} from "helpers/validation";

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

/** A whole number of minutes from 5 to 480, as a JSON number or digits. */
const isDuration = (value: unknown) => {
  const minutes =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\d{1,3}$/.test(value)
        ? Number(value)
        : NaN;
  return (
    Number.isInteger(minutes) &&
    minutes >= ACT_DURATION_LIMITS.MIN &&
    minutes <= ACT_DURATION_LIMITS.MAX
  );
};

/** The booking fields, optional on create (defaults 30 and false) and update. */
const bookingFields = () => [
  body(
    "durationMinutes",
    `Duration must be a whole number of minutes from ${ACT_DURATION_LIMITS.MIN} to ${ACT_DURATION_LIMITS.MAX}`
  )
    .optional()
    .custom(isDuration)
    .bail()
    .toInt(),
  body("bookableOnline", "Bookable online must be true or false")
    .optional()
    .custom((value) => typeof value === "boolean"),
];

/** Pagination and `archived` ("true" lists the archived acts instead). */
export const getActDataValidator = archivablePaginationValidator(ACT_SORT_FIELDS);

export const addActDataValidator = [...actFields(), ...bookingFields()];

export const getActDataByIdValidator = [id()];

export const updateActDataValidator = [
  id(),
  ...actFields().map((chain) => chain.optional()),
  ...bookingFields(),
];

export const deleteActDataValidator = [id()];

export const restoreActDataValidator = [id()];
