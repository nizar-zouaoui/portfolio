import { APPOINTMENT_SOURCE, APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import Appointments from "models/appointments";
import BookingSettings from "models/bookingSettings";
import { Types } from "mongoose";
import { app, asDoctor, BASE, newDoctorId, request, useTestDatabase } from "test/helpers";
import { describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";
import { migrateSlotLength } from "helpers/migrateSlotLength";

useTestDatabase();

const NOW = new Date("2026-12-01T12:00:00.000Z");
const MINUTE = 60_000;
const iso = (dates: Date[] | undefined) => (dates ?? []).map((date) => new Date(date).toISOString());
/** 5-minute units from `start` for `minutes`. */
const unitsFrom = (start: string, minutes: number) =>
  Array.from({ length: minutes / 5 }, (_, index) =>
    new Date(new Date(start).getTime() + index * 5 * MINUTE).toISOString()
  );

const settingsWith = (practiceId: string, extra: Record<string, unknown> = {}) => ({
  practiceId,
  timezone: "Africa/Tunis",
  horizonDays: 60,
  minNoticeMinutes: 120,
  cancellationDeadlineHours: 24,
  onlineBookingEnabled: true,
  practiceSuspended: false,
  ...extra,
});

const onlineBooking = (
  doctorId: string,
  startsAt: string,
  minutes: number,
  slots: string[],
  extra: Record<string, unknown> = {}
) => ({
  _id: new Types.ObjectId(),
  practiceId: new Types.ObjectId().toString(),
  doctorId,
  source: APPOINTMENT_SOURCE.ONLINE,
  status: APPOINTMENT_STATUS.BOOKED,
  startsAt: new Date(startsAt),
  endsAt: new Date(new Date(startsAt).getTime() + minutes * MINUTE),
  acts: [],
  confirmedPrice: 1,
  slots: slots.map((slot) => new Date(slot)),
  ...extra,
});

describe("migrateSlotLength (start-up)", () => {
  it("removes slotMinutes from every settings document, keeps the rest, and a second run changes nothing", async () => {
    const [first, second, clean] = [0, 1, 2].map(() => new Types.ObjectId().toString());
    await BookingSettings.collection.insertMany([
      settingsWith(first, { slotMinutes: 30 }),
      settingsWith(second, { slotMinutes: 45, horizonDays: 14, suspensionChangedAt: NOW }),
      settingsWith(clean),
    ]);
    const before = await BookingSettings.collection
      .find({ practiceId: { $in: [first, second, clean] } })
      .sort({ practiceId: 1 })
      .toArray();

    const run1 = await migrateSlotLength(NOW);
    const run2 = await migrateSlotLength(NOW);

    expect(run1.settingsCleared).toBeGreaterThanOrEqual(2);
    expect(run2).toEqual({ settingsCleared: 0, bookingsReunited: 0, bookingsLeft: 0 });
    const after = await BookingSettings.collection
      .find({ practiceId: { $in: [first, second, clean] } })
      .sort({ practiceId: 1 })
      .toArray();
    expect(after).toHaveLength(3);
    after.forEach((document, index) => {
      expect(document).not.toHaveProperty("slotMinutes");
      const { slotMinutes: _removed, ...rest } = before[index];
      expect(document).toEqual(rest);
    });
    expect(await BookingSettings.collection.countDocuments({ slotMinutes: { $exists: true } })).toBe(0);
  });

  it("gives upcoming online bookings of every status 5-minute units, leaves past and practice ones, and a second run changes nothing", async () => {
    const doctor = newDoctorId();
    // Stored with units of a former 30-minute slot length.
    const upcoming = onlineBooking(doctor, "2026-12-10T08:00:00.000Z", 45, [
      "2026-12-10T08:00:00.000Z",
      "2026-12-10T08:30:00.000Z",
    ]);
    const past = onlineBooking(doctor, "2026-11-10T08:00:00.000Z", 30, ["2026-11-10T08:00:00.000Z"]);
    const cancelled = onlineBooking(doctor, "2026-12-11T08:00:00.000Z", 30, ["2026-12-11T08:00:00.000Z"], {
      status: APPOINTMENT_STATUS.CANCELLED,
    });
    const { slots: _none, ...practiceMade } = {
      ...onlineBooking(doctor, "2026-12-12T08:00:00.000Z", 30, []),
      source: APPOINTMENT_SOURCE.PRACTICE,
    };
    await Appointments.collection.insertMany([upcoming, past, cancelled, practiceMade]);

    const run1 = await migrateSlotLength(NOW);
    const run2 = await migrateSlotLength(NOW);

    expect(run1).toMatchObject({ bookingsReunited: 2, bookingsLeft: 0 });
    expect(run2).toMatchObject({ bookingsReunited: 0, bookingsLeft: 0 });
    const stored = async (id: Types.ObjectId) => (await Appointments.findById(id).lean())!;
    expect(iso((await stored(upcoming._id)).slots)).toEqual(unitsFrom("2026-12-10T08:00:00.000Z", 45));
    expect(iso((await stored(past._id)).slots)).toEqual(["2026-11-10T08:00:00.000Z"]);
    // Outside the partial index (not BOOKED): units brought along, status kept, nothing blocked.
    const cancelledAfter = await stored(cancelled._id);
    expect(iso(cancelledAfter.slots)).toEqual(unitsFrom("2026-12-11T08:00:00.000Z", 30));
    expect(cancelledAfter.status).toBe(APPOINTMENT_STATUS.CANCELLED);
    expect((await stored(practiceMade._id)).slots).toBeUndefined();
    const upcomingAfter = await stored(upcoming._id);
    expect(upcomingAfter.startsAt.toISOString()).toBe("2026-12-10T08:00:00.000Z");
    expect(upcomingAfter.status).toBe(APPOINTMENT_STATUS.BOOKED);
  });

  it("a cancelled booking in new units does not block a booked one at the same time", async () => {
    const doctor = newDoctorId();
    const cancelled = onlineBooking(doctor, "2026-12-13T08:00:00.000Z", 30, ["2026-12-13T08:00:00.000Z"], {
      status: APPOINTMENT_STATUS.CANCELLED,
    });
    const booked = onlineBooking(doctor, "2026-12-13T08:00:00.000Z", 30, unitsFrom("2026-12-13T08:00:00.000Z", 30));
    await Appointments.collection.insertMany([cancelled, booked]);

    const first = await migrateSlotLength(NOW);
    const second = await migrateSlotLength(NOW);

    expect(first).toMatchObject({ bookingsReunited: 1, bookingsLeft: 0 });
    expect(second).toEqual({ settingsCleared: 0, bookingsReunited: 0, bookingsLeft: 0 });
    expect(iso((await Appointments.findById(cancelled._id).lean())!.slots)).toEqual(
      unitsFrom("2026-12-13T08:00:00.000Z", 30)
    );
    await Appointments.deleteMany({ _id: { $in: [cancelled._id, booked._id] } });
  });

  it("logs the ids of the bookings it leaves (at most 20, with the count) and nothing personal", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => logger);
    try {
      const doctor = newDoctorId();
      const first = onlineBooking(doctor, "2026-12-14T08:00:00.000Z", 30, unitsFrom("2026-12-14T08:00:00.000Z", 30));
      const second = onlineBooking(doctor, "2026-12-14T08:25:00.000Z", 30, ["2026-12-14T08:30:00.000Z"], {
        patientSnapshot: { fullName: "Amira Ben Salah" },
      });
      await Appointments.collection.insertMany([first, second]);

      const result = await migrateSlotLength(NOW);

      expect(result.bookingsLeft).toBe(1);
      const message = String(warn.mock.calls.at(-1)?.[0]);
      expect(message).toContain(String(second._id));
      expect(message).not.toContain("Amira");
      await Appointments.deleteMany({ _id: { $in: [first._id, second._id] } });
    } finally {
      warn.mockRestore();
    }
  });

  it("names at most the first 20 left bookings", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => logger);
    try {
      const doctor = newDoctorId();
      const holder = onlineBooking(doctor, "2026-12-15T08:00:00.000Z", 30, unitsFrom("2026-12-15T08:00:00.000Z", 30));
      const blocked = Array.from({ length: 22 }, (_, index) =>
        onlineBooking(doctor, "2026-12-15T08:00:00.000Z", 30, [`2026-12-16T${String(index).padStart(2, "0")}:00:00.000Z`])
      );
      await Appointments.collection.insertMany([holder, ...blocked]);

      const result = await migrateSlotLength(NOW);

      expect(result.bookingsLeft).toBe(22);
      const message = String(warn.mock.calls.at(-1)?.[0]);
      expect(message).toContain("22 left");
      expect(message).toContain("first 20");
      expect(blocked.filter(({ _id }) => message.includes(String(_id)))).toHaveLength(20);
      await Appointments.deleteMany({ _id: { $in: [holder._id, ...blocked.map(({ _id }) => _id)] } });
    } finally {
      warn.mockRestore();
    }
  });

  it("leaves a booking whose new units another booking already holds, and counts it", async () => {
    const doctor = newDoctorId();
    // Hand-made data: two bookings already overlapping by five minutes with
    // units that do not show it.
    const first = onlineBooking(doctor, "2026-12-10T08:00:00.000Z", 30, unitsFrom("2026-12-10T08:00:00.000Z", 30));
    const second = onlineBooking(doctor, "2026-12-10T08:25:00.000Z", 30, ["2026-12-10T08:30:00.000Z"]);
    await Appointments.collection.insertMany([first, second]);

    const result = await migrateSlotLength(NOW);

    expect(result.bookingsLeft).toBe(1);
    expect(iso((await Appointments.findById(second._id).lean())!.slots)).toEqual([
      "2026-12-10T08:30:00.000Z",
    ]);
    // Cleaned up so later runs in this file see consistent data.
    await Appointments.deleteMany({ _id: { $in: [first._id, second._id] } });
  });

  it("lets the API read a settings document that was not migrated yet", async () => {
    const practice = new Types.ObjectId().toString();
    const doctor = newDoctorId();
    await BookingSettings.collection.insertOne(settingsWith(practice, { slotMinutes: 20 }));

    const response = await request(app)
      .get(`${BASE}/booking-settings`)
      .set("Authorization", asDoctor(doctor, practice));

    expect(response.status).toBe(200);
    expect(response.body).not.toHaveProperty("slotMinutes");
    expect(response.body.onlineBookingEnabled).toBe(true);
  });
});
