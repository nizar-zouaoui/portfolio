import { AuthSDK } from "@nizar-repo/auth-sdk";
import ApiSDK from "@nizar-repo/server-sdk";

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

// For the browser, where one user is signed in at a time.
const Api = createApi();
export default Api;
