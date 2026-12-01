import { PRACTICE_STATUS } from "@nizar-repo/practices-types";
import { validatePaginationQuery } from "@nizar-repo/shared-types/validation";
import { NextFunction, Request, Response } from "express";
import { body, param, query } from "express-validator";
import createHttpError from "http-errors";

/** Fields a practice list can be sorted on. */
export const PRACTICE_SORT_FIELDS = [
  "name",
  "slug",
  "status",
  "createdAt",
  "updatedAt",
] as const;

export const MAX_NAME_LENGTH = 100;
export const MAX_ADDRESS_PART_LENGTH = 200;

/** Digits, spaces and + ( ) - . with at least 3 characters. */
export const PHONE_NUMBER_PATTERN = /^[0-9+().\-\s]{3,30}$/;

const id = () => param("id", "Invalid Object ID").isMongoId();

/**
 * Validates page, limit, sort-field, sort-direction and keyword; the result
 * goes to `res.locals.pagination`.
 */
export const getPracticesValidator = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const result = validatePaginationQuery(req.query, {
    allowedSortFields: PRACTICE_SORT_FIELDS,
  });
  if (!result.isValid) throw createHttpError(422, { fields: result.errors });
  res.locals.pagination = result.data;
  next();
};

export const getPracticeByIdValidator = [id()];

/** GET /practices/:id/email-details?doctorId=: both ids 24-hex; doctorId optional. */
export const getEmailDetailsValidator = [
  id(),
  query("doctorId", "Invalid Object ID").optional().isMongoId(),
];

/**
 * PATCH /practices/mine: every field optional. `name` is a non-empty text;
 * `phoneNumber` and each address part may be "" (removes the value).
 */
export const updateMyPracticeValidator = [
  body("name", "Invalid Name")
    .optional()
    .isString()
    .bail()
    .trim()
    .isLength({ min: 1, max: MAX_NAME_LENGTH })
    .withMessage(`Name must be 1 to ${MAX_NAME_LENGTH} characters`),
  body("phoneNumber", "Invalid Phone Number")
    .optional()
    .isString()
    .bail()
    .trim()
    .custom((value: string) => value === "" || PHONE_NUMBER_PATTERN.test(value)),
  body("address", "Invalid Address").optional().isObject(),
  ...["street", "postalCode", "city", "country"].map((part) =>
    body(`address.${part}`, `Invalid ${part}`)
      .optional()
      .isString()
      .bail()
      .trim()
      .isLength({ max: MAX_ADDRESS_PART_LENGTH })
  ),
];

export const updatePracticeStatusValidator = [
  id(),
  body("status", "Invalid Status").isIn(Object.values(PRACTICE_STATUS)),
];
