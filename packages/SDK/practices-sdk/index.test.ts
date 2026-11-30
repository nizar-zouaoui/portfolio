import { PRACTICE_STATUS } from "@nizar-repo/practices-types";
import ApiSDK, {
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "@nizar-repo/server-sdk";
import { beforeEach, describe, expect, it, type Mock, vi } from "vitest";

import { PracticesSDK } from "./index";

const BASE = "http://gateway.test/api/v1/practices";

let adapter: Mock<AxiosAdapter>;
let sdk: PracticesSDK;

const lastRequest = () =>
  adapter.mock.calls[
    adapter.mock.calls.length - 1
  ][0] as InternalAxiosRequestConfig;

beforeEach(() => {
  adapter = vi.fn<AxiosAdapter>(async (config) => ({
    data: { echoed: true },
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  }));
  const api = new ApiSDK({ hostname: "http://gateway.test/api", force: true });
  api.api.defaults.adapter = adapter;
  sdk = new PracticesSDK(api);
});

describe("PracticesSDK", () => {
  it("getMyPractice gets /practices/mine", async () => {
    await sdk.getMyPractice();
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/practices/mine`);
  });

  it("getMyPractice returns the response body, not the axios response", async () => {
    await expect(sdk.getMyPractice()).resolves.toEqual({ echoed: true });
  });

  it("updateMyPractice patches /practices/mine with the body", async () => {
    const body = {
      name: "Smile Street",
      address: { city: "Tunis" },
      phoneNumber: "71 000 000",
    };
    await sdk.updateMyPractice({ body });
    expect(lastRequest().method).toBe("patch");
    expect(lastRequest().url).toBe(`${BASE}/practices/mine`);
    expect(JSON.parse(lastRequest().data as string)).toEqual(body);
  });

  it("getPracticesPaginated gets /practices with the query as params", async () => {
    const query = { page: 2, limit: 5, keyword: "smile", "sort-field": "name" };
    await sdk.getPracticesPaginated({ query });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/practices`);
    expect(lastRequest().params).toEqual(query);
  });

  it("getPracticeById gets /practices/:id", async () => {
    await sdk.getPracticeById({ params: { id: "p1" } });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/practices/p1`);
  });

  it("updatePracticeStatus patches /practices/:id/status with the status", async () => {
    await sdk.updatePracticeStatus({
      params: { id: "p1" },
      body: { status: PRACTICE_STATUS.SUSPENDED },
    });
    expect(lastRequest().method).toBe("patch");
    expect(lastRequest().url).toBe(`${BASE}/practices/p1/status`);
    expect(JSON.parse(lastRequest().data as string)).toEqual({
      status: "SUSPENDED",
    });
  });

  it("uses the internal service address when the base URL is not forced", async () => {
    const api = new ApiSDK({ force: false });
    api.api.defaults.adapter = adapter;
    await new PracticesSDK(api).getPracticeById({ params: { id: "p1" } });
    expect(lastRequest().url).toBe(
      "http://practices:3000/api/v1/practices/practices/p1"
    );
  });

  it("sends the bearer token set on the shared ApiSDK", async () => {
    const api = new ApiSDK({ hostname: "http://gateway.test/api", force: true });
    api.api.defaults.adapter = adapter;
    const withToken = new PracticesSDK(api);
    api.setBearerToken("tok");
    await withToken.getMyPractice();
    expect(lastRequest().headers.Authorization).toBe("Bearer tok");
  });
});
