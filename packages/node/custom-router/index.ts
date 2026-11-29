import { Router, RouterOptions } from "express";

import { ErrorHandlingOptions } from "./errorHandlers";
import { IMiddleware } from "./IMiddleware";
import middlewareWithTryCatch from "./middlewareWithTryCatch";

/**
 * An Express router whose get/put/post/patch/delete wrap every middleware so
 * that thrown errors become JSON error responses (see secureErrorHandling).
 *
 *   const router = CustomRouter({ onServerError: logger.error })();
 */
const CustomRouter =
  (errorOptions: ErrorHandlingOptions = {}) =>
  (options?: RouterOptions | undefined) => {
    const thisRouter: Router = Router(options);

    const { get, put, post, delete: deleter, patch } = thisRouter;

    function HOFCustomMethod<
      Method extends <U, A, R>(this: U, ...args: A[]) => R,
    >(method: Method) {
      return function customMethod(this: Method, ...args: Parameters<Method>) {
        const [path, ...middlewares] = args;
        const customMiddlewares = middlewares.map((middleware) =>
          middlewareWithTryCatch(middleware as IMiddleware, errorOptions)
        );

        return method.apply(this, [path, ...customMiddlewares]);
      };
    }

    thisRouter.get = HOFCustomMethod(get) as typeof get;
    thisRouter.put = HOFCustomMethod(put) as typeof put;
    thisRouter.post = HOFCustomMethod(post) as typeof post;
    thisRouter.patch = HOFCustomMethod(patch) as typeof patch;
    thisRouter.delete = HOFCustomMethod(deleter) as typeof deleter;

    return thisRouter as Router;
  };

export default CustomRouter;
export type { ErrorHandlingOptions } from "./errorHandlers";
export {
  errorHandler,
  notFoundHandler,
  sendError,
  validateRequest,
} from "./errorHandlers";
export { pick } from "./pick";
