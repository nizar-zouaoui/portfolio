import { describe, expect, it } from "vitest";

import { FIRST_PRACTICE_ID, FIRST_PRACTICE_NAME, isPracticeId } from "./practices";

describe("FIRST_PRACTICE_ID", () => {
  it("is a valid 24-hex ObjectId string", () => {
    expect(FIRST_PRACTICE_ID).toMatch(/^[0-9a-f]{24}$/);
    expect(isPracticeId(FIRST_PRACTICE_ID)).toBe(true);
  });

  it("names the first practice", () => {
    expect(FIRST_PRACTICE_NAME).toBe("First practice");
  });
});

describe("isPracticeId", () => {
  it.each(["0123456789abcdef01234567", "0123456789ABCDEF01234567"])(
    "accepts %s",
    (value) => {
      expect(isPracticeId(value)).toBe(true);
    }
  );

  it.each([
    ["too short", "0123"],
    ["too long", "0123456789abcdef012345678"],
    ["not hex", "0123456789abcdef0123456z"],
    ["a number", 1],
    ["null", null],
    ["undefined", undefined],
  ])("refuses %s", (_case, value) => {
    expect(isPracticeId(value)).toBe(false);
  });
});
