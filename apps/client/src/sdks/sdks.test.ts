import { describe, expect, it } from "vitest";

import Api, { createApi } from ".";

const bearer = (api: ReturnType<typeof createApi>) =>
  api.mainApi.api.defaults.headers.common.Authorization;

describe("createApi", () => {
  it("builds an SDK without a bearer token by default", () => {
    expect(bearer(createApi())).toBeUndefined();
  });

  it("builds an SDK with the given bearer token", () => {
    expect(bearer(createApi("abc"))).toBe("Bearer abc");
  });

  it("gives each call its own SDK, so tokens are never shared", () => {
    const first = createApi("one");
    const second = createApi("two");
    expect(first.mainApi).not.toBe(second.mainApi);
    expect(bearer(first)).toBe("Bearer one");
    expect(bearer(second)).toBe("Bearer two");
  });

  it("does not touch the default SDK of the browser", () => {
    createApi("server-token");
    expect(bearer(Api)).toBeUndefined();
  });
});
