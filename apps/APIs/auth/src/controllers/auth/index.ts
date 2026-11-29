import { AuthRouteTypes } from "@nizar-repo/auth-types";
import { unmapIPv4 } from "@nizar-repo/custom-router/trustProxy";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { Request, Response } from "express";
import createHttpError from "http-errors";
import * as authServices from "services/auth";

import {
  beginLoginAttempt,
  beginSignUpAttempt,
  Refusal,
  tooManyAttemptsMessage,
} from "helpers/rateLimit";

/**
 * The client address the rate limits count by: req.ip, which the trust proxy
 * setting (src/app.ts) makes the address the gateway saw.
 */
export const clientAddress = (req: Request<unknown, unknown, unknown, unknown>) =>
  unmapIPv4(req.ip ?? req.socket.remoteAddress ?? "unknown");

/** 429 with Retry-After (seconds), in the usual JSON error shape. */
const tooManyAttempts = (res: Response, { retryAfterSeconds }: Refusal) => {
  res.setHeader("Retry-After", String(retryAfterSeconds));
  return createHttpError(429, tooManyAttemptsMessage(retryAfterSeconds));
};

const isStatus = (error: unknown, status: number) =>
  (error as { status?: unknown } | null)?.status === status;

export const classicSignIn = async (
  req: Request<
    unknown,
    unknown,
    AuthRouteTypes["/auth/classic/login/"]["POST"]["body"],
    unknown
  >,
  res: Response<AuthRouteTypes["/auth/classic/login/"]["POST"]["response"]>
) => {
  // Counted and possibly refused before the password is looked at, so a
  // refused request costs no hashing. Same answer for any email.
  const attempt = await beginLoginAttempt(clientAddress(req), req.body.email);
  if (!attempt.allowed) throw tooManyAttempts(res, attempt);

  let token;
  try {
    token = await authServices.classicSignIn(req.body);
  } catch (error) {
    await attempt.settle(isStatus(error, 401) ? "failed" : "cancelled");
    throw error;
  }
  await attempt.settle("succeeded");
  res.status(200).send(token);
};

export const classicSignUp = async (
  req: Request<
    unknown,
    unknown,
    AuthRouteTypes["/auth/classic/sign-up/"]["POST"]["body"],
    unknown
  >,
  res: Response<AuthRouteTypes["/auth/classic/sign-up/"]["POST"]["response"]>
) => {
  const attempt = await beginSignUpAttempt(clientAddress(req));
  if (!attempt.allowed) throw tooManyAttempts(res, attempt);

  const token = await authServices.classicSignUp(req.body);
  res.status(201).send(token);
};

export const refreshAccessToken = async (
  _: Request<unknown, unknown, unknown, unknown>,
  res: Response<
    AuthRouteTypes["/auth/refresh-access-token/"]["GET"]["response"],
    { token: TokenPayloadType }
  >
) => {
  // authenticate() validated the token and put its payload on res.locals.
  const newToken = await authServices.refreshAccessToken(
    res.locals.token.userId
  );
  res.status(200).send(newToken);
};
