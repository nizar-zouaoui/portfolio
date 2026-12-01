import { ACT_DURATION_LIMITS, TIME_STEP_MINUTES } from "@nizar-repo/medical-histories-types";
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

/**
 * A whole number of minutes from 5 to 480 that is a multiple of 5
 * (TIME_STEP_MINUTES), as a JSON number or digits.
 */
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
    minutes <= ACT_DURATION_LIMITS.MAX &&
    minutes % TIME_STEP_MINUTES === 0
  );
};

export const DURATION_MESSAGE = `Duration must be a whole number of minutes from ${ACT_DURATION_LIMITS.MIN} to ${ACT_DURATION_LIMITS.MAX}, in steps of ${TIME_STEP_MINUTES}`;

/**
 * The act's duration: required when an act is created (it decides how long
 * an appointment for the act lasts and the step between the start times
 * offered), optional on update.
 */
const durationField = ({ required }: { required: boolean }) => {
  const chain = body("durationMinutes", DURATION_MESSAGE);
  return (required ? chain.exists({ values: "null" }) : chain.optional())
    .bail()
    .custom(isDuration)
    .bail()
    .toInt();
};

/** Whether patients may book the act online: optional (default false). */
const bookableField = () =>
  body("bookableOnline", "Bookable online must be true or false")
    .optional()
    .custom((value) => typeof value === "boolean");

/** Pagination and `archived` ("true" lists the archived acts instead). */
export const getActDataValidator = archivablePaginationValidator(ACT_SORT_FIELDS);

export const addActDataValidator = [
  ...actFields(),
  durationField({ required: true }),
  bookableField(),
];

export const getActDataByIdValidator = [id()];

export const updateActDataValidator = [
  id(),
  ...actFields().map((chain) => chain.optional()),
  durationField({ required: false }),
  bookableField(),
];

export const deleteActDataValidator = [id()];

export const restoreActDataValidator = [id()];
