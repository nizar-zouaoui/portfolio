import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { NextFunction, Request, Response } from "express";
import createError from "http-errors";

import { createSecureToken, validateTokenSecure } from "./secureJWT";
import { IAccessResource, IRole, TokenPayloadType } from "./tokenPayloadType";

type AnyRequest = Request<any, any, any, any>;
type AnyResponse = Response<any>;

/**
 * Requires a valid bearer token and nothing else; the decoded payload is put
 * on `res.locals.token`. Use it for self-service routes (my profile, refresh
 * my token) that every signed-in account may call.
 */
export const authenticate =
  () => (req: AnyRequest, res: AnyResponse, next: NextFunction) => {
    try {
      res.locals.token = validateTokenSecure(req.get("Authorization"));
      return next();
    } catch (error) {
      return next(error);
    }
  };

/**
 * Requires a valid bearer token whose role grants `accessPrivilege` on
 * `resource`: 401 without a valid token, 403 without the privilege.
 */
export const protectRoute =
  (accessPrivilege: ACCESS_PRIVILEGE, resource: RESOURCE) =>
  (req: AnyRequest, res: AnyResponse, next: NextFunction) => {
    try {
      const decodedToken = validateTokenSecure(req.get("Authorization"));

      res.locals.token = decodedToken;

      if (!hasAccess(decodedToken.role, { accessPrivilege, resource })) {
        console.warn(
          `Unauthorized access attempt: ${decodedToken.role.name} tried to access ${resource} with ${accessPrivilege}`
        );
        throw createError(403, "Insufficient permissions for this resource");
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };

/**
 * Whether `role` grants exactly `required`. Privileges are literal (READ_ALL
 * does not imply READ). The GOD role has every privilege; wildcard ("*")
 * entries are honoured for GOD only and ignored on any other role.
 */
export const hasAccess = (role: IRole, required: IAccessResource): boolean => {
  if (role.name === DEFAULT_ROLES_NAMES.GOD) return true;

  return role.accessResources.some(
    (accessResource) =>
      accessResource.accessPrivilege === required.accessPrivilege &&
      accessResource.resource === required.resource
  );
};

/** Lifetime of a service token: long enough for one call, no more. */
export const SERVICE_TOKEN_EXPIRES_IN = "60s";

/** Role name carried by service tokens; no account has it. */
export const SERVICE_ROLE_NAME = "SERVICE";

/**
 * Mints a short-lived token for one API calling another (same shared-secret
 * trust model as user tokens). Mint it per call, right before the request.
 * It grants only `accessResources` and cannot be refreshed or used as a user
 * account: its subject is `service:<name>`, not a user id. `practiceId`, when
 * given, is the practice of the user the call is made for (taken from that
 * user's verified token), so the other API scopes the call to it.
 */
export const createServiceToken = (
  serviceName: string,
  accessResources: IAccessResource[],
  { practiceId }: { practiceId?: string } = {}
): string => {
  if (!/^[a-z][a-z0-9-]*$/.test(serviceName)) {
    throw new Error(`Invalid service name: ${serviceName}`);
  }
  if (practiceId !== undefined && (typeof practiceId !== "string" || !practiceId)) {
    throw new Error("Invalid practiceId for a service token");
  }
  const payload: TokenPayloadType = {
    userId: `service:${serviceName}`,
    email: `${serviceName}@services.internal`,
    role: { name: SERVICE_ROLE_NAME, accessResources },
    ...(practiceId !== undefined && { practiceId }),
  };
  return createSecureToken(payload, { expiresIn: SERVICE_TOKEN_EXPIRES_IN });
};

/** The message of the 403 answered by `requireService` to any other token. */
export const SERVICE_ONLY_MESSAGE = "Only a service may call this route";

/** Whether a verified token is the service token `createServiceToken(serviceName, ...)` mints. */
export const isServiceToken = (
  token: TokenPayloadType | undefined,
  serviceName: string
): boolean =>
  !!token &&
  token.role?.name === SERVICE_ROLE_NAME &&
  token.userId === `service:${serviceName}`;

/**
 * Requires the verified token (put on `res.locals.token` by `protectRoute`,
 * which must run first) to be the service token of `serviceName`: role
 * SERVICE and subject `service:<serviceName>`. Anything else, GOD included,
 * gets 403; no verified token before it is a 401 (a wiring mistake). Use it
 * on routes meant for one other API only, after `protectRoute` with a
 * privilege that only that service token carries. GOD's wildcard passes
 * `protectRoute`, but a user token's subject is the account's id, never
 * `service:<name>`, so no account passes this check, whatever its role is
 * called or holds.
 */
export const requireService =
  (serviceName: string) =>
  (_req: AnyRequest, res: AnyResponse, next: NextFunction) => {
    const token = res.locals.token as TokenPayloadType | undefined;
    if (!token) return next(createError(401, "Authorization header is required"));
    if (!isServiceToken(token, serviceName))
      return next(createError(403, SERVICE_ONLY_MESSAGE));
    return next();
  };

/** The message of the 403 answered to a token without a practice. */
export const NO_PRACTICE_MESSAGE = "No practice";

/**
 * Requires the verified token (put on `res.locals.token` by `protectRoute`
 * or `authenticate`, which must run first) to carry a `practiceId`, and puts
 * it on `res.locals.practiceId`. Answers 403 "No practice" otherwise, and
 * 401 if no token was verified before it (a wiring mistake, never a pass).
 *
 * Clinical data is scoped to this value only: it comes from the signed
 * token, never from the path, the query or the body. GOD is no exception.
 */
export const requirePractice =
  () => (_req: AnyRequest, res: AnyResponse, next: NextFunction) => {
    const token = res.locals.token as TokenPayloadType | undefined;
    if (!token) return next(createError(401, "Authorization header is required"));
    const { practiceId } = token;
    if (typeof practiceId !== "string" || practiceId.length === 0)
      return next(createError(403, NO_PRACTICE_MESSAGE));
    res.locals.practiceId = practiceId;
    return next();
  };

/**
 * The caller's practice, as `requirePractice` stored it. Throws 403 "No
 * practice" when it is missing, so a handler mounted without
 * `requirePractice` can never run unscoped.
 */
export const callerPracticeId = (res: AnyResponse): string => {
  const practiceId: unknown = res.locals.practiceId;
  if (typeof practiceId !== "string" || practiceId.length === 0)
    throw createError(403, NO_PRACTICE_MESSAGE);
  return practiceId;
};
