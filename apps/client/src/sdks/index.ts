// Server code only: browser code calls this app's own routes, never an API
// with a token (it holds none).
import { AuthSDK } from "@nizar-repo/auth-sdk";
import ApiSDK from "@nizar-repo/server-sdk";
import "server-only";

/**
 * A new SDK set, with the bearer token when given. Server code that acts for
 * one user (a request handler) builds its own, so a token is never shared
 * between requests.
 */
export const createApi = (accessToken?: string) => {
  const mainApi = new ApiSDK(undefined, accessToken);
  const authSDK = new AuthSDK(mainApi);
  return { mainApi, authSDK };
};
