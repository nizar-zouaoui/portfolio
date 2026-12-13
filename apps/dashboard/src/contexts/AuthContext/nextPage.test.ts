import { describe, expect, it } from "vitest";

import { LOGIN_FAILED_MESSAGE, loginErrorText } from "./loginError";
import { safeNext } from "./nextPage";

describe("safeNext", () => {
  it("keeps a path inside the dashboard, with its query", () => {
    expect(safeNext("/patients?page=2")).toBe("/patients?page=2");
  });

  it.each([
    ["another site", "//evil.example"],
    ["a full address", "https://evil.example"],
    ["a backslash path", "/\\evil.example"],
    ["the sign-in itself", "/login?next=/patients"],
    ["nothing", null],
    ["an empty value", ""],
  ])("refuses %s", (_name, next) => {
    expect(safeNext(next)).toBeNull();
  });
});

describe("loginErrorText", () => {
  it("says the login did not work when the error carries no message", () => {
    expect(loginErrorText(new Error("bad"))).toBe(LOGIN_FAILED_MESSAGE);
  });
});
