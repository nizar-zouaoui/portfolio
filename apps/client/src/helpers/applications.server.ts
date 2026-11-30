// Server code only: reads the httpOnly session cookie and the token-signing
// secret, and calls the practices API with the session's token. The browser
// never sends a token for these calls; it calls /api/application and this
// code adds the token from the cookie, as updateSession does for the refresh.
import ApiSDK, { isApiError } from "@nizar-repo/server-sdk";
import { createApi } from "sdks";
import "server-only";

import { cookies } from "next/headers";

import { jwtSecret } from "./authStatus.server";
import verifyJwt from "./verify-jwt";

const SUFFIX = "/v1/practices";

/**
 * Where the practices API is, chosen as @nizar-repo/practices-sdk chooses it
 * (this app does not depend on that package): through the gateway outside
 * production, the practices service on the internal network in production.
 */
export const practicesBaseUrl = (api: ApiSDK) =>
  api.baseURL.force
    ? `${api.baseURL.hostname}${SUFFIX}`
    : `http://practices:3000/api${SUFFIX}`;

/** The session's token when its signature and expiry are valid, else null. */
export const sessionToken = async (): Promise<string | null> => {
  const secret = jwtSecret();
  const token = (await cookies()).get("AUTH_SESSION")?.value;
  if (!secret || !token) return null;
  return (await verifyJwt(token, secret)) ? token : null;
};

type TokenRole = {
  name?: string;
  accessResources?: { resource?: string; accessPrivilege?: string }[];
};

/**
 * Whether a (verified) token opens the dashboard's clinic pages, by the
 * dashboard's own rule: the GOD role, or READ_ALL on PATIENTS.
 */
export const tokenHasDashboardAccess = (token: string): boolean => {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")
    ) as { role?: TokenRole } | null;
    const role = payload?.role;
    if (!role) return false;
    if (role.name === "GOD") return true;
    return (
      Array.isArray(role.accessResources) &&
      role.accessResources.some(
        (entry) => entry?.resource === "PATIENTS" && entry?.accessPrivilege === "READ_ALL"
      )
    );
  } catch {
    return false;
  }
};

export type PracticesAnswer = { status: number; body: unknown };

export const UNREACHABLE_MESSAGE =
  "The application service could not be reached. Please try again.";

/**
 * Calls the practices API as the session's account, with a new SDK per call
 * so a token is never shared between requests. Any answer of the API is
 * passed on with its status; a failed connection is a 502.
 */
export const callPracticesApi = async (
  token: string,
  method: "get" | "post",
  path: string,
  body?: unknown
): Promise<PracticesAnswer> => {
  const { mainApi } = createApi(token);
  try {
    const response = await mainApi.api.request({
      method,
      url: `${practicesBaseUrl(mainApi)}${path}`,
      ...(body !== undefined && { data: body }),
    });
    return { status: response.status, body: response.data };
  } catch (error) {
    if (isApiError(error) && error.response)
      return { status: error.response.status, body: error.response.data };
    return { status: 502, body: { message: UNREACHABLE_MESSAGE } };
  }
};
