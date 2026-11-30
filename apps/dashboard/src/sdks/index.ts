import { AuthSDK } from "@nizar-repo/auth-sdk";
import { MedicalHistoriesSDK } from "@nizar-repo/medical-histories-sdk";
import { PatientsSDK } from "@nizar-repo/patients-sdk";
import { PracticesSDK } from "@nizar-repo/practices-sdk";
import ApiSDK from "@nizar-repo/server-sdk";
import { getCookie } from "contexts/AuthContext/session-management";

import { renewSessionOnce, sessionLost } from "./sessionRenewal";

// Create the main API instance
const mainApi = new ApiSDK();

// Function to update the bearer token dynamically
export const updateApiToken = () => {
  const token = getCookie("API_TOKEN");
  if (token) {
    mainApi.setBearerToken(token);
  }
};

// Initialize with current token
updateApiToken();

/** Calls whose 401 is an answer, not an expired session (a wrong password). */
const isSignInCall = (url: string | undefined) =>
  Boolean(url && /\/auth\/classic\/(login|sign-up)$/.test(url));

type RetriableConfig = Parameters<typeof mainApi.api.request>[0] & {
  _retriedAfterRenewal?: boolean;
};

/** An access token with less than this left is renewed before a call. */
export const RENEW_MARGIN_SECONDS = 10;

/** The `exp` (seconds) of the bearer token now in use, or null. */
const bearerExpiry = (): number | null => {
  const header = mainApi.api.defaults.headers.common.Authorization;
  const token = typeof header === "string" ? header.replace(/^Bearer /, "") : "";
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload?.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
};

/**
 * Before a call: an access token that expired or is about to (it lives 15
 * minutes) is renewed first, so a dashboard left open keeps working without
 * its calls failing first. Calls without a token (signed out, sign-in) go as
 * they are. A renewal that does not work leaves the call to the 401 path
 * below.
 */
mainApi.api.interceptors.request.use(async (config) => {
  const exp = bearerExpiry();
  if (exp === null || isSignInCall(config.url)) return config;
  if (exp * 1000 - Date.now() > RENEW_MARGIN_SECONDS * 1000) return config;
  if (await renewSessionOnce()) {
    updateApiToken();
    const token = getCookie("API_TOKEN");
    if (token) config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

/**
 * A 401 from an API: the access token expired. Renew the session once
 * (shared by every call that is waiting), retry the call once with the new
 * token, and if that does not help, tell the AuthProvider the session is
 * over (it shows the login page).
 */
mainApi.api.interceptors.response.use(undefined, async (error) => {
  const config = error?.config as RetriableConfig | undefined;
  if (error?.response?.status !== 401 || !config || isSignInCall(config.url))
    return Promise.reject(error);
  if (config._retriedAfterRenewal) {
    sessionLost();
    return Promise.reject(error);
  }
  if (!(await renewSessionOnce())) {
    sessionLost();
    return Promise.reject(error);
  }
  updateApiToken();
  const token = getCookie("API_TOKEN");
  const headers = config.headers as
    | { set?: (name: string, value: string) => unknown; [name: string]: unknown }
    | undefined;
  if (token && headers) {
    // axios keeps the request's headers in an AxiosHeaders object.
    if (typeof headers.set === "function") headers.set("Authorization", `Bearer ${token}`);
    else headers.Authorization = `Bearer ${token}`;
  }
  return mainApi.api.request({ ...config, _retriedAfterRenewal: true } as RetriableConfig);
});

// Create SDK instances
const authSDK = new AuthSDK(mainApi);
const patientsSDK = new PatientsSDK(mainApi);
const medicalHistoriesSDK = new MedicalHistoriesSDK(mainApi);
const practicesSDK = new PracticesSDK(mainApi);

const Api = {
  mainApi,
  authSDK,
  patientsSDK,
  medicalHistoriesSDK,
  practicesSDK,
  updateApiToken, // Export the update function
};

export default Api;
