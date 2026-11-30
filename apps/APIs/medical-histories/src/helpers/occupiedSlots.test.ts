import { describe, expect, it } from "vitest";

import { OCCUPIED_UNITS_MAX, occupiedSlotStarts, SlotInputError } from "helpers/slots";

const units = (start: string, end: string, slotMinutes: number, timezone = "Africa/Tunis") =>
  occupiedSlotStarts(new Date(start), new Date(end), slotMinutes, timezone).map((date) =>
    date.toISOString()
  );

describe("occupiedSlotStarts", () => {
  it("is the start alone for an act as long as one unit", () => {
    expect(units("2026-12-01T08:00:00.000Z", "2026-12-01T08:30:00.000Z", 30)).toEqual([
      "2026-12-01T08:00:00.000Z",
    ]);
  });

  it("counts every unit the act covers, a partly covered last one included", () => {
    expect(units("2026-12-01T08:00:00.000Z", "2026-12-01T08:45:00.000Z", 30)).toEqual([
      "2026-12-01T08:00:00.000Z",
      "2026-12-01T08:30:00.000Z",
    ]);
    expect(units("2026-12-01T08:00:00.000Z", "2026-12-01T09:00:00.000Z", 20)).toHaveLength(3);
  });

  it("starts at the unit holding an off-grid start", () => {
    expect(units("2026-12-01T08:10:00.000Z", "2026-12-01T08:40:00.000Z", 30)).toEqual([
      "2026-12-01T08:00:00.000Z",
      "2026-12-01T08:30:00.000Z",
    ]);
  });

  it("follows the grid counted from local midnight (45 minutes in UTC+1)", () => {
    // Local 09:45 is a grid time (00:00, 00:45, ..., 09:00, 09:45); 08:45Z.
    expect(units("2026-12-01T08:50:00.000Z", "2026-12-01T09:00:00.000Z", 45)).toEqual([
      "2026-12-01T08:45:00.000Z",
    ]);
  });

  it("leaves back-to-back appointments without a shared unit", () => {
    const first = units("2026-12-01T08:00:00.000Z", "2026-12-01T09:00:00.000Z", 30);
    const second = units("2026-12-01T09:00:00.000Z", "2026-12-01T09:30:00.000Z", 30);
    expect(first.filter((unit) => second.includes(unit))).toEqual([]);
  });

  it("works on a daylight-saving day in real time (Berlin, 29 March 2026)", () => {
    // 01:30 local (00:30Z) for 60 minutes: 01:30 and 03:00 local (00:30Z, 01:00Z).
    expect(units("2026-03-29T00:30:00.000Z", "2026-03-29T01:30:00.000Z", 30, "Europe/Berlin")).toEqual([
      "2026-03-29T00:30:00.000Z",
      "2026-03-29T01:00:00.000Z",
    ]);
  });

  it.each([
    ["an unknown zone", () => units("2026-12-01T08:00:00.000Z", "2026-12-01T08:30:00.000Z", 30, "Mars/Base")],
    ["a slot length not offered", () => units("2026-12-01T08:00:00.000Z", "2026-12-01T08:30:00.000Z", 25)],
    ["an end not after the start", () => units("2026-12-01T08:00:00.000Z", "2026-12-01T08:00:00.000Z", 30)],
    ["an invalid date", () => units("nope", "2026-12-01T08:00:00.000Z", 30)],
    [
      `more than ${OCCUPIED_UNITS_MAX} units`,
      () => units("2026-12-01T08:00:00.000Z", "2026-12-10T08:00:00.000Z", 15),
    ],
  ])("refuses %s", (_case, call) => {
    expect(call).toThrow(SlotInputError);
  });
});
