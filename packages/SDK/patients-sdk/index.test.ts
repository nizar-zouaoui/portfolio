import ApiSDK, {
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "@nizar-repo/server-sdk";
import type { Jsonified } from "@nizar-repo/server-sdk/json";
import { beforeEach, describe, expect, expectTypeOf, it, type Mock, vi } from "vitest";

import { PatientsSDK } from "./index";

const BASE = "http://gateway.test/api/v1/patients";

let adapter: Mock<AxiosAdapter>;
let sdk: PatientsSDK;

const lastRequest = () =>
  adapter.mock.calls[
    adapter.mock.calls.length - 1
  ][0] as InternalAxiosRequestConfig;

const patient = {
  fullName: "Ann O'Brien",
  birthDate: new Date("1990-05-01T00:00:00.000Z"),
  phoneNumber: "20123456",
  email: "ann@example.com",
  medicalHistoryId: "mh1",
};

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
  sdk = new PatientsSDK(api);
});

describe("PatientsSDK", () => {
  it("getPatientData gets /patients with the query as params", async () => {
    const query = {
      page: 2,
      limit: 5,
      keyword: "ann",
      "sort-field": "fullName",
    };
    await sdk.getPatientData({ query });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/patients`);
    expect(lastRequest().params).toEqual(query);
  });

  it("getPatientData returns the response body, not the axios response", async () => {
    await expect(sdk.getPatientData({ query: {} })).resolves.toEqual({
      echoed: true,
    });
  });

  it("getPatientDataById gets /patients/:id", async () => {
    await sdk.getPatientDataById({ params: { id: "p1" } });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/patients/p1`);
  });

  it("addPatientData posts the patient to /patients", async () => {
    await sdk.addPatientData({ body: patient });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/patients`);
    expect(JSON.parse(lastRequest().data as string)).toEqual({
      ...patient,
      birthDate: "1990-05-01T00:00:00.000Z",
    });
  });

  it("addPatientData returns the response body like every other method", async () => {
    await expect(sdk.addPatientData({ body: patient })).resolves.toEqual({
      echoed: true,
    });
  });

  it("updatePatientData patches /patients/:id with the body", async () => {
    await sdk.updatePatientData({
      params: { id: "p1" },
      body: { fullName: "New" },
    });
    expect(lastRequest().method).toBe("patch");
    expect(lastRequest().url).toBe(`${BASE}/patients/p1`);
    expect(JSON.parse(lastRequest().data as string)).toEqual({
      fullName: "New",
    });
  });

  it("getPatientMatches gets /patients/matches with the details as params", async () => {
    const query = { fullName: "Amira", birthDate: "1990-04-17", phoneNumber: "+216 71", email: "a@b.c" };
    await sdk.getPatientMatches({ query });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/patients/matches`);
    expect(lastRequest().params).toEqual(query);
  });

  it("getPatientData passes medicalHistoryIds along", async () => {
    await sdk.getPatientData({ query: { medicalHistoryIds: "h1,h2", limit: 100 } });
    expect(lastRequest().params).toEqual({ medicalHistoryIds: "h1,h2", limit: 100 });
  });

  it("deletePatientData deletes /patients/:id (the API archives the patient)", async () => {
    await sdk.deletePatientData({ params: { id: "p1" } });
    expect(lastRequest().method).toBe("delete");
    expect(lastRequest().url).toBe(`${BASE}/patients/p1`);
  });

  it("restorePatient posts /patients/:id/restore with no body and answers the data", async () => {
    const result = await sdk.restorePatient({ params: { id: "p1" } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/patients/p1/restore`);
    expect(lastRequest().data).toBeUndefined();
    expect(result).toEqual({ echoed: true });
  });

  it("getPatientData passes archived as a param", async () => {
    await sdk.getPatientData({ query: { archived: "true", page: 2 } });
    expect(lastRequest().params).toEqual({ archived: "true", page: 2 });
  });

  it("addPatientDataBulk posts the list to /patients/bulk", async () => {
    await sdk.addPatientDataBulk({ body: [patient] });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/patients/bulk`);
    expect(JSON.parse(lastRequest().data as string)).toHaveLength(1);
  });

  it("uses the internal service address when the base URL is not forced", async () => {
    const api = new ApiSDK({ force: false });
    api.api.defaults.adapter = adapter;
    await new PatientsSDK(api).getPatientDataById({ params: { id: "p1" } });
    expect(lastRequest().url).toBe(
      "http://patients:3000/api/v1/patients/patients/p1"
    );
  });

  it("sends the bearer token set on the shared ApiSDK", async () => {
    const api = new ApiSDK({ hostname: "http://gateway.test/api", force: true });
    api.api.defaults.adapter = adapter;
    const withToken = new PatientsSDK(api);
    api.setBearerToken("tok");
    await withToken.getPatientDataById({ params: { id: "p1" } });
    expect(lastRequest().headers.Authorization).toBe("Bearer tok");
  });
});

/** What each method of an SDK resolves to. */
type Answers<Sdk> = {
  [Method in keyof Sdk]: Sdk[Method] extends (...args: never[]) => Promise<infer Answer>
    ? Answer
    : never;
};

describe("PatientsSDK answer types", () => {
  it("every method answers JSON (ids and dates as strings): its answer is its own JSON form", () => {
    expectTypeOf<Answers<PatientsSDK>>().toEqualTypeOf<Jsonified<Answers<PatientsSDK>>>();
  });
});
