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
 * account: its subject is `service:<name>`, not a user id.
 */
export const createServiceToken = (
  serviceName: string,
  accessResources: IAccessResource[]
): string => {
  if (!/^[a-z][a-z0-9-]*$/.test(serviceName)) {
    throw new Error(`Invalid service name: ${serviceName}`);
  }
  const payload: TokenPayloadType = {
    userId: `service:${serviceName}`,
    email: `${serviceName}@services.internal`,
    role: { name: SERVICE_ROLE_NAME, accessResources },
  };
  return createSecureToken(payload, { expiresIn: SERVICE_TOKEN_EXPIRES_IN });
};
