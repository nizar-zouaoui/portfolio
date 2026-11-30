import ApiSDK, {
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "@nizar-repo/server-sdk";
import { beforeEach, describe, expect, it, type Mock, vi } from "vitest";

import { MedicalHistoriesSDK } from "./index";

const BASE = "http://gateway.test/api/v1/medical-histories";

let adapter: Mock<AxiosAdapter>;
let sdk: MedicalHistoriesSDK;

const lastRequest = () =>
  adapter.mock.calls[
    adapter.mock.calls.length - 1
  ][0] as InternalAxiosRequestConfig;
const bodyOf = () => JSON.parse(lastRequest().data as string);

const appointment = {
  startsAt: new Date("2026-01-02T10:00:00.000Z"),
  endsAt: new Date("2026-01-02T10:45:00.000Z"),
  status: "BOOKED" as never,
  notes: "n",
  acts: [{ id: "a1", teeth: "11" }],
  confirmedPrice: 80,
  paymentStatus: "PAID" as never,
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
  sdk = new MedicalHistoriesSDK(api);
});

describe("MedicalHistoriesSDK acts", () => {
  it("getActsPaginated gets /acts with the query as params", async () => {
    await sdk.getActsPaginated({ query: { page: 1, limit: 10, keyword: "x" } });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/acts`);
    expect(lastRequest().params).toEqual({ page: 1, limit: 10, keyword: "x" });
  });

  it("getActById gets /acts/:id", async () => {
    await sdk.getActById({ params: { id: "a1" } });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/acts/a1`);
  });

  it("addAct posts the act to /acts", async () => {
    const body = { name: "Scaling", price: 80, description: "d" };
    await sdk.addAct({ body });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/acts`);
    expect(bodyOf()).toEqual(body);
  });

  it("addAct returns the response body like every other method", async () => {
    await expect(
      sdk.addAct({ body: { name: "Scaling", price: 80, description: "d" } })
    ).resolves.toEqual({ echoed: true });
  });

  it("updateAct patches /acts/:id with the body", async () => {
    await sdk.updateAct({ params: { id: "a1" }, body: { price: 90 } });
    expect(lastRequest().method).toBe("patch");
    expect(lastRequest().url).toBe(`${BASE}/acts/a1`);
    expect(bodyOf()).toEqual({ price: 90 });
  });

  it("deleteActData deletes /acts/:id", async () => {
    await sdk.deleteActData({ params: { id: "a1" } });
    expect(lastRequest().method).toBe("delete");
    expect(lastRequest().url).toBe(`${BASE}/acts/a1`);
  });
});

describe("MedicalHistoriesSDK medical histories", () => {
  it("getMedicalHistoryDataById gets /medical-histories/:id with the query as params", async () => {
    await sdk.getMedicalHistoryDataById({
      params: { id: "mh1" },
      query: { page: 2 },
    });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/medical-histories/mh1`);
    expect(lastRequest().params).toEqual({ page: 2 });
  });

  it("addMedicalHistoryData posts to /medical-histories", async () => {
    await sdk.addMedicalHistoryData({ body: {} });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/medical-histories`);
    expect(bodyOf()).toEqual({});
  });

  it("deleteMedicalHistoryData deletes /medical-histories/:id", async () => {
    await sdk.deleteMedicalHistoryData({ params: { id: "mh1" } });
    expect(lastRequest().method).toBe("delete");
    expect(lastRequest().url).toBe(`${BASE}/medical-histories/mh1`);
  });
});

describe("MedicalHistoriesSDK appointments", () => {
  it("addAppointmentData posts to /appointments/:medicalHistoryId", async () => {
    await sdk.addAppointmentData({
      params: { medicalHistoryId: "mh1" },
      body: appointment,
    });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/appointments/mh1`);
    expect(bodyOf().acts).toEqual([{ id: "a1", teeth: "11" }]);
    expect(bodyOf()).toMatchObject({
      startsAt: "2026-01-02T10:00:00.000Z",
      endsAt: "2026-01-02T10:45:00.000Z",
      status: "BOOKED",
    });
    expect(bodyOf().confirmedPrice).toBe(80);
  });

  it("getAppointmentDataById gets /appointments/:id", async () => {
    await sdk.getAppointmentDataById({ params: { id: "ap1" } });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/appointments/ap1`);
  });

  it("updateAppointmentData patches /appointments/:id with the body", async () => {
    await sdk.updateAppointmentData({
      params: { id: "ap1" },
      body: { notes: "z" },
    });
    expect(lastRequest().method).toBe("patch");
    expect(lastRequest().url).toBe(`${BASE}/appointments/ap1`);
    expect(bodyOf()).toEqual({ notes: "z" });
  });

  it("deleteAppointmentData deletes /appointments/:id", async () => {
    await sdk.deleteAppointmentData({ params: { id: "ap1" } });
    expect(lastRequest().method).toBe("delete");
    expect(lastRequest().url).toBe(`${BASE}/appointments/ap1`);
  });

  it("uses the internal service address when the base URL is not forced", async () => {
    const api = new ApiSDK({ force: false });
    api.api.defaults.adapter = adapter;
    await new MedicalHistoriesSDK(api).getActById({ params: { id: "a1" } });
    expect(lastRequest().url).toBe(
      "http://medical-histories:3000/api/v1/medical-histories/acts/a1"
    );
  });
});
