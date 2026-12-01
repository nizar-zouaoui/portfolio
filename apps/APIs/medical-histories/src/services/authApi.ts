import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { createServiceToken } from "@nizar-repo/route-protection";

import { messageOf, requestJson } from "helpers/httpJson";

/** How long the medical-histories API waits for the auth API before giving up. */
export const AUTH_API_TIMEOUT_MS = 10_000;

/** The name this API's service tokens carry (`service:medical-histories`). */
export const SERVICE_NAME = "medical-histories";

const isProduction = () => process.env.NODE_ENV === "production";

/**
 * Where the auth API is, chosen exactly as the practices and notifications
 * APIs choose it: outside production through the gateway on
 * https://localhost:3000 (whose dev certificate is not checked), in
 * production the auth service on the internal network.
 */
export const authApiBaseUrl = () =>
  isProduction() ? "http://auth:3000/api/v1/auth" : "https://localhost:3000/api/v1/auth";

/** The auth API could not say whether the address is confirmed. */
export class AuthApiError extends Error {
  constructor(readonly status: number | undefined, message: string) {
    super(message);
    this.name = "AuthApiError";
  }
}

/**
 * Whether the account's email address is confirmed now
 * (GET /users/:id/email-confirmation of the auth API). The service token is
 * minted right before the call, lives 60 seconds and carries only READ_ALL
 * on EMAIL_CONFIRMATIONS. Resolves true or false only when the auth API
 * answered exactly that; rejects with AuthApiError on any other answer
 * (an unknown account included), a network error or a timeout, so the
 * caller fails closed.
 */
export const isAccountEmailConfirmed = async (userId: string): Promise<boolean> => {
  const token = createServiceToken(SERVICE_NAME, [
    { accessPrivilege: ACCESS_PRIVILEGE.READ_ALL, resource: RESOURCE.EMAIL_CONFIRMATIONS },
  ]);
  let response;
  try {
    response = await requestJson(
      `${authApiBaseUrl()}/users/${encodeURIComponent(userId)}/email-confirmation`,
      {
        headers: { Authorization: `Bearer ${token}` },
        timeoutMs: AUTH_API_TIMEOUT_MS,
        rejectUnauthorized: isProduction(),
      }
    );
  } catch (error) {
    throw new AuthApiError(undefined, `The auth API could not be reached: ${(error as Error).message}`);
  }
  const confirmed = (response.body as { emailConfirmed?: unknown } | null)?.emailConfirmed;
  if (response.status !== 200 || typeof confirmed !== "boolean")
    throw new AuthApiError(
      response.status,
      `The auth API answered ${response.status}: ${messageOf(response.body)}`
    );
  return confirmed;
};
