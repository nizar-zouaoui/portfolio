import { ACCESS_PRIVILEGE, RESOURCE, UserContact } from "@nizar-repo/auth-types";
import { createServiceToken } from "@nizar-repo/route-protection";

import { messageOf, requestJson } from "helpers/httpJson";

/** How long the notifications API waits for the auth API before giving up. */
export const AUTH_API_TIMEOUT_MS = 10_000;

/** The name this API's service tokens carry (`service:notifications`). */
export const SERVICE_NAME = "notifications";

/** The message of the auth API's 404 for an account that does not exist. */
export const USER_NOT_FOUND_MESSAGE = "User Not Found!";

const isProduction = () => process.env.NODE_ENV === "production";

/**
 * Where the auth API is, chosen exactly as the practices API chooses it
 * (apps/APIs/practices/src/services/authApi.ts): outside production through
 * the gateway on https://localhost:3000 (whose dev certificate is not
 * checked), in production the auth service on the internal network.
 */
export const authApiBaseUrl = () =>
  isProduction() ? "http://auth:3000/api/v1/auth" : "https://localhost:3000/api/v1/auth";

/** The auth API answered, but not with a usable contact (kept apart from "no such account"). */
export class AuthApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "AuthApiError";
  }
}

const isContact = (body: unknown): body is UserContact =>
  !!body &&
  typeof body === "object" &&
  typeof (body as UserContact).email === "string" &&
  typeof (body as UserContact).username === "string" &&
  ((body as UserContact).fullName === undefined ||
    typeof (body as UserContact).fullName === "string") &&
  ((body as UserContact).pendingEmail === undefined ||
    typeof (body as UserContact).pendingEmail === "string");

/**
 * The contact as the worker uses it: `emailConfirmed` is true only when the
 * auth API said exactly that (an answer without it counts as unconfirmed).
 */
const toContact = (body: UserContact): UserContact => ({
  email: body.email,
  username: body.username,
  ...(body.fullName !== undefined && { fullName: body.fullName }),
  emailConfirmed: body.emailConfirmed === true,
  ...(body.pendingEmail !== undefined && { pendingEmail: body.pendingEmail }),
});

/**
 * The address and names of `userId`, read from the auth API
 * (GET /users/:id/contact) right before an email is sent. The service token
 * is minted right before the call, lives 60 seconds and carries only
 * READ_ALL on USER_CONTACTS. Resolves with null when the account does not
 * exist (the route's 404 "User Not Found!"); rejects on any other answer, a
 * network error or a timeout.
 */
export const getUserContact = async (userId: string): Promise<UserContact | null> => {
  const token = createServiceToken(SERVICE_NAME, [
    { accessPrivilege: ACCESS_PRIVILEGE.READ_ALL, resource: RESOURCE.USER_CONTACTS },
  ]);
  const response = await requestJson(
    `${authApiBaseUrl()}/users/${encodeURIComponent(userId)}/contact`,
    {
      headers: { Authorization: `Bearer ${token}` },
      timeoutMs: AUTH_API_TIMEOUT_MS,
      rejectUnauthorized: isProduction(),
    }
  );
  // Only the route's own 404, not one for a path the auth API (or a
  // gateway in between) does not know: that would skip every email.
  if (response.status === 404 && messageOf(response.body) === USER_NOT_FOUND_MESSAGE) return null;
  if (response.status !== 200 || !isContact(response.body))
    throw new AuthApiError(
      response.status,
      `The auth API answered ${response.status}: ${messageOf(response.body)}`
    );
  return toContact(response.body);
};
