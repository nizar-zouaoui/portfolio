import { AuthApiError } from "services/authApi";
import { describe, expect, it } from "vitest";

import { errorCode, recipientOf } from "./index";

describe("recipientOf", () => {
  it("addresses the full name, or the username without one", () => {
    expect(recipientOf({ email: "a@example.test", username: "amira", fullName: "Amira Ben Salah" })).toEqual({
      name: "Amira Ben Salah",
      address: "a@example.test",
    });
    expect(recipientOf({ email: "a@example.test", username: "amira" })).toEqual({
      name: "amira",
      address: "a@example.test",
    });
  });

  it("makes the name one line, so it can never add a header or a recipient", () => {
    expect(
      recipientOf({ email: "a@example.test", username: "x", fullName: "A\r\nBcc: b@example.test\r\n" })
    ).toEqual({ name: "A Bcc: b@example.test", address: "a@example.test" });
  });

  it.each(["", "no-at-sign", "a b@example.test", "a@b@example.test", "a@example.test\r\nBcc: b@example.test"])(
    "refuses the address %j",
    (email) => {
      expect(recipientOf({ email, username: "x" })).toBeUndefined();
    }
  );
});

describe("errorCode", () => {
  it("keeps the codes, never the message or the server's reply", () => {
    const error = Object.assign(new Error("Connection refused to secret-host"), {
      code: "ESOCKET",
      originalCode: "ECONNREFUSED",
      response: "550 user@example.test unknown",
      responseCode: 550,
    });

    expect(errorCode("SMTP", error)).toBe("SMTP ESOCKET ECONNREFUSED 550");
  });

  it("names the auth API's status", () => {
    expect(errorCode("AUTH_API", new AuthApiError(503, "x"))).toBe("AUTH_API 503");
  });

  it("falls back to ERROR without a code", () => {
    expect(errorCode("SMTP", new Error("x"))).toBe("SMTP ERROR");
    expect(errorCode("SMTP", undefined)).toBe("SMTP ERROR");
  });

  it("drops anything but letters, digits and . _ - from a code", () => {
    expect(errorCode("SMTP", { code: "E<x>\r\nY" })).toBe("SMTP ExY");
  });
});
