import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { createServiceToken } from "@nizar-repo/route-protection";
import { bearer } from "@nizar-repo/route-protection/testing";
import Acts from "models/acts";
import Appointments from "models/appointments";
import { Types } from "mongoose";
import {
  app,
  asDoctor,
  BASE,
  createAct,
  createMedicalHistory,
  fieldPaths,
  newAppointment,
  newDoctorId,
  request,
  useTestDatabase,
} from "test/helpers";
import { beforeEach, describe, expect, it } from "vitest";

import { formatLocalDate, localDateOf, parseLocalDate } from "helpers/slots";

useTestDatabase();

const TZ = "Africa/Tunis";
const today = () => parseLocalDate(localDateOf(new Date(), TZ))!;
/** A local date two days ahead: past any minimum notice used here. */
const day = (offset = 2) => formatLocalDate(today() + offset);
/** Every weekday 09:00-11:00 (Tunis is UTC+1 all year: 08:00-10:00 UTC). */
const everyDay = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  startTime: "09:00",
  endTime: "11:00",
}));
const slotsOf = (date: string) =>
  ["08:00", "08:30", "09:00", "09:30"].map((time) => `${date}T${time}:00.000Z`);

let practice: string;
let doctor: string;
let act: string;

const doctorHeader = () => asDoctor(doctor, practice);
const saveSettings = (overrides: Record<string, unknown> = {}) =>
  request(app)
    .put(`${BASE}/booking-settings`)
    .set("Authorization", doctorHeader())
    .send({
      timezone: TZ,
      horizonDays: 60,
      minNoticeMinutes: 0,
      cancellationDeadlineHours: 24,
      onlineBookingEnabled: true,
      ...overrides,
    });
const saveRules = (rules: unknown, header = doctorHeader()) =>
  request(app).put(`${BASE}/availability/mine`).set("Authorization", header).send({ rules });
const suspension = (suspended: boolean, changedAt: string) =>
  request(app)
    .post(`${BASE}/booking-settings/suspension`)
    .set(
      "Authorization",
      bearer(
        createServiceToken(
          "practices",
          [{ accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL, resource: RESOURCE.BOOKING_SUSPENSIONS }],
          { practiceId: practice }
        )
      )
    )
    .send({ suspended, changedAt });

const bookingInfo = (doctorId = doctor) =>
  request(app).get(`${BASE}/public/doctors/${doctorId}/booking-info`);
const slots = (query: Record<string, unknown> = {}, doctorId = doctor) =>
  request(app)
    .get(`${BASE}/public/doctors/${doctorId}/slots`)
    .query({ actId: act, from: day(), days: 1, ...query });

const expectNotAvailable = (response: { status: number; body: Record<string, unknown> }) => {
  expect(response.status).toBe(404);
  expect(response.body).toEqual({
    message: "Booking not available",
    timestamp: expect.any(String),
  });
};

/** A doctor whose practice switched online booking on, with hours and one bookable act. */
beforeEach(async () => {
  practice = new Types.ObjectId().toString();
  doctor = newDoctorId();
  expect((await saveSettings()).status).toBe(200);
  expect((await saveRules(everyDay)).status).toBe(200);
  act = (
    await createAct({ practiceId: practice, bookableOnline: true, durationMinutes: 30, price: 45 })
  )._id.toString();
});

