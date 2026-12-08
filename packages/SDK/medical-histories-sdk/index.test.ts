import {
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import ApiSDK, {
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "@nizar-repo/server-sdk";
import type { Jsonified } from "@nizar-repo/server-sdk/json";
import { beforeEach, describe, expect, expectTypeOf, it, type Mock, vi } from "vitest";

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
  status: APPOINTMENT_STATUS.BOOKED,
  notes: "n",
  acts: [{ id: "a1", teeth: "11" }],
  confirmedPrice: 80,
  paymentStatus: PAYMENT_STATUS.PAID,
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
    const body = { name: "Scaling", price: 80, description: "d", durationMinutes: 30 };
    await sdk.addAct({ body });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/acts`);
    expect(bodyOf()).toEqual(body);
  });

  it("addAct returns the response body like every other method", async () => {
    await expect(
      sdk.addAct({ body: { name: "Scaling", price: 80, description: "d", durationMinutes: 30 } })
    ).resolves.toEqual({ echoed: true });
  });

  it("updateAct patches /acts/:id with the body", async () => {
    await sdk.updateAct({ params: { id: "a1" }, body: { price: 90 } });
    expect(lastRequest().method).toBe("patch");
    expect(lastRequest().url).toBe(`${BASE}/acts/a1`);
    expect(bodyOf()).toEqual({ price: 90 });
  });

  it("deleteActData deletes /acts/:id (the API archives the act)", async () => {
    await sdk.deleteActData({ params: { id: "a1" } });
    expect(lastRequest().method).toBe("delete");
    expect(lastRequest().url).toBe(`${BASE}/acts/a1`);
  });

  it("getActsPaginated passes archived as a param", async () => {
    await sdk.getActsPaginated({ query: { archived: "true", limit: 10 } });
    expect(lastRequest().params).toEqual({ archived: "true", limit: 10 });
  });

  it("restoreAct posts /acts/:id/restore with no body and answers the data", async () => {
    const result = await sdk.restoreAct({ params: { id: "a1" } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/acts/a1/restore`);
    expect(lastRequest().data).toBeUndefined();
    expect(result).toEqual({ echoed: true });
  });

  it("restoreAct escapes the id", async () => {
    await sdk.restoreAct({ params: { id: "a/b" } });
    expect(lastRequest().url).toBe(`${BASE}/acts/a%2Fb/restore`);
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

describe("MedicalHistoriesSDK working hours and booking settings", () => {
  const settings = {
    timezone: "Europe/Berlin",
    horizonDays: 30,
    minNoticeMinutes: 60,
    cancellationDeadlineHours: 12,
    onlineBookingEnabled: true,
  };

  it("getBookingSettings gets /booking-settings", async () => {
    await sdk.getBookingSettings();
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/booking-settings`);
  });

  it("saveBookingSettings puts the settings to /booking-settings", async () => {
    await sdk.saveBookingSettings({ body: settings });
    expect(lastRequest().method).toBe("put");
    expect(lastRequest().url).toBe(`${BASE}/booking-settings`);
    expect(bodyOf()).toEqual(settings);
  });

  it("getMyAvailability and saveMyAvailability use /availability/mine", async () => {
    await sdk.getMyAvailability();
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/availability/mine`);

    const body = { rules: [{ weekday: 1, startTime: "09:00", endTime: "12:00" }] };
    await sdk.saveMyAvailability({ body });
    expect(lastRequest().method).toBe("put");
    expect(lastRequest().url).toBe(`${BASE}/availability/mine`);
    expect(bodyOf()).toEqual(body);
  });

  it("the closed-day methods use /availability/mine/exceptions", async () => {
    await sdk.getMyAvailabilityExceptions();
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/availability/mine/exceptions`);

    const body = { fromDate: "2027-01-01", toDate: "2027-01-02", reason: "r" };
    await sdk.addAvailabilityException({ body });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/availability/mine/exceptions`);
    expect(bodyOf()).toEqual(body);

    await sdk.deleteAvailabilityException({ params: { id: "e/1" } });
    expect(lastRequest().method).toBe("delete");
    expect(lastRequest().url).toBe(`${BASE}/availability/mine/exceptions/e%2F1`);
  });

  it("the public methods get the booking info and the slots, without a token", async () => {
    await sdk.getPublicBookingInfo({ params: { doctorId: "d1" } });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/public/doctors/d1/booking-info`);
    expect(lastRequest().headers.Authorization).toBeUndefined();

    await sdk.getPublicSlots({
      params: { doctorId: "d1" },
      query: { actId: "a1", from: "2027-01-04", days: 7 },
    });
    expect(lastRequest().url).toBe(`${BASE}/public/doctors/d1/slots`);
    expect(lastRequest().params).toEqual({ actId: "a1", from: "2027-01-04", days: 7 });
  });
});

describe("MedicalHistoriesSDK online bookings", () => {
  it("getOnlineAppointments gets /appointments/online with the query", async () => {
    await sdk.getOnlineAppointments({ query: { page: 2, limit: 20, status: APPOINTMENT_STATUS.BOOKED } });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/appointments/online`);
    expect(lastRequest().params).toEqual({ page: 2, limit: 20, status: "BOOKED" });
  });

  it("getCalendarAppointments gets /appointments/calendar with from and to", async () => {
    const query = { from: "2026-11-30T00:00:00.000Z", to: "2026-12-07T00:00:00.000Z" };
    await sdk.getCalendarAppointments({ query });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/appointments/calendar`);
    expect(lastRequest().params).toEqual(query);
  });

  it("createBooking posts the booking to /bookings", async () => {
    const body = {
      doctorId: "d1",
      actId: "a1",
      startsAt: "2027-01-04T08:00:00.000Z",
      patient: { fullName: "Amira Ben Salah", birthDate: "1990-04-17", phoneNumber: "+216 71" },
      patientNote: "n",
    };
    await sdk.createBooking({ body });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/bookings`);
    expect(bodyOf()).toEqual(body);
  });

  it("getMyBookings gets /bookings/mine, with or without a page", async () => {
    await sdk.getMyBookings();
    expect(lastRequest().url).toBe(`${BASE}/bookings/mine`);
    await sdk.getMyBookings({ query: { page: 3 } });
    expect(lastRequest().params).toEqual({ page: 3 });
  });

  it("cancelMyBooking posts to /bookings/:id/cancel with the id encoded", async () => {
    await sdk.cancelMyBooking({ params: { id: "b/1" } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/bookings/b%2F1/cancel`);
  });
});

describe("MedicalHistoriesSDK account links", () => {
  it("linkBooking posts the medical history to /appointments/:id/link", async () => {
    await sdk.linkBooking({ params: { id: "b/1" }, body: { medicalHistoryId: "h1" } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/appointments/b%2F1/link`);
    expect(bodyOf()).toEqual({ medicalHistoryId: "h1" });
  });

  it("unlinkMedicalHistory deletes /medical-histories/:id/link", async () => {
    await sdk.unlinkMedicalHistory({ params: { id: "h/1" } });
    expect(lastRequest().method).toBe("delete");
    expect(lastRequest().url).toBe(`${BASE}/medical-histories/h%2F1/link`);
  });

  it("unlinkMyRecord posts to /bookings/:id/unlink", async () => {
    await sdk.unlinkMyRecord({ params: { id: "b1" } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/bookings/b1/unlink`);
  });
});

/** What each method of an SDK resolves to. */
type Answers<Sdk> = {
  [Method in keyof Sdk]: Sdk[Method] extends (...args: never[]) => Promise<infer Answer>
    ? Answer
    : never;
};

describe("MedicalHistoriesSDK answer types", () => {
  it("every method answers JSON (ids and dates as strings): its answer is its own JSON form", () => {
    expectTypeOf<Answers<MedicalHistoriesSDK>>().toEqualTypeOf<Jsonified<Answers<MedicalHistoriesSDK>>>();
  });
});
