import { DOCTOR_APPLICATION_STATUS } from "@nizar-repo/practices-types";
import { validatePaginationQuery } from "@nizar-repo/shared-types/validation";
import { NextFunction, Request, Response } from "express";
import { body, param } from "express-validator";
import createHttpError from "http-errors";
import {
  MAX_ADDRESS_PART_LENGTH,
  MAX_NAME_LENGTH,
  PHONE_NUMBER_PATTERN,
} from "validators/practices";

/** Fields an application list can be sorted on. */
export const APPLICATION_SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "status",
  "practiceName",
  "applicantEmail",
  "decidedAt",
] as const;

export const MAX_LICENCE_NUMBER_LENGTH = 100;
export const MAX_REJECTION_REASON_LENGTH = 1000;

const id = () => param("id", "Invalid Object ID").isMongoId();

const requiredText = (path: string, message: string, max: number) =>
  body(path, message)
    .isString()
    .bail()
    .trim()
    .isLength({ min: 1, max })
    .withMessage(`${message}: 1 to ${max} characters`);

const optionalText = (path: string, message: string, max: number) =>
  body(path, message)
    .optional()
    .isString()
    .bail()
    .trim()
    .isLength({ max })
    .withMessage(`${message}: at most ${max} characters`);

/**
 * POST /applications: practice name, city, phone and licence number are
 * required; street, postal code and country optional. The phone follows the
 * practice's own rule. Any other field is ignored by the service.
 */
export const createApplicationValidator = [
  requiredText("practiceName", "Invalid Practice Name", MAX_NAME_LENGTH),
  body("address", "Invalid Address").isObject(),
  requiredText("address.city", "Invalid city", MAX_ADDRESS_PART_LENGTH),
  optionalText("address.street", "Invalid street", MAX_ADDRESS_PART_LENGTH),
  optionalText("address.postalCode", "Invalid postalCode", MAX_ADDRESS_PART_LENGTH),
  optionalText("address.country", "Invalid country", MAX_ADDRESS_PART_LENGTH),
  body("phoneNumber", "Invalid Phone Number")
    .isString()
    .bail()
    .trim()
    .matches(PHONE_NUMBER_PATTERN),
  requiredText("licenceNumber", "Invalid Licence Number", MAX_LICENCE_NUMBER_LENGTH),
];

/**
 * GET /applications: the pagination query (page, limit, sort-field,
 * sort-direction, keyword) plus an optional `status`; the result goes to
 * `res.locals.pagination`.
 */
export const getApplicationsValidator = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const result = validatePaginationQuery(req.query, {
    allowedSortFields: APPLICATION_SORT_FIELDS,
  });
  const errors = [...result.errors];
  const { status } = req.query;
  const statuses = Object.values(DOCTOR_APPLICATION_STATUS) as string[];
  if (status !== undefined && (typeof status !== "string" || !statuses.includes(status)))
    errors.push({
      type: "field",
      location: "query",
      path: "status",
      value: status,
      msg: `status must be one of: ${statuses.join(", ")}`,
    });
  if (errors.length) throw createHttpError(422, { fields: errors });
  res.locals.pagination = {
    ...result.data,
    ...(status !== undefined && { status }),
  };
  next();
};

export const getApplicationByIdValidator = [id()];

export const approveApplicationValidator = [id()];

export const rejectApplicationValidator = [
  id(),
  requiredText("reason", "Invalid Reason", MAX_REJECTION_REASON_LENGTH),
];