describe("GET /public/doctors/:doctorId/booking-info", () => {
  it("answers without a token, with exactly the public keys", async () => {
    const response = await bookingInfo();

    expect(response.status).toBe(200);
    expect(Object.keys(response.body).sort()).toEqual([
      "acts",
      "horizonDays",
      "timezone",
    ]);
    expect(response.body).toMatchObject({ timezone: TZ, horizonDays: 60 });
    expect(response.body.acts).toHaveLength(1);
    expect(Object.keys(response.body.acts[0]).sort()).toEqual([
      "durationMinutes",
      "id",
      "name",
      "price",
    ]);
    expect(response.body.acts[0]).toMatchObject({ id: act, durationMinutes: 30, price: 45 });
  });

  it("lists only the practice's bookable acts, by name", async () => {
    await createAct({ practiceId: practice, bookableOnline: false, name: "Hidden act" });
    await createAct({ practiceId: practice, bookableOnline: true, name: "Aaa first", durationMinutes: 60 });
    await createAct({ practiceId: new Types.ObjectId().toString(), bookableOnline: true });

    const response = await bookingInfo();

    expect(response.body.acts.map((entry: { name: string }) => entry.name)[0]).toBe("Aaa first");
    expect(response.body.acts).toHaveLength(2);
    expect(JSON.stringify(response.body)).not.toContain("Hidden act");
  });

  it("never tells anything but the allow-listed fields", async () => {
    const text = JSON.stringify((await bookingInfo()).body);

    for (const secret of [practice, doctor, "practiceId", "description", "bookableOnline", "minNotice", "Suspended", "createdAt"])
      expect(text).not.toContain(secret);
  });

  it("ignores an Authorization header, even an invalid one", async () => {
    const response = await request(app)
      .get(`${BASE}/public/doctors/${doctor}/booking-info`)
      .set("Authorization", "Bearer not-a-jwt");

    expect(response.status).toBe(200);
  });
});

describe("GET /public/doctors/:doctorId/slots", () => {
  it("answers the free times inside the hours, with exactly the public keys", async () => {
    const response = await slots();

    expect(response.status).toBe(200);
    expect(Object.keys(response.body).sort()).toEqual(["slots", "timezone"]);
    expect(response.body).toEqual({ timezone: TZ, slots: slotsOf(day()) });
  });

  it("offers nothing on a closed day, and the next day as usual", async () => {
    await request(app)
      .post(`${BASE}/availability/mine/exceptions`)
      .set("Authorization", doctorHeader())
      .send({ fromDate: day(), toDate: day(), reason: "Secret reason" });

    const response = await slots({ days: 2 });

    expect(response.body.slots).toEqual(slotsOf(day(3)));
    expect(JSON.stringify(response.body)).not.toContain("Secret reason");
  });

  it("covers 7 days by default and at most 14", async () => {
    expect((await slots({ days: undefined })).body.slots).toHaveLength(7 * 4);
    expect((await slots({ days: 14 })).body.slots).toHaveLength(14 * 4);
  });

  it("starts today in the practice's time zone when from is not given", async () => {
    await saveRules([0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: "00:00", endTime: "23:30" })));

    const response = await slots({ from: undefined });

    expect(response.status).toBe(200);
    for (const slot of response.body.slots as string[])
      expect(localDateOf(new Date(slot), TZ)).toBe(formatLocalDate(today()));
  });

  it("follows the act's duration", async () => {
    await Acts.updateOne({ _id: act }, { $set: { durationMinutes: 90 } });

    // 09:00 to 11:00: 90 minutes fit once, from the range's start.
    expect((await slots()).body.slots).toEqual(slotsOf(day()).slice(0, 1));
  });

  it("is blocked by a BOOKED appointment of the doctor and one without a doctor, not by another doctor's or a cancelled one", async () => {
    const date = day();
    const base = {
      practiceId: practice,
      acts: [],
      confirmedPrice: 0,
      source: APPOINTMENT_SOURCE.PRACTICE,
      notes: "Private note",
    };
    await Appointments.create([
      { ...base, startsAt: new Date(`${date}T08:00:00Z`), endsAt: new Date(`${date}T08:30:00Z`), status: APPOINTMENT_STATUS.BOOKED, doctorId: doctor },
      { ...base, startsAt: new Date(`${date}T08:30:00Z`), endsAt: new Date(`${date}T09:00:00Z`), status: APPOINTMENT_STATUS.BOOKED },
      { ...base, startsAt: new Date(`${date}T09:00:00Z`), endsAt: new Date(`${date}T09:30:00Z`), status: APPOINTMENT_STATUS.BOOKED, doctorId: newDoctorId() },
      { ...base, startsAt: new Date(`${date}T09:30:00Z`), endsAt: new Date(`${date}T10:00:00Z`), status: APPOINTMENT_STATUS.CANCELLED, doctorId: doctor },
    ]);

    const response = await slots();

    expect(response.body.slots).toEqual(slotsOf(date).slice(2));
    expect(JSON.stringify(response.body)).not.toContain("Private note");
  });

  it("is not blocked by another practice's appointments", async () => {
    const date = day();
    await Appointments.create({
      practiceId: new Types.ObjectId().toString(),
      acts: [],
      confirmedPrice: 0,
      source: APPOINTMENT_SOURCE.PRACTICE,
      status: APPOINTMENT_STATUS.BOOKED,
      startsAt: new Date(`${date}T08:00:00Z`),
      endsAt: new Date(`${date}T10:00:00Z`),
    });

    expect((await slots()).body.slots).toEqual(slotsOf(date));
  });

  it("is blocked by an appointment the doctor created through the practice routes (doctorId stamped), and only for that doctor", async () => {
    const date = day();
    const history = await createMedicalHistory(practice);
    const created = await request(app)
      .post(`${BASE}/appointments/${history._id}`)
      .set("Authorization", doctorHeader())
      .send(newAppointment([act], { startsAt: `${date}T08:00:00.000Z`, status: "BOOKED" }));
    expect(created.status).toBe(201);
    const colleague = newDoctorId();
    await saveRules(everyDay, asDoctor(colleague, practice));

    expect((await slots()).body.slots).toEqual(slotsOf(date).slice(1));
    expect((await slots({}, colleague)).body.slots).toEqual(slotsOf(date));
  });

  it("respects the minimum notice and the horizon", async () => {
    await saveSettings({ horizonDays: 1 });
    expect((await slots({ from: day(2) })).body.slots).toEqual([]);
    await saveSettings({ minNoticeMinutes: 10080 });
    expect((await slots({ from: day(2) })).body.slots).toEqual([]);
  });

  it.each<[string, Record<string, unknown>]>([
    ["from", { from: "2026-02-30" }],
    ["from", { from: "tomorrow" }],
    ["from", { from: "1999-12-31" }],
    ["days", { days: 0 }],
    ["days", { days: 15 }],
    ["days", { days: "abc" }],
    ["days", { days: 2.5 }],
    ["days", { days: ["1", "2"] }],
  ])("answers 422 naming %s for %j", async (field, query) => {
    const response = await slots(query);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual([field]);
  });
});

