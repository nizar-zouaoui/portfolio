import type { AxiosInstance, AxiosRequestConfig, AxiosResponse } from "axios";

import ApiSDK from "./index";
import type { Jsonified } from "./json";

/** The axios methods that answer a body; JsonApi retypes them. */
type BodyMethods =
  | "request"
  | "get"
  | "delete"
  | "head"
  | "options"
  | "post"
  | "put"
  | "patch"
  | "postForm"
  | "putForm"
  | "patchForm";

/**
 * The shared axios instance as the domain SDKs see it. Each SDK method names
 * its route's response type `T` (what the API sends: ObjectId ids, Date
 * dates), and the answer it gets is typed `Jsonified<T>` (what arrives: the
 * same as JSON, ids and dates as strings). This is the one place the JSON
 * form is applied, so no SDK method can answer a non-JSON type. The methods
 * the SDKs do not use (request, head, options, the form posts) are left out
 * rather than typed by hand.
 */
export type JsonApi = Omit<AxiosInstance, BodyMethods> & {
  get<T>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<Jsonified<T>>>;
  delete<T>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<Jsonified<T>>>;
  post<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<Jsonified<T>>>;
  put<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<Jsonified<T>>>;
  patch<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<Jsonified<T>>>;
};

export default abstract class ServerSDK {
  protected api: JsonApi;

  protected setBearerToken: ApiSDK["setBearerToken"];

  constructor(api: ApiSDK) {
    if (!(api instanceof ApiSDK))
      throw new Error("Api needs to be inititated with an ApiSDK");
    this.api = api.api;
    this.setBearerToken = api.setBearerToken;
  }
}
