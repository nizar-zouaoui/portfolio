import {
  ErrorRequestHandler,
  NextFunction,
  Request,
  RequestHandler,
  Response,
} from "express";
import { validationResult } from "express-validator";
import createHttpError from "http-errors";

import { toErrorResponse } from "./secureErrorHandling";

export type ServerErrorLogger = (error: unknown) => void;

export interface ErrorHandlingOptions {
  /** Called with every error answered with a 5xx status (default: console.error). */
  onServerError?: ServerErrorLogger;
}

const defaultServerErrorLogger: ServerErrorLogger = (error) =>
  console.error(error);

/**
 * Answers `error` as JSON (`message`, `timestamp`, optional `fields`) with its
 * status, and reports 5xx errors to `onServerError`.
 */
export const sendError = (
  res: Response,
  error: unknown,
  { onServerError = defaultServerErrorLogger }: ErrorHandlingOptions = {}
) => {
  const { status, body } = toErrorResponse(error);
  if (status >= 500) onServerError(error);
  return res.status(status).json(body);
};

/**
 * Express error middleware; register it last, after the routers. It answers
 * the errors that never went through a CustomRouter handler: `protectRoute`
 * (401, 403), the JSON body parser (400, 413) and anything passed to `next`.
 */
export const errorHandler =
  (options: ErrorHandlingOptions = {}): ErrorRequestHandler =>
  (error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(error);
    sendError(res, error, options);
  };

/** Answers 404 for any request no route matched. Register it after the routers. */
export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(createHttpError(404, "Route not found"));
};

/**
 * Request body fields whose submitted value is never echoed back in a 422:
 * passwords, refresh tokens and one-time email link tokens.
 */
export const REDACTED_FIELDS = ["password", "currentPassword", "refreshToken", "token"];

/**
 * Ends a chain of express-validator checks: 422 with the failing fields, or
 * next. Values of sensitive fields (passwords, refresh tokens) are not echoed.
 */
export const validateRequest: RequestHandler = (req, _res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  const fields = errors.array().map((error) => {
    if (
      error.type === "field" &&
      REDACTED_FIELDS.some(
        (field) => error.path === field || error.path.endsWith(`.${field}`)
      )
    ) {
      const { value: _value, ...rest } = error;
      return rest;
    }
    return error;
  });
  throw createHttpError(422, { fields });
};
