import { describe, expect, it } from "vitest";

import { OCCUPIED_UNITS_MAX, occupiedSlotStarts, SlotInputError } from "helpers/slots";

const units = (start: string, end: string) =>
  occupiedSlotStarts(new Date(start), new Date(end)).map((date) => date.toISOString());

describe("occupiedSlotStarts (5-minute units)", () => {
  it("is every 5-minute unit of a booking on 5-minute clock times", () => {
    expect(units("2026-12-01T08:00:00.000Z", "2026-12-01T08:15:00.000Z")).toEqual([
      "2026-12-01T08:00:00.000Z",
      "2026-12-01T08:05:00.000Z",
      "2026-12-01T08:10:00.000Z",
    ]);
    expect(units("2026-12-01T08:00:00.000Z", "2026-12-01T09:00:00.000Z")).toHaveLength(12);
  });

  it("counts a partly covered first and last unit", () => {
    expect(units("2026-12-01T08:02:00.000Z", "2026-12-01T08:11:00.000Z")).toEqual([
      "2026-12-01T08:00:00.000Z",
      "2026-12-01T08:05:00.000Z",
      "2026-12-01T08:10:00.000Z",
    ]);
  });

  it("leaves back-to-back bookings without a shared unit, and overlapping ones with one", () => {
    const first = units("2026-12-01T08:00:00.000Z", "2026-12-01T08:45:00.000Z");
    const second = units("2026-12-01T08:45:00.000Z", "2026-12-01T09:45:00.000Z");
    const overlapping = units("2026-12-01T08:40:00.000Z", "2026-12-01T09:40:00.000Z");
    expect(first.filter((unit) => second.includes(unit))).toEqual([]);
    expect(first.filter((unit) => overlapping.includes(unit))).toEqual([
      "2026-12-01T08:40:00.000Z",
    ]);
  });

  it("is the same in real time on a daylight-saving day (Berlin, 29 March 2026)", () => {
    // 01:30 CET (00:30Z) for 15 minutes.
    expect(units("2026-03-29T00:30:00.000Z", "2026-03-29T00:45:00.000Z")).toEqual([
      "2026-03-29T00:30:00.000Z",
      "2026-03-29T00:35:00.000Z",
      "2026-03-29T00:40:00.000Z",
    ]);
  });

  it(`accepts ${OCCUPIED_UNITS_MAX} units (50 hours)`, () => {
    expect(units("2026-12-01T00:00:00.000Z", "2026-12-03T02:00:00.000Z")).toHaveLength(
      OCCUPIED_UNITS_MAX
    );
  });

  it.each([
    ["an end not after the start", () => units("2026-12-01T08:00:00.000Z", "2026-12-01T08:00:00.000Z")],
    ["an invalid date", () => units("nope", "2026-12-01T08:00:00.000Z")],
    [
      `more than ${OCCUPIED_UNITS_MAX} units`,
      () => units("2026-12-01T00:00:00.000Z", "2026-12-03T02:00:01.000Z"),
    ],
  ])("refuses %s", (_case, call) => {
    expect(call).toThrow(SlotInputError);
  });
});
