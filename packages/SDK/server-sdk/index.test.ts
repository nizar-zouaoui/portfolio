import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";

import ApiSDK, { isApiError } from "./index";
import ServerSDK from "./sdk";

class DummySDK extends ServerSDK {
  token(token: string | null) {
    this.setBearerToken(token);
  }
  get instance() {
    return this.api;
  }
}

describe("ApiSDK", () => {
  it("keeps the base URL it is given", () => {
    const sdk = new ApiSDK({ hostname: "http://gateway/api", force: true });
    expect(sdk.baseURL).toEqual({ hostname: "http://gateway/api", force: true });
  });

  it("forces the local gateway outside production when no base URL is given", () => {
    const sdk = new ApiSDK();
    expect(sdk.baseURL).toEqual({
      hostname: "https://localhost:3000/api",
      force: true,
    });
  });

  it("sends no Authorization header until a token is set", () => {
    const sdk = new ApiSDK();
    expect(sdk.api.defaults.headers.common.Authorization).toBeUndefined();
  });

  it("uses the access token given to the constructor as bearer token", () => {
    const sdk = new ApiSDK(undefined, "abc");
    expect(sdk.api.defaults.headers.common.Authorization).toBe("Bearer abc");
  });

  it("replaces the bearer token when a new one is set", () => {
    const sdk = new ApiSDK().setBearerToken("one").setBearerToken("two");
    expect(sdk.api.defaults.headers.common.Authorization).toBe("Bearer two");
  });

  it("removes the bearer token when set to null", () => {
    const sdk = new ApiSDK(undefined, "abc");
    sdk.setBearerToken(null);
    expect(sdk.api.defaults.headers.common.Authorization).toBeUndefined();
  });

  it("returns the SDK from setBearerToken so calls can be chained", () => {
    const sdk = new ApiSDK();
    expect(sdk.setBearerToken("x")).toBe(sdk);
  });

  it("registers no response interceptor", () => {
    const sdk = new ApiSDK();
    // axios keeps its handlers in a private list
    const handlers = (
      sdk.api.interceptors.response as unknown as { handlers: unknown[] }
    ).handlers;
    expect(handlers).toHaveLength(0);
  });
});

describe("ServerSDK", () => {
  it("rejects anything that is not an ApiSDK", () => {
    expect(() => new DummySDK({} as ApiSDK)).toThrow(
      "Api needs to be inititated with an ApiSDK"
    );
  });

  it("shares the axios instance with the ApiSDK", () => {
    const api = new ApiSDK();
    expect(new DummySDK(api).instance).toBe(api.api);
  });

  it("sets the bearer token on the instance shared by every domain SDK", () => {
    const api = new ApiSDK();
    const first = new DummySDK(api);
    const second = new DummySDK(api);
    first.token("shared");
    expect(second.instance.defaults.headers.common.Authorization).toBe(
      "Bearer shared"
    );
  });
});

describe("isApiError", () => {
  it("recognises an AxiosError", () => {
    expect(isApiError(new AxiosError("boom"))).toBe(true);
  });

  it("rejects a plain Error", () => {
    expect(isApiError(new Error("boom"))).toBe(false);
  });

  it("rejects values that are not errors", () => {
    expect(isApiError(undefined)).toBe(false);
    expect(isApiError({ isAxiosError: true })).toBe(false);
  });
});
