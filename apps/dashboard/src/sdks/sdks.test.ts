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
  it("exposes the auth, patients and medical histories SDKs on one api", () => {
    expect(Api.authSDK).toBeDefined();
    expect(Api.patientsSDK).toBeDefined();
    expect(Api.medicalHistoriesSDK).toBeDefined();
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
