import { describe, expect, it } from "vitest";

import {
  addDays,
  bookHref,
  dayParts,
  daysBetween,
  doctorChoiceHref,
  durationLabel,
  formatDateTime,
  formatDay,
  formatShortDay,
  formatTime,
  localDate,
  minutesLabel,
  parseBookingChoice,
  parseDoctorPreselection,
  slotsByDay,
  toBookingInfo,
  toPatientAppointment,
  zoneLabel,
} from "./booking";

const ACT = "65f0000000000000000000a1";

describe("dates in the practice's time zone (Intl only)", () => {
  it("gives the local date of an instant", () => {
    // 23:30 UTC is already the next day in Tunis (UTC+1) and still the same in New York.
    expect(localDate(new Date("2026-12-01T23:30:00Z"), "Africa/Tunis")).toBe("2026-12-02");
    expect(localDate(new Date("2026-12-01T23:30:00Z"), "America/New_York")).toBe("2026-12-01");
  });

  it("formats times and dates in the zone, 24-hour clock", () => {
    expect(formatTime("2026-12-01T08:00:00.000Z", "Africa/Tunis")).toBe("09:00");
    expect(formatTime("2026-07-01T08:00:00.000Z", "Europe/Berlin")).toBe("10:00");
    expect(formatDateTime("2026-12-01T08:30:00.000Z", "Africa/Tunis")).toMatch(
      /Tue 1 Dec 2026, 09:30/
    );
    expect(formatDay("2026-12-01")).toMatch(/Tuesday,? 1 December/);
  });

  it("names the zone with its offset", () => {
    expect(zoneLabel("Africa/Tunis", new Date("2026-12-01T08:00:00Z"))).toBe("Africa/Tunis (GMT+1)");
  });

  it("does calendar arithmetic on local dates", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-28", 1)).toBe("2026-03-29");
    expect(daysBetween("2026-12-01", "2027-01-30")).toBe(60);
  });

  it("groups free times by local day, in order", () => {
    const grouped = slotsByDay(
      ["2026-12-01T08:00:00.000Z", "2026-12-01T23:30:00.000Z", "2026-12-02T08:00:00.000Z"],
      "Africa/Tunis"
    );
    expect([...grouped.keys()]).toEqual(["2026-12-01", "2026-12-02"]);
    expect(grouped.get("2026-12-02")).toHaveLength(2);
  });

  it("labels durations", () => {
    expect(minutesLabel(30)).toBe("30 minutes");
    expect(minutesLabel(60)).toBe("1 hour");
    expect(minutesLabel(120)).toBe("2 hours");
    expect(minutesLabel(90)).toBe("1 hour 30 minutes");
  });
});

describe("the choice in the address", () => {
  const at = "2026-12-01T08:00:00.000Z";

  it("round-trips through /book", () => {
    const href = bookHref({ slug: "amira-ben-salah", actId: ACT, at });
    const params = Object.fromEntries(new URL(href, "https://x.test").searchParams);
    expect(new URL(href, "https://x.test").pathname).toBe("/book");
    expect(parseBookingChoice(params)).toEqual({ slug: "amira-ben-salah", actId: ACT, at });
  });

  it.each([
    ["no doctor", { act: ACT, at }],
    ["a slug with odd characters", { doctor: "../admin", act: ACT, at }],
    ["a malformed act", { doctor: "amira", act: "nope", at }],
    ["a time with an offset", { doctor: "amira", act: ACT, at: "2026-12-01T09:00:00+01:00" }],
    ["no time", { doctor: "amira", act: ACT }],
    ["a repeated part", { doctor: ["a", "b"], act: ACT, at }],
  ])("refuses %s", (_case, params) => {
    expect(parseBookingChoice(params as Record<string, string>)).toBeNull();
  });

  it("keeps only the well-formed parts of a doctor page pre-selection", () => {
    expect(parseDoctorPreselection({ act: ACT, at })).toEqual({ actId: ACT, at });
    expect(parseDoctorPreselection({ act: "x", at: "y" })).toEqual({ actId: undefined, at: undefined });
    expect(doctorChoiceHref("amira", ACT, at)).toBe(
      `/doctors/amira?act=${ACT}&at=${encodeURIComponent(at)}`
    );
    expect(doctorChoiceHref("amira")).toBe("/doctors/amira");
  });
});

describe("allow-lists", () => {
  it("copies only the booking information's fields (a former slotMinutes included)", () => {
    expect(
      toBookingInfo({
        timezone: "Africa/Tunis",
        slotMinutes: 30,
        horizonDays: 60,
        practiceId: "secret",
        acts: [{ id: ACT, name: "Check-up", durationMinutes: 30, price: 45, description: "x" }],
      })
    ).toEqual({
      timezone: "Africa/Tunis",
      horizonDays: 60,
      acts: [{ id: ACT, name: "Check-up", durationMinutes: 30, price: 45 }],
    });
  });

  it("copies only an appointment's patient-safe keys", () => {
    const appointment = toPatientAppointment({
      id: "b1",
      startsAt: "2026-12-01T08:00:00.000Z",
      endsAt: "2026-12-01T08:30:00.000Z",
      status: "BOOKED",
      source: "ONLINE",
      doctorId: "d1",
      acts: [{ name: "Check-up", price: 45, id: "secret-act" }],
      confirmedPrice: 45,
      paymentStatus: "PENDING",
      patientNote: null,
      cancelledBy: null,
      cancelledAt: null,
      canCancel: true,
      cancelUntil: "2026-11-30T08:00:00.000Z",
      timezone: "Africa/Tunis",
      linkedRecord: true,
      notes: "doctor's notes",
      practiceId: "p1",
      medicalHistoryId: "h1",
    });
    expect(appointment.linkedRecord).toBe(true);
    expect(toPatientAppointment({ linkedRecord: "yes" }).linkedRecord).toBe(false);
    expect(Object.keys(appointment).sort()).toEqual([
      "acts",
      "canCancel",
      "cancelUntil",
      "cancelledAt",
      "cancelledBy",
      "confirmedPrice",
      "doctorId",
      "endsAt",
      "id",
      "linkedRecord",
      "patientNote",
      "paymentStatus",
      "source",
      "startsAt",
      "status",
      "timezone",
    ]);
    expect(appointment.acts).toEqual([{ name: "Check-up", price: 45 }]);
  });
});

describe("short days and durations", () => {
  it("writes a local date short, and its day button parts", () => {
    expect(formatShortDay("2026-12-17")).toBe("Thu 17 Dec");
    expect(dayParts("2026-12-15")).toEqual({ weekday: "Tue", day: "15" });
  });

  it("tells an appointment's length from its start and end", () => {
    expect(durationLabel("2026-12-17T08:00:00.000Z", "2026-12-17T08:30:00.000Z")).toBe("30 minutes");
    expect(durationLabel("2026-12-17T08:00:00.000Z", "2026-12-17T09:30:00.000Z")).toBe("1 hour 30 minutes");
    expect(durationLabel("", "")).toBeNull();
  });
});
