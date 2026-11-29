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
