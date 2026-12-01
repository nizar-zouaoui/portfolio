// Server code only: the Next server's calls to the auth API that carry a
// password or a refresh token (login, sign-up, refresh, logout) or end
// sessions (logout-all). They go to the auth API directly, never through
// the gateway again, so the auth API sees this server as the one trusted hop
// and counts the browser's address that this server forwards
// (helpers/clientAddress.ts).
import { AuthSDK } from "@nizar-repo/auth-sdk";
import ApiSDK from "@nizar-repo/server-sdk";
import "server-only";

/**
 * The auth API's base URL, up to `/api` (the SDK adds `/v1/auth`):
 * AUTH_API_URL when set, else `http://auth:3000/api` in production (the
 * service on the internal network) and `http://localhost:4001/api` outside
 * it (the API's own port in `pnpm start` and the e2e stack).
 */
export const authApiBase = (env: Record<string, string | undefined> = process.env) => {
  const configured = env.AUTH_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return env.NODE_ENV === "production" ? "http://auth:3000/api" : "http://localhost:4001/api";
};

/**
 * An auth SDK of its own (a token is never shared between requests), with
 * the access token when given, and the browser's address as the only
 * X-Forwarded-For entry when known. Without an address the auth API counts
 * this server's address, so every browser shares one allowance: stricter,
 * never looser.
 */
export const createAuthApi = ({
  accessToken,
  clientAddress,
}: { accessToken?: string; clientAddress?: string } = {}) => {
  const api = new ApiSDK({ hostname: authApiBase(), force: true }, accessToken);
  if (clientAddress) api.api.defaults.headers.common["X-Forwarded-For"] = clientAddress;
  return new AuthSDK(api);
};
