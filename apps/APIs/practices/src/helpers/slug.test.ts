import { describe, expect, it } from "vitest";

import {
  FALLBACK_SLUG,
  MAX_SLUG_BASE_LENGTH,
  SLUG_PATTERN,
  slugCandidate,
  slugify,
} from "./slug";

describe("slugify", () => {
  it.each([
    ["First practice", "first-practice"],
    ["  Smile   Street  ", "smile-street"],
    ["Clinique Dentaire Élysée", "clinique-dentaire-elysee"],
    ["Dr. Ben Ali & Partners", "dr-ben-ali-partners"],
    ["Cabinet n°3", "cabinet-n-3"],
    ["ÄÖÜ ñ ç", "aou-n-c"],
    ["--Already-Hyphenated--", "already-hyphenated"],
  ])("turns %j into %j", (name, slug) => {
    expect(slugify(name)).toBe(slug);
    expect(slug).toMatch(SLUG_PATTERN);
  });

  it("falls back for a name with no letter or digit", () => {
    expect(slugify("عيادة")).toBe(FALLBACK_SLUG);
    expect(slugify("!!!")).toBe(FALLBACK_SLUG);
  });

  it("cuts long names without leaving a trailing hyphen", () => {
    const slug = slugify(`${"a".repeat(59)} bcd`);
    expect(slug.length).toBeLessThanOrEqual(MAX_SLUG_BASE_LENGTH);
    expect(slug).toMatch(SLUG_PATTERN);
    expect(slug).toBe("a".repeat(59));
  });
});

describe("slugCandidate", () => {
  it("is the base first, then numbered from 2", () => {
    expect([1, 2, 3].map((n) => slugCandidate("smile", n))).toEqual([
      "smile",
      "smile-2",
      "smile-3",
    ]);
  });
});
