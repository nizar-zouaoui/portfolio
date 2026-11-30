import { afterEach, beforeEach, describe, expect, it } from "vitest";

import Api, { updateApiToken } from ".";

const bearer = () => Api.mainApi.api.defaults.headers.common.Authorization;

const clear = () => {
  document.cookie =
    "API_TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure";
  Api.mainApi.setBearerToken(null);
};

beforeEach(clear);
afterEach(clear);

describe("dashboard SDKs", () => {
  it("exposes the auth, patients, medical histories and practices SDKs on one api", () => {
    expect(Api.authSDK).toBeDefined();
    expect(Api.patientsSDK).toBeDefined();
    expect(Api.medicalHistoriesSDK).toBeDefined();
    expect(Api.practicesSDK).toBeDefined();
  });

  it("sends the practices SDK's requests with the shared bearer token", () => {
    document.cookie = "API_TOKEN=abc.def.ghi; path=/; Secure";
    updateApiToken();
    // Every domain SDK shares mainApi's axios instance and its headers.
    expect(
      (Api.practicesSDK as unknown as { api: typeof Api.mainApi.api }).api.defaults
        .headers.common.Authorization
    ).toBe("Bearer abc.def.ghi");
  });

  it("sends no bearer token while the API_TOKEN cookie is missing", () => {
    updateApiToken();
    expect(bearer()).toBeUndefined();
  });

  it("uses the API_TOKEN cookie as bearer token", () => {
    document.cookie = "API_TOKEN=abc.def.ghi; path=/; Secure";
    updateApiToken();
    expect(bearer()).toBe("Bearer abc.def.ghi");
  });
});
