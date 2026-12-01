import { AuthRouteTypes, EmailRouteTypes } from "@nizar-repo/auth-types";
import { unmapIPv4 } from "@nizar-repo/custom-router/trustProxy";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { Request, Response } from "express";
import createHttpError from "http-errors";
import * as authServices from "services/auth";
import * as emailLinksServices from "services/emailLinks";

import {
  beginEmailConfirmAttempt,
  beginEmailLinkRequest,
  beginLoginAttempt,
  beginRefreshAttempt,
  beginSignUpAttempt,
  Refusal,
  tooManyAttemptsMessage,
} from "helpers/rateLimit";

/** What the session keeps about the client: its User-Agent, truncated later. */
const clientInfo = (req: Request<unknown, unknown, unknown, unknown>) => ({
  userAgent: req.get("User-Agent"),
});

/** The refresh token of a request body, whatever the body is. */
const bodyRefreshToken = (body: unknown): unknown =>
  body && typeof body === "object"
    ? (body as { refreshToken?: unknown }).refreshToken
    : undefined;

/**
 * The client address the rate limits count by: req.ip, which the trust proxy
 * setting (src/app.ts) makes the address the gateway saw.
 */
export const clientAddress = (req: Request<unknown, unknown, unknown, unknown>) =>
  unmapIPv4(req.ip ?? req.socket.remoteAddress ?? "unknown");

/** 429 with Retry-After (seconds), in the usual JSON error shape. */
export const tooManyAttempts = (res: Response, { retryAfterSeconds }: Refusal) => {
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
    token = await authServices.classicSignIn(req.body, clientInfo(req));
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

  const token = await authServices.classicSignUp(req.body, clientInfo(req));
  res.status(201).send(token);
};

/**
 * POST /auth/refresh: a new access token (and, when rotated, a new refresh
 * token) for the refresh token in the body. Rate limited per address before
 * the token is looked at; any token that renews nothing is the same 401.
 */
export const refresh = async (
  req: Request<unknown, unknown, unknown, unknown>,
  res: Response<AuthRouteTypes["/auth/refresh/"]["POST"]["response"]>
) => {
  const attempt = await beginRefreshAttempt(clientAddress(req));
  if (!attempt.allowed) throw tooManyAttempts(res, attempt);

  let tokens;
  try {
    tokens = await authServices.refresh(bodyRefreshToken(req.body));
  } catch (error) {
    await attempt.settle(isStatus(error, 401) ? "failed" : "cancelled");
    throw error;
  }
  await attempt.settle("succeeded");
  res.status(200).send(tokens);
};

/**
 * POST /auth/logout: ends the session of the refresh token in the body.
 * Always 204, whether there was such a session or not (idempotent, and it
 * tells nothing about the token); no access token needed.
 */
export const logout = async (
  req: Request<unknown, unknown, unknown, unknown>,
  res: Response
) => {
  await authServices.logout(bodyRefreshToken(req.body));
  res.status(204).end();
};

/** POST /auth/logout-all: ends every session of the caller's account. 204. */
export const logoutAll = async (
  _: Request<unknown, unknown, unknown, unknown>,
  res: Response<void, { token: TokenPayloadType }>
) => {
  // authenticate() validated the access token and put its payload here.
  await authServices.logoutAll(res.locals.token.userId);
  res.status(204).end();
};

/**
 * POST /auth/email/confirm `{ token }`: uses a one-time email link. No
 * session needed (the link may be opened in another browser). Rate limited
 * per address before the token is looked at; a token that confirms nothing
 * keeps its count and is the same 400 whatever the reason.
 */
export const confirmEmail = async (
  req: Request<unknown, unknown, unknown, unknown>,
  res: Response<EmailRouteTypes["/auth/email/confirm"]["POST"]["response"]>
) => {
  const attempt = await beginEmailConfirmAttempt(clientAddress(req));
  if (!attempt.allowed) throw tooManyAttempts(res, attempt);

  const token =
    req.body && typeof req.body === "object"
      ? (req.body as { token?: unknown }).token
      : undefined;
  let result;
  try {
    result = await emailLinksServices.confirmEmailToken(token);
  } catch (error) {
    await attempt.settle(isStatus(error, 400) ? "failed" : "cancelled");
    throw error;
  }
  await attempt.settle("succeeded");
  res.status(200).send(result);
};

/** The one answer of POST /auth/email/resend, whether a link was sent or not. */
export const EMAIL_LINK_REQUESTED_MESSAGE =
  "If there is an address to confirm, a new link is on its way. Check your inbox.";

/**
 * POST /auth/email/resend `{ purpose? }`: the signed-in account's link
 * again (its address, or its pending new address). Counted per account and
 * per address whatever happens; 202 with the same message whether a link
 * was sent or not (an account that is confirmed already gets nothing).
 */
export const resendEmailLink = async (
  req: Request<unknown, unknown, EmailRouteTypes["/auth/email/resend"]["POST"]["body"], unknown>,
  res: Response<
    EmailRouteTypes["/auth/email/resend"]["POST"]["response"],
    { token: TokenPayloadType }
  >
) => {
  const { userId } = res.locals.token;
  const attempt = await beginEmailLinkRequest(clientAddress(req), userId);
  if (!attempt.allowed) throw tooManyAttempts(res, attempt);
  await emailLinksServices.resendLink(userId, req.body.purpose ?? "email-confirmation");
  res.status(202).send({ message: EMAIL_LINK_REQUESTED_MESSAGE });
};
