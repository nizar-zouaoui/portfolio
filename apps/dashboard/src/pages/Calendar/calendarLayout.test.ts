import { describe, expect, it } from "vitest";

import {
  clickedStart,
  closedPeriodOf,
  DEFAULT_SPAN,
  gridSpan,
  layoutLanes,
  MIN_BLOCK_MINUTES,
  nextStepStart,
  pieceOnDay,
  position,
  workingRanges,
} from "./calendarLayout";

const TUNIS = "Africa/Tunis";
const iso = (instant: number) => new Date(instant).toISOString();
const rule = (weekday: number, startTime: string, endTime: string) => ({
  weekday,
  startTime,
  endTime,
});

describe("working hours and closed days", () => {
  it("answers a date's working ranges by its weekday, by start", () => {
    const rules = [
      rule(3, "14:00", "18:00"),
      rule(3, "09:00", "12:00"),
      rule(4, "08:00", "10:00"),
    ];
    expect(workingRanges(rules, "2026-12-02")).toEqual([
      { start: 540, end: 720 },
      { start: 840, end: 1080 },
    ]);
    expect(workingRanges(rules, "2026-12-06")).toEqual([]);
  });

  it("finds the closed period that holds a date, both ends included", () => {
    const periods = [
      { fromDate: "2026-12-24", toDate: "2026-12-26", reason: "Holidays" },
    ];
    expect(closedPeriodOf(periods, "2026-12-24")?.reason).toBe("Holidays");
    expect(closedPeriodOf(periods, "2026-12-26")?.reason).toBe("Holidays");
    expect(closedPeriodOf(periods, "2026-12-27")).toBeUndefined();
  });
});

describe("the span of the grid", () => {
  it("is 08:00 to 18:00 when the shown days have no working hours", () => {
    expect(gridSpan(["2026-12-02"], [])).toEqual(DEFAULT_SPAN);
    expect(gridSpan(["2026-12-06"], [rule(3, "09:00", "12:00")])).toEqual({
      start: 480,
      end: 1080,
    });
  });

  it("is the working hours of the shown days with an hour around, on whole hours", () => {
    const rules = [rule(1, "09:30", "12:00"), rule(3, "14:00", "17:15")];
    const week = ["2026-11-30", "2026-12-01", "2026-12-02"];
    expect(gridSpan(week, rules)).toEqual({ start: 8 * 60, end: 19 * 60 });
    // The day view of Monday only.
    expect(gridSpan(["2026-11-30"], rules)).toEqual({
      start: 8 * 60,
      end: 13 * 60,
    });
  });

  it("widens to every appointment shown, within the day", () => {
    const rules = [rule(3, "09:00", "12:00")];
    expect(
      gridSpan(["2026-12-02"], rules, [
        { start: 6 * 60 + 30, end: 7 * 60 },
        { start: 1380, end: 1440 },
      ]),
    ).toEqual({
      start: 6 * 60,
      end: 1440,
    });
    expect(gridSpan(["2026-12-02"], [rule(3, "00:00", "23:55")])).toEqual({
      start: 0,
      end: 1440,
    });
  });
});

describe("blocks", () => {
  it("places a block from its start to its end, in percent of the span", () => {
    const span = { start: 8 * 60, end: 18 * 60 };
    expect(position({ start: 9 * 60, end: 9 * 60 + 30 }, span)).toEqual({
      top: 10,
      height: 5,
    });
    expect(position({ start: 8 * 60, end: 18 * 60 }, span)).toEqual({
      top: 0,
      height: 100,
    });
  });

  it("draws a very short block at least MIN_BLOCK_MINUTES tall", () => {
    const span = { start: 0, end: 600 };
    expect(position({ start: 60, end: 65 }, span).height).toBe(
      (MIN_BLOCK_MINUTES / 600) * 100,
    );
  });

  it("finds an appointment's piece on a day in the practice's zone", () => {
    const appointment = {
      startsAt: "2026-12-02T08:00:00.000Z",
      endsAt: "2026-12-02T08:30:00.000Z",
    };
    expect(pieceOnDay(appointment, "2026-12-02", TUNIS)).toEqual({
      start: 540,
      end: 570,
    });
    expect(pieceOnDay(appointment, "2026-12-03", TUNIS)).toBeNull();
    // 21:00 in Auckland (UTC+13), on the same date there; nothing on the 3rd.
    expect(pieceOnDay(appointment, "2026-12-02", "Pacific/Auckland")).toEqual({
      start: 1260,
      end: 1290,
    });
    expect(
      pieceOnDay(appointment, "2026-12-03", "Pacific/Auckland"),
    ).toBeNull();
    expect(pieceOnDay(appointment, "2026-12-02", "America/New_York")).toEqual({
      start: 180,
      end: 210,
    });
  });

  it("cuts an appointment that goes on past midnight into one piece per day", () => {
    const late = {
      startsAt: "2026-12-02T22:30:00.000Z",
      endsAt: "2026-12-02T23:30:00.000Z",
    }; // 23:30 to 00:30
    expect(pieceOnDay(late, "2026-12-02", TUNIS)).toEqual({
      start: 1410,
      end: 1440,
    });
    expect(pieceOnDay(late, "2026-12-03", TUNIS)).toEqual({
      start: 0,
      end: 30,
    });
  });

  it("draws a block on a clock-change day at its local start, as long as it lasts", () => {
    // Paris, 29 March 2026: 01:30 to 03:30 local is one real hour.
    const appointment = {
      startsAt: "2026-03-29T00:30:00.000Z",
      endsAt: "2026-03-29T01:30:00.000Z",
    };
    expect(pieceOnDay(appointment, "2026-03-29", "Europe/Paris")).toEqual({
      start: 90,
      end: 150,
    });
    // After the change: 09:00 local is 07:00 UTC.
    const morning = {
      startsAt: "2026-03-29T07:00:00.000Z",
      endsAt: "2026-03-29T07:30:00.000Z",
    };
    expect(pieceOnDay(morning, "2026-03-29", "Europe/Paris")).toEqual({
      start: 540,
      end: 570,
    });
  });
});

