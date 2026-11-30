import { validatePaginationQuery } from "@nizar-repo/shared-types/validation";
import { NextFunction, Request, Response } from "express";
import createHttpError from "http-errors";

/**
 * A finite number, or a string holding one. express-validator's isNumeric
 * accepts arrays of numbers (it checks each element), which Mongoose then
 * fails to cast; this does not.
 */
export const isNumberLike = (value: unknown) =>
  (typeof value === "number" && Number.isFinite(value)) ||
  (typeof value === "string" &&
    value.trim() !== "" &&
    Number.isFinite(Number(value)));

export const isNonNegativeNumber = (value: unknown) =>
  isNumberLike(value) && Number(value) >= 0;

/** A date string or timestamp that parses to a real date. */
export const isDate = (value: unknown) =>
  (typeof value === "string" || typeof value === "number") &&
  !isNaN(new Date(value).getTime());

/**
 * Validates page, limit, sort-field (one of `allowedSortFields`),
 * sort-direction and keyword; the result goes to `res.locals.pagination`.
 */
export const paginationValidator =
  (allowedSortFields: readonly string[]) =>
  (req: Request, res: Response, next: NextFunction) => {
    const result = validatePaginationQuery(req.query, { allowedSortFields });
    if (!result.isValid) throw createHttpError(422, { fields: result.errors });
    res.locals.pagination = result.data;
    next();
  };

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

/**
 * Validates page, limit, sort-field (one of `allowedSortFields`),
 * sort-direction, keyword and `archived`; the pagination goes to
 * `res.locals.pagination`, the archived flag (false when absent) to
 * `res.locals.archived`.
 */
export const archivablePaginationValidator =
  (allowedSortFields: readonly string[]) =>
  (req: Request, res: Response, next: NextFunction) => {
    const result = validatePaginationQuery(req.query, { allowedSortFields });
    const errors = [...result.errors];
    const archived = parseArchivedFlag(req.query.archived);
    if (archived === null)
      errors.push({
        type: "field",
        location: "query",
        path: "archived",
        value: req.query.archived,
        msg: ARCHIVED_FLAG_MESSAGE,
      });
    if (errors.length) throw createHttpError(422, { fields: errors });
    res.locals.pagination = result.data;
    res.locals.archived = archived ?? false;
    next();
  };
