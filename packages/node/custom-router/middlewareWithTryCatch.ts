import { ErrorHandlingOptions, sendError } from "./errorHandlers";
import { IMiddleware } from "./IMiddleware";

/**
 * Wraps a handler so that anything it throws (or rejects with) is answered
 * as a JSON error with the right status instead of reaching Express's
 * default HTML error page.
 */
const middlewareWithTryCatch = <T extends IMiddleware>(
  middleware: T,
  options: ErrorHandlingOptions = {}
): T =>
  (async (req, res, next) => {
    try {
      await middleware(req, res, next);
    } catch (error) {
      if (res.headersSent) return next(error);
      return sendError(res, error, options);
    }
  }) as T;

export default middlewareWithTryCatch;
