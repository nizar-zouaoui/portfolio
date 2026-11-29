import { validatePaginationQuery } from "@nizar-repo/shared-types/validation";
import { NextFunction, Request, Response } from "express";
import { body, param, ValidationChain } from "express-validator";
import createHttpError from "http-errors";

import { isValidNumber } from "libphonenumber-js";

/** Fields a patient list can be sorted on. */
export const PATIENT_SORT_FIELDS = [
  "fullName",
  "birthDate",
  "phoneNumber",
  "email",
  "createdAt",
  "updatedAt",
] as const;

export const MAX_BULK_PATIENTS = 100;

/**
 * Letters of any script (with their combining marks), spaces, apostrophes
 * and hyphens, with at least one letter.
 */
export const FULL_NAME_PATTERN = /^(?=.*\p{L})[\p{L}\p{M}\s'’-]+$/u;

/**
 * Tunisian numbers only (a product decision): the number is checked as
 * "+216-<value>".
 */
export const isTunisianPhoneNumber = (value: unknown) =>
  typeof value === "string" && isValidNumber(`+216-${value}`);

const isDate = (value: unknown) =>
  (typeof value === "string" || typeof value === "number") &&
  !isNaN(new Date(value).getTime());

/** The rules of one patient's fields; `prefix` is "" or "*." for bulk. */
const patientFields = (prefix: string, { optional }: { optional: boolean }) => {
  const chains: ValidationChain[] = [
    body(`${prefix}fullName`, "Invalid Full Name")
      .isString()
      .bail()
      .trim()
      .matches(FULL_NAME_PATTERN)
      .withMessage(
        "Full Name can only contain letters, spaces, hyphens, and apostrophes."
      ),
    body(`${prefix}phoneNumber`, "Invalid Phone Number").custom(
      isTunisianPhoneNumber
    ),
    body(`${prefix}birthDate`, "Invalid Birth Date").custom(isDate),
  ];
  const email = body(`${prefix}email`, "Invalid Email")
    // An empty email means "no email" (the form sends "" when left blank).
    .optional({ values: "falsy" })
    .isString()
    .bail()
    .trim()
    .isEmail();
  return [...(optional ? chains.map((chain) => chain.optional()) : chains), email];
};

const id = () => param("id", "Invalid Object ID").isMongoId();

/**
 * Validates page, limit, sort-field, sort-direction and keyword; the result
 * goes to `res.locals.pagination`.
 */
export const getPatientDataValidator = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const result = validatePaginationQuery(req.query, {
    allowedSortFields: PATIENT_SORT_FIELDS,
  });
  if (!result.isValid) throw createHttpError(422, { fields: result.errors });
  res.locals.pagination = result.data;
  next();
};

export const addPatientDataValidator = patientFields("", { optional: false });

export const getPatientDataByIdValidator = [id()];

export const updatePatientDataValidator = [
  id(),
  ...patientFields("", { optional: true }),
];

export const deletePatientDataValidator = [id()];

/** The body is an array of patients (as the SDK sends it). */
export const addPatientDataBulkValidator = [
  body()
    .isArray({ min: 1, max: MAX_BULK_PATIENTS })
    .withMessage(`Expected an array of 1 to ${MAX_BULK_PATIENTS} patients`),
  body("*", "Invalid patient").isObject(),
  ...patientFields("*.", { optional: false }),
];
