// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { createApi } from ".";

vi.mock("server-only", () => ({}));

const bearer = (api: ReturnType<typeof createApi>) =>
  api.mainApi.api.defaults.headers.common.Authorization;

describe("createApi (server code only)", () => {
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
});
