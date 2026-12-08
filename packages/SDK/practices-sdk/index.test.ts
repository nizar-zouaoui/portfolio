import {
  DOCTOR_APPLICATION_STATUS,
  PRACTICE_STATUS,
} from "@nizar-repo/practices-types";
import ApiSDK, {
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "@nizar-repo/server-sdk";
import type { Jsonified } from "@nizar-repo/server-sdk/json";
import { beforeEach, describe, expect, expectTypeOf, it, type Mock, vi } from "vitest";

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

describe("PracticesSDK doctor applications", () => {
  const body = {
    practiceName: "Smile Street",
    address: { city: "Tunis", street: "1 Rue de Rome" },
    phoneNumber: "71 000 000",
    licenceNumber: "TN-1",
  };

  it("createApplication posts the body to /applications", async () => {
    await sdk.createApplication({ body });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/applications`);
    expect(JSON.parse(lastRequest().data as string)).toEqual(body);
  });

  it("getMyApplications gets /applications/mine and returns the body", async () => {
    await expect(sdk.getMyApplications()).resolves.toEqual({ echoed: true });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/applications/mine`);
  });

  it("getApplicationsPaginated gets /applications with the query and status as params", async () => {
    const query = {
      page: 1,
      limit: 10,
      status: DOCTOR_APPLICATION_STATUS.PENDING,
    };
    await sdk.getApplicationsPaginated({ query });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/applications`);
    expect(lastRequest().params).toEqual(query);
  });

  it("getApplicationById gets /applications/:id", async () => {
    await sdk.getApplicationById({ params: { id: "a1" } });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/applications/a1`);
  });

  it("approveApplication posts to /applications/:id/approve", async () => {
    await sdk.approveApplication({ params: { id: "a1" } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/applications/a1/approve`);
  });

  it("rejectApplication posts the reason to /applications/:id/reject", async () => {
    await sdk.rejectApplication({ params: { id: "a1" }, body: { reason: "No licence" } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/applications/a1/reject`);
    expect(JSON.parse(lastRequest().data as string)).toEqual({ reason: "No licence" });
  });
});

describe("PracticesSDK doctor profiles", () => {
  it("getMyDoctorProfile gets /doctor-profiles/mine and returns the body", async () => {
    await expect(sdk.getMyDoctorProfile()).resolves.toEqual({ echoed: true });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/doctor-profiles/mine`);
  });

  it("saveMyDoctorProfile puts the body to /doctor-profiles/mine", async () => {
    const body = {
      displayName: "Amira Ben Salah",
      title: "Dr.",
      specialities: ["Orthodontics"],
      languages: ["Arabic"],
      bio: "Hello",
      isListed: true,
    };
    await sdk.saveMyDoctorProfile({ body });
    expect(lastRequest().method).toBe("put");
    expect(lastRequest().url).toBe(`${BASE}/doctor-profiles/mine`);
    expect(JSON.parse(lastRequest().data as string)).toEqual(body);
  });

  it("searchPublicDoctors gets /public/doctors with the query as params", async () => {
    const query = { city: "Tunis", q: "ortho", speciality: "Implants", page: 2, limit: 20 };
    await sdk.searchPublicDoctors({ query });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/public/doctors`);
    expect(lastRequest().params).toEqual(query);
  });

  it("getPublicDoctor gets /public/doctors/:slug with the slug encoded", async () => {
    await sdk.getPublicDoctor({ params: { slug: "amira-ben-salah" } });
    expect(lastRequest().url).toBe(`${BASE}/public/doctors/amira-ben-salah`);
    await sdk.getPublicDoctor({ params: { slug: "a/../b" } });
    expect(lastRequest().url).toBe(`${BASE}/public/doctors/a%2F..%2Fb`);
  });

  it("getPublicDoctorsById gets /public/doctors-by-id with the ids joined by commas", async () => {
    await sdk.getPublicDoctorsById({ ids: ["a1", "b2"] });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/public/doctors-by-id`);
    expect(lastRequest().params).toEqual({ ids: "a1,b2" });
    expect(lastRequest().headers.Authorization).toBeUndefined();
  });

  it("searchPublicDoctors sends no Authorization header on an SDK without a token", async () => {
    await sdk.searchPublicDoctors({ query: {} });
    expect(lastRequest().headers.Authorization).toBeUndefined();
  });
});

/** What each method of an SDK resolves to. */
type Answers<Sdk> = {
  [Method in keyof Sdk]: Sdk[Method] extends (...args: never[]) => Promise<infer Answer>
    ? Answer
    : never;
};

describe("PracticesSDK answer types", () => {
  it("every method answers JSON (ids and dates as strings): its answer is its own JSON form", () => {
    expectTypeOf<Answers<PracticesSDK>>().toEqualTypeOf<Jsonified<Answers<PracticesSDK>>>();
  });
});
