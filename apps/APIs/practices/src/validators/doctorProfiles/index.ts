import {
  DOCTOR_PROFILE_LIMITS,
  PUBLIC_DOCTORS_LIMITS,
} from "@nizar-repo/practices-types";
import { QueryFieldError } from "@nizar-repo/shared-types/validation";
import { NextFunction, Request, Response } from "express";
import { body } from "express-validator";
import createHttpError from "http-errors";

const {
  DISPLAY_NAME_MAX,
  TITLE_MAX,
  TAGS_MAX_COUNT,
  TAG_MAX_LENGTH,
  BIO_MAX,
} = DOCTOR_PROFILE_LIMITS;

/**
 * A list of short texts (specialities, languages), normalised: every entry
 * trimmed, empty entries dropped, and duplicates removed ignoring case (the
 * first spelling is kept).
 */
export const normaliseTags = (values: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const tag = value.trim();
    const key = tag.toLocaleLowerCase("en");
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
  }
  return result;
};

const tags = (path: "specialities" | "languages", label: string) =>
  body(path)
    .optional()
    .custom(
      (value: unknown) =>
        Array.isArray(value) && value.every((entry) => typeof entry === "string")
    )
    .withMessage(`${label} must be a list of texts`)
    .bail()
    .customSanitizer((value: string[]) => normaliseTags(value))
    .custom((value: string[]) => value.length <= TAGS_MAX_COUNT)
    .withMessage(`At most ${TAGS_MAX_COUNT} ${label.toLowerCase()}`)
    .bail()
    .custom((value: string[]) => value.every((tag) => tag.length <= TAG_MAX_LENGTH))
    .withMessage(`Each entry must be at most ${TAG_MAX_LENGTH} characters`);

const optionalText = (path: string, label: string, max: number) =>
  body(path)
    .optional()
    .isString()
    .withMessage(`${label} must be text`)
    .bail()
    .trim()
    .isLength({ max })
    .withMessage(`${label} must be at most ${max} characters`);

/**
 * PUT /doctor-profiles/mine. `displayName` is required (1 to 100 after
 * trimming); `title`, `bio` optional text ("" clears them); `specialities`,
 * `languages` optional lists, normalised; `isListed` optional true or false
 * (a real boolean, not "true"). Every other field is ignored by the service.
 */
export const saveMyProfileValidator = [
  body("displayName")
    .isString()
    .withMessage("Display name is required")
    .bail()
    .trim()
    .isLength({ min: 1, max: DISPLAY_NAME_MAX })
    .withMessage(`Display name must be 1 to ${DISPLAY_NAME_MAX} characters`),
  optionalText("title", "Title", TITLE_MAX),
  tags("specialities", "Specialities"),
  tags("languages", "Languages"),
  optionalText("bio", "Bio", BIO_MAX),
  body("isListed")
    .optional()
    .custom((value: unknown) => typeof value === "boolean")
    .withMessage("isListed must be true or false"),
];

/** What GET /public/doctors puts on `res.locals.publicQuery`. */
export type ValidPublicDoctorsQuery = {
  page: number;
  limit: number;
  filters: { city?: string; q?: string; speciality?: string };
};

const TEXT_FILTERS = ["city", "q", "speciality"] as const;

/**
 * GET /public/doctors: `page` (1 to 10000, default 1), `limit` (1 to 50,
 * default 10), and the text filters `city`, `q`, `speciality` (one text each,
 * at most 100 characters; trimmed; empty means no filter). Anything else in
 * a known parameter is a 422 naming it, in the shape of the other lists.
 */
export const publicDoctorsQueryValidator = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const query = req.query as Record<string, unknown>;
  const errors: QueryFieldError[] = [];
  const reject = (path: string, msg: string) =>
    errors.push({ type: "field", location: "query", path, value: query[path], msg });

  const integer = (name: "page" | "limit", fallback: number, max: number) => {
    const raw = query[name];
    if (raw === undefined) return fallback;
    if (typeof raw !== "string" || !/^\d+$/.test(raw.trim())) {
      reject(name, `${name} must be an integer`);
      return fallback;
    }
    const value = Number(raw);
    if (value < 1) reject(name, `${name} must be at least 1`);
    else if (value > max) reject(name, `${name} cannot exceed ${max}`);
    return value;
  };

  const page = integer("page", 1, PUBLIC_DOCTORS_LIMITS.MAX_PAGE);
  const limit = integer(
    "limit",
    PUBLIC_DOCTORS_LIMITS.DEFAULT_LIMIT,
    PUBLIC_DOCTORS_LIMITS.MAX_LIMIT
  );

  const filters: ValidPublicDoctorsQuery["filters"] = {};
  for (const name of TEXT_FILTERS) {
    const raw = query[name];
    if (raw === undefined) continue;
    if (typeof raw !== "string") reject(name, `${name} must be one text`);
    else if (raw.length > PUBLIC_DOCTORS_LIMITS.MAX_TEXT_LENGTH)
      reject(
        name,
        `${name} cannot exceed ${PUBLIC_DOCTORS_LIMITS.MAX_TEXT_LENGTH} characters`
      );
    else if (raw.trim()) filters[name] = raw.trim();
  }

  if (errors.length > 0) throw createHttpError(422, { fields: errors });
  res.locals.publicQuery = { page, limit, filters } satisfies ValidPublicDoctorsQuery;
  next();
};

/** At most this many ids in one GET /public/doctors-by-id (DOCTORS_BY_ID_MAX). */
export const DOCTORS_BY_ID_LIMIT = 20;
const DOCTOR_ID = /^[0-9a-f]{24}$/;

/**
 * GET /public/doctors-by-id?ids=a,b,c: `ids` is one text of 1 to 20
 * comma-separated 24-hex doctor ids (any case; lower-cased, duplicates
 * removed, order kept). Anything else is a 422 naming `ids`. The result goes
 * to `res.locals.doctorIds`.
 */
export const doctorsByIdQueryValidator = (req: Request, res: Response, next: NextFunction) => {
  const raw = (req.query as Record<string, unknown>).ids;
  const reject = (msg: string) =>
    createHttpError(422, {
      fields: [{ type: "field", location: "query", path: "ids", value: raw, msg }],
    });
  if (typeof raw !== "string" || raw.trim() === "")
    throw reject("ids must be one text of comma-separated doctor ids");
  const ids = [...new Set(raw.split(",").map((id) => id.trim().toLowerCase()))];
  if (ids.length > DOCTORS_BY_ID_LIMIT)
    throw reject(`At most ${DOCTORS_BY_ID_LIMIT} doctor ids`);
  if (!ids.every((id) => DOCTOR_ID.test(id)))
    throw reject("Each id must be a 24-character hexadecimal id");
  res.locals.doctorIds = ids;
  next();
};
