import { validatePaginationQuery } from "@nizar-repo/shared-types/validation";
import { NextFunction, Request, Response } from "express";
import { body, param, query, ValidationChain } from "express-validator";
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
 * Validates page, limit, sort-field, sort-direction, keyword,
 * `medicalHistoryIds` and `archived`; the result goes to
 * `res.locals.pagination` and `res.locals.patientFilter`.
 */
export const getPatientDataValidator = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const result = validatePaginationQuery(req.query, {
    allowedSortFields: PATIENT_SORT_FIELDS,
  });
  const errors = [...result.errors];
  const medicalHistoryIds = parseMedicalHistoryIds(req.query.medicalHistoryIds);
  const archived = parseArchivedFlag(req.query.archived);
  if (archived === null)
    errors.push({
      type: "field",
      location: "query",
      path: "archived",
      value: req.query.archived,
      msg: ARCHIVED_FLAG_MESSAGE,
    });
  if (medicalHistoryIds === null)
    errors.push({
      type: "field",
      location: "query",
      path: "medicalHistoryIds",
      value: req.query.medicalHistoryIds,
      msg: `medicalHistoryIds must be 1 to ${MAX_MEDICAL_HISTORY_IDS} comma-separated ids`,
    });
  if (errors.length) throw createHttpError(422, { fields: errors });
  res.locals.pagination = result.data;
  res.locals.patientFilter = {
    ...(medicalHistoryIds && { medicalHistoryIds }),
    ...(archived !== undefined && { archived }),
  };
  next();
};

export const MAX_MEDICAL_HISTORY_IDS = 100;

/** The message of a malformed `archived` query parameter. */
export const ARCHIVED_FLAG_MESSAGE = 'archived must be "true" or "false"';

/**
 * The `archived` query parameter: absent is undefined; exactly the text
 * "true" or "false" is that boolean; anything else (another text, a repeated
 * parameter, an object) is null.
 */
export const parseArchivedFlag = (raw: unknown): boolean | undefined | null => {
  if (raw === undefined) return undefined;
  if (raw === "true") return true;
  if (raw === "false") return false;
  return null;
};
const OBJECT_ID = /^[0-9a-f]{24}$/i;

/**
 * `medicalHistoryIds`: absent (undefined), or one text of 1 to
 * MAX_MEDICAL_HISTORY_IDS comma-separated 24-hex ids (spaces around ids
 * allowed, repeats merged); anything else (an array, an object, an empty
 * or malformed entry, too many ids) is null.
 */
export const parseMedicalHistoryIds = (
  raw: unknown
): string[] | undefined | null => {
  if (raw === undefined) return undefined;
  if (typeof raw !== "string") return null;
  const ids = raw.split(",").map((id) => id.trim().toLowerCase());
  if (ids.some((id) => !OBJECT_ID.test(id))) return null;
  const unique = [...new Set(ids)];
  return unique.length <= MAX_MEDICAL_HISTORY_IDS ? unique : null;
};

/** Plain text of 1 to `max` characters, without control characters. */
const plainText = (max: number) => (value: unknown) =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  value.length <= max &&
  ![...value].some(
    (char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127
  );

/** A real calendar date "YYYY-MM-DD". */
const isCalendarDate = (value: unknown) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
};

/** The phone rule of online bookings and account profiles. */
const MATCH_PHONE_PATTERN = /^[0-9+().\-\s]{3,30}$/;

export const MATCH_NEEDS_DATE_OR_PHONE = "Give a birth date or a phone number";

/**
 * GET /patients/matches: every detail is optional and must be a single text
 * (an array or an object from `?a[]=` or `?a[$ne]=` is refused); at least a
 * birth date or a phone number is needed, since both matching rules need one.
 */
export const getPatientMatchesValidator = [
  query("fullName", "fullName must be a text of at most 100 characters")
    .optional()
    .custom(plainText(100)),
  query("birthDate", "birthDate must be a real date YYYY-MM-DD")
    .optional()
    .custom(isCalendarDate),
  query(
    "phoneNumber",
    "phoneNumber must be 3 to 30 digits, spaces or + ( ) - ."
  )
    .optional()
    .custom(
      (value: unknown) =>
        typeof value === "string" && MATCH_PHONE_PATTERN.test(value)
    ),
  query("email", "email must be a text of at most 254 characters")
    .optional()
    .custom(plainText(254)),
  query("birthDate", MATCH_NEEDS_DATE_OR_PHONE).custom(
    (_value: unknown, { req }) =>
      req.query?.birthDate !== undefined || req.query?.phoneNumber !== undefined
  ),
];

export const addPatientDataValidator = patientFields("", { optional: false });

export const getPatientDataByIdValidator = [id()];

export const updatePatientDataValidator = [
  id(),
  ...patientFields("", { optional: true }),
];

export const deletePatientDataValidator = [id()];

export const restorePatientDataValidator = [id()];

/** The body is an array of patients (as the SDK sends it). */
export const addPatientDataBulkValidator = [
  body()
    .isArray({ min: 1, max: MAX_BULK_PATIENTS })
    .withMessage(`Expected an array of 1 to ${MAX_BULK_PATIENTS} patients`),
  body("*", "Invalid patient").isObject(),
  ...patientFields("*.", { optional: false }),
];
