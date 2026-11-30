import { describe, expect, it } from "vitest";

import {
  loginHref,
  returnPathFrom,
  safeReturnPath,
  signUpHref,
  withReturnPath,
} from "./returnPath";

describe("safeReturnPath", () => {
  it.each([
    ["/book?doctor=amira&act=a1&at=2026-12-01T08:00:00.000Z", "/book?doctor=amira&act=a1&at=2026-12-01T08:00:00.000Z"],
    ["/appointments", "/appointments"],
    ["/doctors/amira-ben-salah#booking", "/doctors/amira-ben-salah#booking"],
    ["/", "/"],
  ])("keeps the same-site path %s", (value, expected) => {
    expect(safeReturnPath(value)).toBe(expected);
  });

  it.each([
    ["another origin", "https://evil.example/book"],
    ["a protocol-relative address", "//evil.example/book"],
    ["a backslash trick", "/\\evil.example"],
    ["a backslash further on", "/book\\..\\x"],
    ["a javascript: address", "javascript:alert(1)"],
    ["a relative path", "book"],
    ["a tab inside", "/\t/evil.example"],
    ["a line break", "/book\nx"],
    ["a space", "/ /evil.example"],
    ["the login page (a loop)", "/login?next=/book"],
    ["the sign-up page (a loop)", "/sign-up"],
    ["an empty text", ""],
    ["too long", `/${"a".repeat(2000)}`],
    ["not a text", 42],
    ["undefined", undefined],
  ])("refuses %s", (_case, value) => {
    expect(safeReturnPath(value)).toBeNull();
  });
});

describe("returnPathFrom", () => {
  it("reads one next parameter from a query or from page search params", () => {
    expect(returnPathFrom(new URLSearchParams("next=%2Fappointments"))).toBe("/appointments");
    expect(returnPathFrom({ next: "/profile" })).toBe("/profile");
  });

  it("refuses a repeated or missing parameter", () => {
    expect(returnPathFrom(new URLSearchParams("next=/a&next=/b"))).toBeNull();
    expect(returnPathFrom({ next: ["/a", "/b"] })).toBeNull();
    expect(returnPathFrom({})).toBeNull();
  });
});

describe("withReturnPath, loginHref, signUpHref", () => {
  it("attach a valid path, encoded", () => {
    expect(loginHref("/book?doctor=a&act=b")).toBe("/login?next=%2Fbook%3Fdoctor%3Da%26act%3Db");
    expect(signUpHref("/appointments")).toBe("/sign-up?next=%2Fappointments");
    expect(withReturnPath("/profile?x=1", "/book")).toBe("/profile?x=1&next=%2Fbook");
  });

  it("leave an invalid path out", () => {
    expect(loginHref("https://evil.example")).toBe("/login");
    expect(signUpHref(null)).toBe("/sign-up");
  });
});
