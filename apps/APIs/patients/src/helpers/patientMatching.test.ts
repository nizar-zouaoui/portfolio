import { describe, expect, it } from "vitest";

import {
  isCandidate,
  nameKey,
  normaliseName,
  normalisePhone,
  storedPhonePattern,
} from "./patientMatching";

describe("normaliseName", () => {
  it.each([
    ["  Éloïse   BEN-SALAH ", "eloise ben salah"],
    ["O’Brien", "o brien"],
    ["Jean-Marc d'Arc", "jean marc d arc"],
    ["A. B.", "a b"],
    ["Çağla Şahin", "cagla sahin"],
    ["مُحَمَّد", "محمد"],
  ])("%s is %s", (input, expected) => {
    expect(normaliseName(input)).toBe(expected);
  });

  it("compares the words in any order", () => {
    expect(nameKey("Ben Salah Amira")).toBe(nameKey("amira ben-salah"));
    expect(nameKey("Amira")).not.toBe(nameKey("Amira Ben"));
  });
});

describe("normalisePhone", () => {
  it.each([
    ["20 123 456", "20123456"],
    ["+216 20 123 456", "20123456"],
    ["0021620123456", "20123456"],
    ["(+216) 20-123-456", "20123456"],
    ["+33 6 12 34 56 78", "33612345678"],
    ["12345", ""],
  ])("%s is %s", (input, expected) => {
    expect(normalisePhone(input)).toBe(expected);
  });
});

describe("storedPhonePattern", () => {
  const matches = (stored: string, digits: string) => new RegExp(storedPhonePattern(digits)).test(stored);

  it("finds the stored forms of one number and not others", () => {
    for (const stored of ["20123456", "20 123 456", "+216 20 123 456", "0021620123456", "216-20-123-456"])
      expect(matches(stored, "20123456"), stored).toBe(true);
    for (const stored of ["20123457", "120123456", "2012345", "20123456 7"])
      expect(matches(stored, "20123456"), stored).toBe(false);
  });

  it("is built from digits only", () => {
    expect(storedPhonePattern("12")).toBe("^\\D*(?:(?:00)?\\D*216\\D*)?1\\D*2\\D*$");
  });
});

describe("isCandidate", () => {
  it.each([
    [["birthDate", "fullName"], true],
    [["birthDate", "phoneNumber"], true],
    [["phoneNumber", "fullName"], true],
    [["birthDate", "email"], false],
    [["fullName", "email"], false],
    [["phoneNumber"], false],
    [[], false],
  ] as const)("%j is %s", (fields, expected) => {
    expect(isCandidate([...fields])).toBe(expected);
  });
});
