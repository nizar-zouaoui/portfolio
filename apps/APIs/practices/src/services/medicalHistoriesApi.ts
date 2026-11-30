import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { createServiceToken } from "@nizar-repo/route-protection";

import { postJson } from "helpers/httpJson";

import { SERVICE_NAME } from "./authApi";

/** How long the practices API waits for the medical-histories API. */
export const MEDICAL_HISTORIES_API_TIMEOUT_MS = 10_000;

const isProduction = () => process.env.NODE_ENV === "production";

/**
 * Where the medical-histories API is, chosen exactly as for the auth API
 * (services/authApi.ts) and as @nizar-repo/medical-histories-sdk chooses it:
 * outside production through the gateway on https://localhost:3000 (its dev
 * certificate is not checked), in production the service on the internal
 * network. No variable, as for the other server-to-server calls.
 */
export const medicalHistoriesApiBaseUrl = () =>
  isProduction()
    ? "http://medical-histories:3000/api/v1/medical-histories"
    : "https://localhost:3000/api/v1/medical-histories";

const messageOf = (body: unknown) =>
  body && typeof body === "object" && "message" in body
    ? String((body as { message: unknown }).message)
    : String(body);

/**
 * Tells the medical-histories API that `practiceId` was suspended or
 * reactivated at `changedAt` (POST /booking-settings/suspension), which
 * switches its public booking off or back on. The service token is minted
 * right before the call, lives 60 seconds, carries only WRITE_ALL on
 * BOOKING_SUSPENSIONS and has the practice as its practiceId (the
 * medical-histories API takes the practice from the token only). Resolves on
 * a 200; rejects otherwise, including on a timeout.
 */
export const setBookingSuspension = async (
  practiceId: string,
  suspended: boolean,
  changedAt: Date
) => {
  const token = createServiceToken(
    SERVICE_NAME,
    [
      {
        accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL,
        resource: RESOURCE.BOOKING_SUSPENSIONS,
      },
    ],
    { practiceId }
  );
  const response = await postJson(
    `${medicalHistoriesApiBaseUrl()}/booking-settings/suspension`,
    { suspended, changedAt: changedAt.toISOString() },
    {
      headers: { Authorization: `Bearer ${token}` },
      timeoutMs: MEDICAL_HISTORIES_API_TIMEOUT_MS,
      rejectUnauthorized: isProduction(),
    }
  );
  if (response.status !== 200)
    throw new Error(
      `The medical-histories API answered ${response.status}: ${messageOf(response.body)}`
    );
};
