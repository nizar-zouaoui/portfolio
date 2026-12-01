import { describe, expect, it } from "vitest";

import {
  addDays,
  dayLabel,
  isKnownTimeZone,
  isLocalDate,
  localDateOf,
  mondayOf,
  offsetAt,
  stepDate,
  timeOf,
  viewDays,
  viewHeading,
  viewRange,
  weekdayOf,
  zonedInstant,
} from "./calendarTime";

const iso = (instant: number) => new Date(instant).toISOString();
const HOUR = 60 * 60 * 1000;

describe("local dates", () => {
  it("knows real dates only", () => {
    expect(isLocalDate("2026-12-02")).toBe(true);
    expect(isLocalDate("2028-02-29")).toBe(true);
    for (const value of [
      "2026-02-29",
      "2026-13-01",
      "2026-12-2",
      "",
      null,
      20261202,
    ])
      expect(isLocalDate(value)).toBe(false);
  });

  it("adds days across months and years, and names weekdays (0 = Sunday)", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(weekdayOf("2026-12-02")).toBe(3);
    expect(mondayOf("2026-12-02")).toBe("2026-11-30");
    expect(mondayOf("2026-12-06")).toBe("2026-11-30"); // a Sunday belongs to the week before
    expect(mondayOf("2026-11-30")).toBe("2026-11-30");
  });

  it("labels a day and a view", () => {
    expect(dayLabel("2026-12-01")).toBe("Tuesday 1 December");
    expect(viewHeading("day", "2026-12-01")).toBe("Tuesday 1 December 2026");
    expect(viewHeading("week", "2026-12-02")).toBe(
      "30 November to 6 December 2026",
    );
    expect(viewHeading("week", "2026-12-31")).toBe(
      "28 December 2026 to 3 January 2027",
    );
  });

  it("steps a day or a week", () => {
    expect(stepDate("day", "2026-12-31", 1)).toBe("2027-01-01");
    expect(stepDate("week", "2026-12-02", -1)).toBe("2026-11-25");
  });
});

describe("week and day ranges in the practice's time zone", () => {
  it("covers Monday 00:00 to the next Monday 00:00 in Tunis (UTC+1)", () => {
    const range = viewRange("week", "2026-12-02", "Africa/Tunis");
    expect(range.days).toEqual(viewDays("week", "2026-12-02"));
    expect(range.days).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(iso(range.from)).toBe("2026-11-29T23:00:00.000Z");
    expect(iso(range.to)).toBe("2026-12-06T23:00:00.000Z");
  });

  it("covers one local day in the day view", () => {
    const range = viewRange("day", "2026-12-02", "Africa/Tunis");
    expect(range.days).toEqual(["2026-12-02"]);
    expect(iso(range.from)).toBe("2026-12-01T23:00:00.000Z");
    expect(iso(range.to)).toBe("2026-12-02T23:00:00.000Z");
  });

  it("uses the practice's zone, not the browser's", () => {
    // Auckland is UTC+13 in December; the test machine is not in it.
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).not.toBe(
      "Pacific/Auckland",
    );
    const range = viewRange("day", "2026-12-02", "Pacific/Auckland");
    expect(iso(range.from)).toBe("2026-12-01T11:00:00.000Z");
    expect(iso(range.to)).toBe("2026-12-02T11:00:00.000Z");
    // 20:30 UTC on 1 December is 09:30 on 2 December in Auckland.
    const instant = Date.parse("2026-12-01T20:30:00.000Z");
    expect(localDateOf(instant, "Pacific/Auckland")).toBe("2026-12-02");
    expect(timeOf(instant, "Pacific/Auckland")).toBe("09:30");
    expect(localDateOf(instant, "America/Los_Angeles")).toBe("2026-12-01");
    expect(timeOf(instant, "America/Los_Angeles")).toBe("12:30");
  });

  it("gives a day with clocks going forward 23 hours and one going back 25 (Paris)", () => {
    const spring = viewRange("day", "2026-03-29", "Europe/Paris");
    expect(iso(spring.from)).toBe("2026-03-28T23:00:00.000Z");
    expect(spring.to - spring.from).toBe(23 * HOUR);
    const autumn = viewRange("day", "2026-10-25", "Europe/Paris");
    expect(iso(autumn.from)).toBe("2026-10-24T22:00:00.000Z");
    expect(autumn.to - autumn.from).toBe(25 * HOUR);
    // The week of the spring change is 7 days less one hour.
    const week = viewRange("week", "2026-03-29", "Europe/Paris");
    expect(week.to - week.from).toBe(7 * 24 * HOUR - HOUR);
  });

  it("maps clock times around a change: skipped times move forward, repeated ones are the first", () => {
    expect(iso(zonedInstant("2026-03-29", 1 * 60 + 30, "Europe/Paris"))).toBe(
      "2026-03-29T00:30:00.000Z",
    );
    // 02:30 does not exist that night: it reads 03:30 (UTC+2).
    expect(iso(zonedInstant("2026-03-29", 2 * 60 + 30, "Europe/Paris"))).toBe(
      "2026-03-29T01:30:00.000Z",
    );
    expect(iso(zonedInstant("2026-03-29", 3 * 60 + 30, "Europe/Paris"))).toBe(
      "2026-03-29T01:30:00.000Z",
    );
    // 02:30 happens twice on 25 October: the first, still UTC+2.
    expect(iso(zonedInstant("2026-10-25", 2 * 60 + 30, "Europe/Paris"))).toBe(
      "2026-10-25T00:30:00.000Z",
    );
    expect(
      offsetAt(Date.parse("2026-10-25T00:30:00.000Z"), "Europe/Paris"),
    ).toBe(2 * HOUR);
    expect(
      offsetAt(Date.parse("2026-10-25T01:30:00.000Z"), "Europe/Paris"),
    ).toBe(HOUR);
  });

  it("knows which time zones the platform has", () => {
    expect(isKnownTimeZone("Africa/Tunis")).toBe(true);
    expect(isKnownTimeZone("Mars/Olympus")).toBe(false);
    expect(isKnownTimeZone(undefined)).toBe(false);
  });
});
