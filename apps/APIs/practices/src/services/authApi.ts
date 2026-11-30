import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { createServiceToken } from "@nizar-repo/route-protection";

import { postJson } from "helpers/httpJson";

/** How long the practices API waits for the auth API before giving up. */
export const AUTH_API_TIMEOUT_MS = 10_000;

/** The name this API's service tokens carry (`service:practices`). */
export const SERVICE_NAME = "practices";

const isProduction = () => process.env.NODE_ENV === "production";

/**
 * Where the auth API is, chosen exactly as @nizar-repo/server-sdk chooses it
 * for the patients API's call to the medical-histories API: outside
 * production through the gateway on https://localhost:3000 (whose dev
 * certificate is not checked), in production the auth service on the
 * internal network. There is no variable for it, as for that call.
 */
export const authApiBaseUrl = () =>
  isProduction()
    ? "http://auth:3000/api/v1/auth"
    : "https://localhost:3000/api/v1/auth";

const messageOf = (body: unknown) =>
  body && typeof body === "object" && "message" in body
    ? String((body as { message: unknown }).message)
    : String(body);

/**
 * Asks the auth API to make `userId` a DOCTOR of `practiceId`
 * (POST /users/:id/practice-membership). The service token is minted right
 * before the call, lives 60 seconds and carries only WRITE_ALL on
 * PRACTICE_MEMBERSHIPS. Resolves when the auth API answered 200 (also when
 * the account already was a doctor of that practice); rejects otherwise,
 * including on a timeout.
 */
export const grantDoctorMembership = async (userId: string, practiceId: string) => {
  const token = createServiceToken(SERVICE_NAME, [
    {
      accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL,
      resource: RESOURCE.PRACTICE_MEMBERSHIPS,
    },
  ]);
  const response = await postJson(
    `${authApiBaseUrl()}/users/${encodeURIComponent(userId)}/practice-membership`,
    { practiceId },
    {
      headers: { Authorization: `Bearer ${token}` },
      timeoutMs: AUTH_API_TIMEOUT_MS,
      rejectUnauthorized: isProduction(),
    }
  );
  if (response.status !== 200)
    throw new Error(
      `The auth API answered ${response.status}: ${messageOf(response.body)}`
    );
};
