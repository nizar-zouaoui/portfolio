import { describe, expect, it } from "vitest";

import {
  isBirthDate,
  normaliseFullName,
  normalisePhoneNumber,
  PROFILE_LIMITS,
  PROFILE_PHONE_PATTERN,
} from "./profile";

describe("normaliseFullName", () => {
  it.each([
    ["Amira Ben Salah", "Amira Ben Salah"],
    ["  Jean-Luc   O'Brien  ", "Jean-Luc O'Brien"],
    ["J. Doe", "J. Doe"],
    ["أمينة بن علي", "أمينة بن علي"],
    ["Zoë", "Zoë"],
  ])("accepts %j as %j", (value, expected) => {
    expect(normaliseFullName(value)).toBe(expected);
  });

  it.each([
    ["too short", "A"],
    ["only spaces", "   "],
    ["too long", "a".repeat(PROFILE_LIMITS.FULL_NAME_MAX + 1)],
    ["digits", "Agent 007"],
    ["markup", "<b>Bob</b>"],
    ["starting with a hyphen", "-Bob"],
    ["a number", 42],
    ["null", null],
  ])("refuses %s", (_case, value) => {
    expect(normaliseFullName(value)).toBeNull();
  });

  it("accepts exactly the maximum length", () => {
    expect(normaliseFullName("a".repeat(PROFILE_LIMITS.FULL_NAME_MAX))).toHaveLength(100);
  });
});

describe("isBirthDate", () => {
  const today = "2026-11-30";

  it.each(["1990-02-28", "2000-02-29", "1900-01-01", "2026-11-29"])("accepts %s", (value) => {
    expect(isBirthDate(value, today)).toBe(true);
  });

  it.each([
    ["today", "2026-11-30"],
    ["in the future", "2030-01-01"],
    ["before 1900", "1899-12-31"],
    ["not a real date", "2001-02-29"],
    ["month 13", "2001-13-01"],
    ["another format", "01/02/2001"],
    ["with a time", "2001-02-01T00:00:00Z"],
    ["a number", 20010201],
    ["empty", ""],
  ])("refuses a date %s", (_case, value) => {
    expect(isBirthDate(value, today)).toBe(false);
  });

  it("uses today in UTC by default", () => {
    expect(isBirthDate("1990-01-01")).toBe(true);
    expect(isBirthDate("2999-01-01")).toBe(false);
  });
});

describe("normalisePhoneNumber", () => {
  it.each([
    ["+216 71 123 456", "+216 71 123 456"],
    ["  (030) 123-45.67 ", "(030) 123-45.67"],
  ])("accepts %j", (value, expected) => {
    expect(normalisePhoneNumber(value)).toBe(expected);
  });

  it.each([["12"], ["call me"], ["1".repeat(31)], [""], [null], [123456]])("refuses %j", (value) => {
    expect(normalisePhoneNumber(value)).toBeNull();
  });

  it("is the practices API's phone format", () => {
    expect(PROFILE_PHONE_PATTERN.source).toBe("^[0-9+().\\-\\s]{3,30}$");
  });
});
