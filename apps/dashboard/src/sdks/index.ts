import { AuthSDK } from "@nizar-repo/auth-sdk";
import { MedicalHistoriesSDK } from "@nizar-repo/medical-histories-sdk";
import { PatientsSDK } from "@nizar-repo/patients-sdk";
import { PracticesSDK } from "@nizar-repo/practices-sdk";
import ApiSDK from "@nizar-repo/server-sdk";

import {
  accessTokenExpiresAt,
  renewSessionOnce,
  sessionLost,
} from "./sessionRenewal";

/**
 * The SDKs of the dashboard. They hold no token: the browser sends the
 * httpOnly AUTH_SESSION cookie to the APIs by itself (one origin behind the
 * gateway), and the ApiSDK adds the session's CSRF token to every
 * state-changing call and never an Authorization header.
 */
const mainApi = new ApiSDK();

type RetriableConfig = Parameters<typeof mainApi.api.request>[0] & {
  _retriedAfterRenewal?: boolean;
};

/** An access token with less than this left is renewed before a call. */
export const RENEW_MARGIN_SECONDS = 10;

/**
 * Before a call: when the access token (its expiry is known from the
 * session's claims) expired or is about to, the session is renewed first,
 * so a dashboard left open keeps working without its calls failing first.
 * Without a known expiry (signed out), the call goes as it is. A renewal
 * that does not work leaves the call to the 401 path below.
 */
mainApi.api.interceptors.request.use(async (config) => {
  const expiresAt = accessTokenExpiresAt();
  if (expiresAt === null) return config;
  if (expiresAt - Date.now() > RENEW_MARGIN_SECONDS * 1000) return config;
  await renewSessionOnce();
  return config;
});

/**
 * A 401 from an API: the access token expired. Renew the session once
 * (shared by every call that is waiting), retry the call once (the browser
 * sends the new cookie; the CSRF token is read again), and if that does not
 * help, tell the AuthProvider the session is over (it shows the login page).
 */
mainApi.api.interceptors.response.use(undefined, async (error) => {
  const config = error?.config as RetriableConfig | undefined;
  if (error?.response?.status !== 401 || !config) return Promise.reject(error);
  if (config._retriedAfterRenewal) {
    sessionLost();
    return Promise.reject(error);
  }
  if (!(await renewSessionOnce())) {
    sessionLost();
    return Promise.reject(error);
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
};

export default Api;
