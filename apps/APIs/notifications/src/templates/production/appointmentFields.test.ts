/**
 * The booking emails' date and time (email step 4): the instant shown in the
 * practice's time zone, named, with its offset, across daylight-saving
 * changes; and the data checks on the instant and the zone.
 */
import { checkSchema } from "express-validator";
import { describe, expect, it } from "vitest";

import { formatAppointmentTime, patientNameField, startsAtField, timeZoneField } from "./appointmentFields";

const format = (startsAt: string, timeZone: string) => formatAppointmentTime({ startsAt, timeZone });

describe("formatAppointmentTime", () => {
  it("shows the local date and time in the practice's zone, named, with its offset", () => {
    expect(format("2026-12-02T09:30:00.000Z", "Africa/Tunis")).toBe(
      "Wednesday 2 December 2026 at 10:30 (Africa/Tunis time, GMT+1)"
    );
  });

  it("follows the clock change in spring (Europe/Berlin, 29 March 2026)", () => {
    expect(format("2026-03-29T00:30:00.000Z", "Europe/Berlin")).toBe(
      "Sunday 29 March 2026 at 01:30 (Europe/Berlin time, GMT+1)"
    );
    expect(format("2026-03-29T01:30:00.000Z", "Europe/Berlin")).toBe(
      "Sunday 29 March 2026 at 03:30 (Europe/Berlin time, GMT+2)"
    );
  });

  it("keeps the repeated hour in autumn apart by its offset (Europe/Berlin, 25 October 2026)", () => {
    const first = format("2026-10-25T00:30:00.000Z", "Europe/Berlin");
    const second = format("2026-10-25T01:30:00.000Z", "Europe/Berlin");
    expect(first).toBe("Sunday 25 October 2026 at 02:30 (Europe/Berlin time, GMT+2)");
    expect(second).toBe("Sunday 25 October 2026 at 02:30 (Europe/Berlin time, GMT+1)");
  });

  it("gives the local date, not the UTC one (America/New_York across midnight UTC)", () => {
    expect(format("2026-12-03T02:00:00.000Z", "America/New_York")).toBe(
      "Wednesday 2 December 2026 at 21:00 (America/New_York time, GMT-5)"
    );
  });

  it("uses a 24-hour clock with two-digit hours", () => {
    expect(format("2026-12-02T07:05:00.000Z", "Africa/Tunis")).toContain("at 08:05 ");
    expect(format("2026-12-01T23:00:00.000Z", "Africa/Tunis")).toContain("Wednesday 2 December 2026 at 00:00 ");
  });
});

const check = async (field: "startsAt" | "timeZone" | "patientName", value: unknown) => {
  const schema: Record<string, typeof startsAtField> =
    field === "startsAt"
      ? { startsAt: startsAtField }
      : field === "patientName"
        ? { patientName: patientNameField }
        : { timeZone: timeZoneField };
  const request = { body: { [field]: value } };
  const results = await checkSchema(schema, ["body"]).run(request);
  return results.every((result) => result.isEmpty());
};

describe("the data checks", () => {
  it.each(["2026-12-02T09:30:00.000Z", "2026-12-02T09:30:00Z"])("takes the instant %s", async (value) => {
    expect(await check("startsAt", value)).toBe(true);
  });

  it.each([
    ["a local time without zone", "2026-12-02T09:30:00"],
    ["an offset instead of Z", "2026-12-02T09:30:00+01:00"],
    ["a date alone", "2026-12-02"],
    ["a day that does not exist", "2026-02-30T09:30:00.000Z"],
    ["a number", 1796204400000],
    ["text", "tomorrow at ten"],
  ])("refuses %s as the start", async (_case, value) => {
    expect(await check("startsAt", value)).toBe(false);
  });

  it.each(["Africa/Tunis", "Europe/Berlin", "America/New_York"])("takes the time zone %s", async (zone) => {
    expect(await check("timeZone", zone)).toBe(true);
  });

  it.each([
    ["an unknown zone", "Mars/Olympus_Mons"],
    ["an offset", "+01:00"],
    ["markup", "<b>Africa/Tunis</b>"],
    ["an empty text", ""],
    ["a number", 1],
  ])("refuses %s as the time zone", async (_case, value) => {
    expect(await check("timeZone", value)).toBe(false);
  });
});

describe("the patient's name", () => {
  it.each(["Amira Ben Salah", "Leila <b>Ben</b> Salah", "Zoe", "x".repeat(200)])("takes %s", async (value) => {
    expect(await check("patientName", value)).toBe(true);
  });

  it.each([
    ["a line break", "Amira"+String.fromCharCode(10)+"Subject: fake"],
    ["a carriage return", "Amira"+String.fromCharCode(13)+"fake"],
    ["a tab", "Amira"+String.fromCharCode(9)+"Salah"],
    ["a NUL", "Amira"+String.fromCharCode(0)+"Salah"],
    ["an escape", "Amira"+String.fromCharCode(27)+"[2J"],
    ["a DEL", "Amira"+String.fromCharCode(127)],
    ["a C1 control", "Amira"+String.fromCharCode(0x85)+"Salah"],
    ["a line separator", "Amira"+String.fromCharCode(0x2028)+"Salah"],
    ["a paragraph separator", "Amira"+String.fromCharCode(0x2029)+"Salah"],
    ["nothing", ""],
    ["spaces only", "   "],
    ["over 200 characters", "x".repeat(201)],
    ["a number", 5],
  ])("refuses %s", async (_case, value) => {
    expect(await check("patientName", value)).toBe(false);
  });
});