describe("one indistinguishable 404 when booking is not available", () => {
  const both = async (doctorId = doctor, query: Record<string, unknown> = {}) => {
    expectNotAvailable(await bookingInfo(doctorId));
    expectNotAvailable(await slots(query, doctorId));
  };

  it("for a doctor without working hours", async () => {
    await saveRules([]);
    await both();
    await both(newDoctorId());
  });

  it("while the practice has not switched online booking on", async () => {
    await saveSettings({ onlineBookingEnabled: false });
    await both();
  });

  it("while the practice is suspended, and again after reactivation", async () => {
    await suspension(true, "2026-12-01T10:00:00.000Z");
    await both();

    await suspension(false, "2026-12-01T11:00:00.000Z");
    expect((await bookingInfo()).status).toBe(200);
    expect((await slots()).status).toBe(200);
  });

  it.each(["abc", "0123456789ABCDEF01234567", "0123456789abcdef0123456", "{\"$ne\":null}"])(
    "for a malformed doctor id %s",
    async (doctorId) => {
      await both(encodeURIComponent(doctorId));
    }
  );

  it("for an act that is missing, malformed, unknown, not bookable or of another practice", async () => {
    const hidden = (await createAct({ practiceId: practice, bookableOnline: false }))._id.toString();
    const foreign = (
      await createAct({ practiceId: new Types.ObjectId().toString(), bookableOnline: true })
    )._id.toString();
    for (const actId of [undefined, "", "abc", new Types.ObjectId().toString(), hidden, foreign, ["a", "b"]])
      expectNotAvailable(await slots({ actId }));
  });
});

describe("the public routes", () => {
  it.each(["post", "put", "patch", "delete"] as const)("have no %s", async (method) => {
    expect((await request(app)[method](`${BASE}/public/doctors/${doctor}/slots`)).status).toBe(404);
    expect((await request(app)[method](`${BASE}/public/doctors/${doctor}/booking-info`)).status).toBe(404);
  });
});
