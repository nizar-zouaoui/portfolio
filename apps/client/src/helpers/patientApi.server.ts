// Server code only: calls the auth and medical-histories APIs for the
// signed-in account with the token read from the httpOnly session cookie
// (helpers/session-management sessionToken), and the public booking
// information without any token. The browser never sends a token for these
// calls: it calls this app's /api/profile and /api/bookings routes.
import { cache } from "react";

import ApiSDK, { isApiError } from "@nizar-repo/server-sdk";
import { createApi } from "sdks";
import "server-only";

import { BookingInfo, toBookingInfo } from "./booking";
import { PUBLIC_API_TIMEOUT_MS } from "./doctors.server";
import { renewFromCookie } from "./session-management";

export type ApiService = "auth" | "medical-histories";

export const NOT_SIGNED_IN_PROFILE = { message: "Sign in to see your profile" };
export const NOT_SIGNED_IN_BOOKINGS = { message: "Sign in to see or make your appointments" };

/** Appointments per page of "My appointments". */
export const MY_APPOINTMENTS_PAGE_SIZE = 10;

/**
 * Where an API is, chosen as its SDK chooses it (this app does not depend
 * on the medical-histories SDK): through the gateway outside production,
 * the service on the internal network in production.
 */
export const serviceBaseUrl = (api: ApiSDK, service: ApiService) =>
  api.baseURL.force
    ? `${api.baseURL.hostname}/v1/${service}`
    : `http://${service}:3000/api/v1/${service}`;

export type ApiAnswer = { status: number; body: unknown };

export const SERVICE_UNREACHABLE_MESSAGE = "The service could not be reached. Please try again.";

type CallOptions = { body?: unknown; params?: Record<string, string | number> };

/**
 * Calls `service` as the session's account (a new SDK per call, so a token
 * is never shared between requests). Any answer of the API is passed on with
 * its status; a failed connection is a 502. A 401 (the token expired on the
 * way) renews the session from the refresh cookie once and retries once.
 */
export const callApi = async (
  token: string,
  service: ApiService,
  method: "get" | "post" | "patch",
  path: string,
  options: CallOptions = {}
): Promise<ApiAnswer> => {
  const answer = await callApiOnce(token, service, method, path, options);
  if (answer.status !== 401) return answer;
  const renewed = await renewFromCookie();
  return renewed ? callApiOnce(renewed, service, method, path, options) : answer;
};

const callApiOnce = async (
  token: string,
  service: ApiService,
  method: "get" | "post" | "patch",
  path: string,
  { body, params }: CallOptions
): Promise<ApiAnswer> => {
  const { mainApi } = createApi(token);
  try {
    const response = await mainApi.api.request({
      method,
      url: `${serviceBaseUrl(mainApi, service)}${path}`,
      timeout: PUBLIC_API_TIMEOUT_MS,
      ...(body !== undefined && { data: body }),
      ...(params !== undefined && { params }),
    });
    return { status: response.status, body: response.data };
  } catch (error) {
    if (isApiError(error) && error.response)
      return { status: error.response.status, body: error.response.data };
    return { status: 502, body: { message: SERVICE_UNREACHABLE_MESSAGE } };
  }
};

/**
 * The doctor's public booking information, or null when booking is not
 * available for that doctor (the API's 404) or the API could not answer: the
 * page then shows the practice's phone and address only. No token is sent.
 * Cached per request: the doctor page and the booking page share one call.
 */
export const findBookingInfo = cache(async (doctorId: string): Promise<BookingInfo | null> => {
  if (!/^[0-9a-f]{24}$/.test(doctorId)) return null;
  const api = new ApiSDK();
  try {
    const response = await api.api.get(
      `${serviceBaseUrl(api, "medical-histories")}/public/doctors/${doctorId}/booking-info`,
      { timeout: PUBLIC_API_TIMEOUT_MS }
    );
    const info = toBookingInfo(response.data);
    return info.timezone && info.acts.length > 0 ? info : null;
  } catch (error) {
    if (!(isApiError(error) && error.response?.status === 404))
      console.error(`Booking information of doctor ${doctorId} not loaded`);
    return null;
  }
});
