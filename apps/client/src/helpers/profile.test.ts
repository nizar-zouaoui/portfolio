import { describe, expect, it } from "vitest";

import { isProfileComplete, profileFieldError, toProfile, toProfileBody } from "./profile";

const NOW = new Date("2026-11-30T12:00:00Z");

describe("the profile helpers", () => {
  it("keep only the profile's fields", () => {
    expect(
      toProfile({
        email: "ann@example.com",
        username: "ann",
        fullName: "Ann Lee",
        birthDate: "1990-04-17",
        phoneNumber: "+216 71",
        role: { name: "GOD" },
        practiceId: "p1",
        auths: [],
        emailConfirmedAt: "2026-11-30T10:00:00.000Z",
        pendingEmail: "new@example.com",
      })
    ).toEqual({
      email: "ann@example.com",
      username: "ann",
      emailConfirmed: true,
      pendingEmail: "new@example.com",
      fullName: "Ann Lee",
      birthDate: "1990-04-17",
      phoneNumber: "+216 71",
    });
  });

  it("know when a profile is complete enough to book", () => {
    expect(isProfileComplete({ fullName: "Ann Lee", birthDate: "1990-04-17", phoneNumber: "123" })).toBe(true);
    expect(isProfileComplete({ fullName: "Ann Lee", birthDate: "1990-04-17" })).toBe(false);
    expect(isProfileComplete(null)).toBe(false);
  });

  it("check the fields as the API does", () => {
    expect(profileFieldError("fullName", "A", { now: NOW })).toMatch(/2 to 100/);
    expect(profileFieldError("fullName", "R2-D2", { now: NOW })).toMatch(/letters/);
    expect(profileFieldError("fullName", " Ann   Lee ", { now: NOW })).toBeNull();
    expect(profileFieldError("birthDate", "2001-02-29", { now: NOW })).toMatch(/real date/);
    expect(profileFieldError("birthDate", "1899-12-31", { now: NOW })).toMatch(/1900/);
    expect(profileFieldError("birthDate", "2026-11-30", { now: NOW })).toMatch(/past/);
    expect(profileFieldError("birthDate", "2026-11-29", { now: NOW })).toBeNull();
    expect(profileFieldError("phoneNumber", "call me", { now: NOW })).toMatch(/digits/);
    expect(profileFieldError("phoneNumber", "", { now: NOW })).toBeNull();
    expect(profileFieldError("phoneNumber", "", { required: true, now: NOW })).toMatch(/required/);
  });

  it("trims what is sent", () => {
    expect(toProfileBody({ fullName: "  Ann   Lee ", birthDate: " 1990-04-17", phoneNumber: " 1 2 3 " })).toEqual({
      fullName: "Ann Lee",
      birthDate: "1990-04-17",
      phoneNumber: "1 2 3",
    });
  });
});
