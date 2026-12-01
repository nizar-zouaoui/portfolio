import { describe, expect, it } from "vitest";

import {
  countLabel,
  CURRENCY,
  formatBirthDate,
  formatDate,
  formatDateTime,
  formatDateWithWeekday,
  formatDayMonth,
  formatLongDay,
  formatPrice,
  formatTime,
} from "./index";

const TUNIS = "Africa/Tunis";
// Thursday 3 December 2026, 09:00 in Tunis (UTC+1).
const AT = "2026-12-03T08:00:00.000Z";

describe("formatPrice", () => {
  it("writes whole amounts without decimals and the one currency after them", () => {
    expect(formatPrice(40)).toBe("40 DT");
    expect(formatPrice(1200)).toBe("1,200 DT");
    expect(formatPrice(0)).toBe("0 DT");
  });

  it("writes millimes with three decimals", () => {
    expect(formatPrice(40.5)).toBe("40.500 DT");
    expect(formatPrice(12.345)).toBe("12.345 DT");
  });

  it("names the currency in one constant", () => {
    expect(CURRENCY).toMatchObject({ code: "TND", symbol: "DT" });
  });
});

describe("dates and times", () => {
  it("formats an instant in the given zone", () => {
    expect(formatDate(AT, TUNIS)).toBe("3 Dec 2026");
    expect(formatDateWithWeekday(AT, TUNIS)).toBe("Thu 3 Dec 2026");
    expect(formatTime(AT, TUNIS)).toBe("09:00");
    expect(formatDateTime(AT, TUNIS)).toBe("Thu 3 Dec 2026, 09:00");
  });

  it("uses a 24-hour clock", () => {
    expect(formatTime("2026-12-03T14:30:00.000Z", TUNIS)).toBe("15:30");
  });

  it("writes September as Sep", () => {
    expect(formatDate("2026-09-09T10:00:00.000Z", TUNIS)).toBe("9 Sep 2026");
  });

  it("shows a birth date as written, with no zone shift", () => {
    expect(formatBirthDate("1990-04-17")).toBe("17 Apr 1990");
    expect(formatBirthDate("1990-04-17T00:00:00.000Z")).toBe("17 Apr 1990");
    expect(formatBirthDate(undefined)).toBe("");
  });
});

describe("countLabel", () => {
  it("uses the singular for one", () => {
    expect(countLabel(1, "patient")).toBe("1 patient");
    expect(countLabel(11, "patient")).toBe("11 patients");
  });
});

describe("long day wording", () => {
  it("writes a local date with its full weekday and month, with or without the year", () => {
    expect(formatLongDay("2026-12-03")).toBe("Thursday 3 December");
    expect(formatLongDay("2026-12-03", { year: true })).toBe(
      "Thursday 3 December 2026",
    );
    expect(formatDayMonth("2027-01-31")).toBe("31 January");
    expect(formatDayMonth("2027-01-31", { year: true })).toBe(
      "31 January 2027",
    );
    expect(formatLongDay("not a date")).toBe("not a date");
  });
});
