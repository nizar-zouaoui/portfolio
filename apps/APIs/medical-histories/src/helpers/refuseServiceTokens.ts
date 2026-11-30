import { SERVICE_ROLE_NAME } from "@nizar-repo/route-protection";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { NextFunction, Request, Response } from "express";
import createHttpError from "http-errors";

export const ONLY_AN_ACCOUNT_MESSAGE = "Only an account may link or unlink a patient record";

/**
 * A service token is not an account: it cannot link an account to a patient
 * record or remove a link. Runs after `authenticate()` or `protectRoute()`.
 */
export const refuseServiceTokens = (_req: Request, res: Response, next: NextFunction) => {
  const token = res.locals.token as TokenPayloadType | undefined;
  if (token?.role?.name === SERVICE_ROLE_NAME)
    return next(createHttpError(403, ONLY_AN_ACCOUNT_MESSAGE));
  return next();
};
