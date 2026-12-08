import { AxiosError } from "axios";
import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";

import ApiSDK, { CSRF_HEADER_NAME, isApiError, readCsrfCookie } from "./index";
import ServerSDK from "./sdk";

/** What a route of the dummy API is typed to send: a stored document. */
type StoredThing = {
  _id: { toJSON(): string };
  at: Date;
  tags?: Date[];
  note: string | null;
};

class DummySDK extends ServerSDK {
  token(token: string | null) {
    this.setBearerToken(token);
  }
  get instance() {
    return this.api;
  }
  async getThing() {
    const { data } = await this.api.get<StoredThing>("/api/v1/things/1");
    return data;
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
    const handlers: unknown = Reflect.get(sdk.api.interceptors.response, "handlers");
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

  it("types every answer as the JSON the API sends: ids and dates as strings", async () => {
    const api = new ApiSDK();
    const sent = {
      _id: "0123456789abcdef01234567",
      at: new Date("2030-03-05T10:30:00.000Z"),
      note: null,
    };
    api.api.defaults.adapter = async (config) => ({
      data: JSON.stringify(sent),
      status: 200,
      statusText: "OK",
      headers: { "content-type": "application/json" },
      config,
    });
    const thing = await new DummySDK(api).getThing();
    expectTypeOf(thing).toEqualTypeOf<{
      _id: string;
      at: string;
      tags?: string[];
      note: string | null;
    }>();
    expect(thing).toEqual({
      _id: "0123456789abcdef01234567",
      at: "2030-03-05T10:30:00.000Z",
      note: null,
    });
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

describe("in a browser", () => {
  /** Sends one request through the SDK and answers the headers it went out with. */
  const sentHeaders = async (api: ApiSDK, method: string) => {
    let headers: Record<string, unknown> = {};
    await api.api.request({
      method,
      url: "/api/v1/patients/patients",
      adapter: async (config) => {
        headers = { ...config.headers.toJSON() };
        return { data: {}, status: 200, statusText: "OK", headers: {}, config };
      },
    });
    return headers;
  };

  const inBrowser = (cookie: string) => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("document", { cookie });
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("never sends an Authorization header, whatever is set", async () => {
    inBrowser("");
    const api = new ApiSDK(undefined, "a.b.c");
    api.setBearerToken("d.e.f");
    api.api.defaults.headers.common.Authorization = "Bearer smuggled";

    for (const method of ["get", "post", "delete"])
      expect(await sentHeaders(api, method)).not.toHaveProperty("Authorization");
  });

  it.each(["post", "put", "patch", "delete"])(
    "adds the CSRF token from the readable cookie to %s, read at send time",
    async (method) => {
      inBrowser("__Host-AUTH_STATUS=authenticated; __Host-CSRF_TOKEN=first");
      const api = new ApiSDK();
      expect((await sentHeaders(api, method))[CSRF_HEADER_NAME]).toBe("first");
      // After a renewal or a new login the cookie may hold another value.
      vi.stubGlobal("document", { cookie: "__Host-CSRF_TOKEN=second" });
      expect((await sentHeaders(api, method))[CSRF_HEADER_NAME]).toBe("second");
    }
  );

  it.each(["get", "head", "options"])("adds no CSRF token to %s", async (method) => {
    inBrowser("__Host-CSRF_TOKEN=x");
    expect(await sentHeaders(new ApiSDK(), method)).not.toHaveProperty(CSRF_HEADER_NAME);
  });

  it("sends no CSRF header without the cookie", async () => {
    inBrowser("__Host-AUTH_STATUS=authenticated");
    expect(await sentHeaders(new ApiSDK(), "post")).not.toHaveProperty(CSRF_HEADER_NAME);
  });

  it("on a server keeps the Bearer token and adds no CSRF header", async () => {
    const headers = await sentHeaders(new ApiSDK(undefined, "a.b.c"), "post");
    expect(headers.Authorization).toBe("Bearer a.b.c");
    expect(headers).not.toHaveProperty(CSRF_HEADER_NAME);
    expect(readCsrfCookie()).toBeNull();
  });
});
