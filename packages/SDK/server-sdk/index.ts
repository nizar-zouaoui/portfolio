/// <reference types="node" />
import axios, { AxiosError, AxiosInstance } from "axios";
import https from "https";

const isClientRequest = typeof window !== "undefined";

const DEFAULT_BASE_URL: TBaseUrl = {
  hostname: isClientRequest ? "/api" : "https://localhost:3000/api",
  force: process.env.NODE_ENV !== "production",
};

// Outside production the domain SDKs call `${hostname}/v1/...` (the gateway on
// https://localhost:3000, or "/api" in the browser). In production, with
// `force: false`, each domain SDK picks its own address: the service name on
// the internal network on the server, "/api" in the browser.
type TBaseUrl =
  | {
      hostname: string;
      force: true;
    }
  | {
      hostname?: string;
      force: false;
    };

/**
 * In a browser the SDK never sends a token: the pages and the APIs share one
 * origin behind the gateway, so the browser sends the httpOnly AUTH_SESSION
 * cookie by itself, and page JavaScript holds no token at all. What it adds
 * instead, to every request that may change state, is the session's CSRF
 * token from the readable CSRF_TOKEN cookie (the APIs refuse a
 * cookie-authenticated POST, PUT, PATCH or DELETE without it). The names
 * equal those of @nizar-repo/auth-types/security/cookies (this package
 * depends on axios only; the dashboard's tests check that they agree).
 */
export const CSRF_COOKIE_NAME = "__Host-CSRF_TOKEN";
export const CSRF_HEADER_NAME = "X-CSRF-Token";
const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

/** Whether this code runs in a browser page (checked at call time). */
export const isBrowser = () =>
  typeof window !== "undefined" && typeof document !== "undefined";

/** The readable CSRF cookie of the page, or null (always null outside a browser). */
export const readCsrfCookie = (): string | null => {
  if (!isBrowser()) return null;
  for (const pair of document.cookie.split(";")) {
    const [name, ...rest] = pair.trim().split("=");
    if (name === CSRF_COOKIE_NAME) return rest.join("=") || null;
  }
  return null;
};

export default class ApiSDK {
  public api: AxiosInstance;

  public baseURL: TBaseUrl;

  constructor(baseURL: TBaseUrl = DEFAULT_BASE_URL, accessToken?: string) {
    this.baseURL = baseURL;

    this.api = axios.create({
      httpsAgent:
        typeof window === "undefined" &&
        new https.Agent({
          rejectUnauthorized: process.env.NODE_ENV === "production",
        }),
    });
    // Browser requests: no Authorization header, ever; the CSRF token on
    // every state-changing request, read from the cookie at send time (so a
    // retry after a renewal or a new login sends the current one).
    this.api.interceptors.request.use((config) => {
      if (!isBrowser()) return config;
      config.headers.delete("Authorization");
      const method = (config.method ?? "get").toUpperCase();
      const csrf = SAFE_METHODS.includes(method) ? null : readCsrfCookie();
      if (csrf) config.headers.set(CSRF_HEADER_NAME, csrf);
      return config;
    });
    if (accessToken) this.setBearerToken(accessToken);
  }

  /**
   * Sets (or, with null, removes) the bearer token on the axios instance that
   * every domain SDK built from this ApiSDK shares. Server code only: in a
   * browser it only ever removes it (the session cookie authenticates).
   */
  public setBearerToken = (token: string | null) => {
    if (token && !isBrowser())
      this.api.defaults.headers.common.Authorization = `Bearer ${token}`;
    else delete this.api.defaults.headers.common.Authorization;

    return this;
  };
}

/**
 * Whether a caught value is an error from the API transport. `T` is the
 * response body the caller expects and `D` the request body it sent; neither
 * is checked at run time, so both default to `unknown`.
 */
export const isApiError = <T = unknown, D = unknown>(
  error: unknown
): error is AxiosError<T, D> => {
  if (error instanceof AxiosError) return true;

  return false;
};

export type ServerError<T = unknown, D = unknown> = AxiosError<T, D>;

// Re-exported so the domain SDKs' tests can stub the transport (an axios
// adapter) without declaring axios themselves.
export type { AxiosAdapter, InternalAxiosRequestConfig } from "axios";
