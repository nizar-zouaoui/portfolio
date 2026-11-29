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
    if (accessToken) this.setBearerToken(accessToken);
  }

  /**
   * Sets (or, with null, removes) the bearer token on the axios instance that
   * every domain SDK built from this ApiSDK shares.
   */
  public setBearerToken = (token: string | null) => {
    if (token)
      this.api.defaults.headers.common.Authorization = `Bearer ${token}`;
    else delete this.api.defaults.headers.common.Authorization;

    return this;
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const isApiError = <T = unknown, D = any>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  error: any
): error is AxiosError<T, D> => {
  if (error instanceof AxiosError) return true;

  return false;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ServerError<T = unknown, D = any> = AxiosError<T, D>;

// Re-exported so the domain SDKs' tests can stub the transport (an axios
// adapter) without declaring axios themselves.
export type { AxiosAdapter, InternalAxiosRequestConfig } from "axios";