describe("overlapping appointments side by side", () => {
  it("gives separate appointments one full-width lane each", () => {
    expect(
      layoutLanes([
        { start: 540, end: 570 },
        { start: 600, end: 630 },
      ]),
    ).toEqual([
      { lane: 0, lanes: 1 },
      { lane: 0, lanes: 1 },
    ]);
  });

  it("does not count back-to-back appointments as overlapping", () => {
    expect(
      layoutLanes([
        { start: 540, end: 570 },
        { start: 570, end: 600 },
      ]),
    ).toEqual([
      { lane: 0, lanes: 1 },
      { lane: 0, lanes: 1 },
    ]);
  });

  it("lays two overlapping appointments in two lanes", () => {
    expect(
      layoutLanes([
        { start: 540, end: 600 },
        { start: 570, end: 630 },
      ]),
    ).toEqual([
      { lane: 0, lanes: 2 },
      { lane: 1, lanes: 2 },
    ]);
  });

  it("reuses a lane freed in a group and gives the whole group its number of lanes", () => {
    // A 09:00-11:00, B 09:00-09:30, C 09:30-10:00 (in B's lane), D 10:30-11:30 (in B's lane again), E 12:00 alone.
    const lanes = layoutLanes([
      { start: 630, end: 690 },
      { start: 540, end: 660 },
      { start: 540, end: 570 },
      { start: 570, end: 600 },
      { start: 720, end: 750 },
    ]);
    expect(lanes).toEqual([
      { lane: 1, lanes: 2 },
      { lane: 0, lanes: 2 },
      { lane: 1, lanes: 2 },
      { lane: 1, lanes: 2 },
      { lane: 0, lanes: 1 },
    ]);
  });

  it("lays three appointments at the same time in three lanes", () => {
    const same = { start: 540, end: 570 };
    expect(
      layoutLanes([same, same, same])
        .map((lane) => lane.lane)
        .sort(),
    ).toEqual([0, 1, 2]);
    expect(
      layoutLanes([same, same, same]).every((lane) => lane.lanes === 3),
    ).toBe(true);
  });

  it("lays very short appointments that would be drawn on top of each other side by side", () => {
    expect(
      layoutLanes([
        { start: 540, end: 545 },
        { start: 545, end: 550 },
      ]),
    ).toEqual([
      { lane: 0, lanes: 2 },
      { lane: 1, lanes: 2 },
    ]);
  });
});

describe("starting a new appointment", () => {
  it("rounds a click to the nearest 5 minutes, in the practice's zone", () => {
    const span = { start: 8 * 60, end: 18 * 60 };
    expect(iso(clickedStart("2026-12-02", span, 62, TUNIS))).toBe(
      "2026-12-02T08:00:00.000Z",
    ); // 09:02 -> 09:00
    expect(iso(clickedStart("2026-12-02", span, 63, TUNIS))).toBe(
      "2026-12-02T08:05:00.000Z",
    ); // 09:03 -> 09:05
    expect(iso(clickedStart("2026-12-02", span, -10, TUNIS))).toBe(
      "2026-12-02T07:00:00.000Z",
    ); // the span's start
    expect(iso(clickedStart("2026-12-02", span, 9999, TUNIS))).toBe(
      "2026-12-02T16:55:00.000Z",
    ); // the last start
  });

  it("rounds now up to the next 5 minutes", () => {
    expect(iso(nextStepStart(Date.parse("2026-12-02T08:01:10.000Z")))).toBe(
      "2026-12-02T08:05:00.000Z",
    );
    expect(iso(nextStepStart(Date.parse("2026-12-02T08:05:00.000Z")))).toBe(
      "2026-12-02T08:05:00.000Z",
    );
  });
});
