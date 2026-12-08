import { AuthApiError } from "services/authApi";
import { describe, expect, it } from "vitest";

import { addressFor, errorCode, recipientOf, SKIP_CODES } from "./index";

const contact = (fields: { email: string; username: string; fullName?: string }) => ({
  ...fields,
  emailConfirmed: true,
});

describe("recipientOf", () => {
  it("addresses the full name, or the username without one", () => {
    expect(recipientOf(contact({ email: "a@example.test", username: "amira", fullName: "Amira Ben Salah" }))).toEqual({
      name: "Amira Ben Salah",
      address: "a@example.test",
    });
    expect(recipientOf(contact({ email: "a@example.test", username: "amira" }))).toEqual({
      name: "amira",
      address: "a@example.test",
    });
  });

  it("makes the name one line, so it can never add a header or a recipient", () => {
    expect(
      recipientOf(contact({ email: "a@example.test", username: "x", fullName: "A\r\nBcc: b@example.test\r\n" }))
    ).toEqual({ name: "A Bcc: b@example.test", address: "a@example.test" });
  });

  it.each(["", "no-at-sign", "a b@example.test", "a@b@example.test", "a@example.test\r\nBcc: b@example.test"])(
    "refuses the address %j",
    (email) => {
      expect(recipientOf(contact({ email, username: "x" }))).toBeUndefined();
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

describe("addressFor (who may be mailed, C57)", () => {
  const base = { email: "current@example.test", username: "x" };

  it("confirmed: the account's address only once it is confirmed", () => {
    expect(addressFor("confirmed", { ...base, emailConfirmed: true })).toEqual({
      ok: true,
      email: "current@example.test",
    });
    expect(addressFor("confirmed", { ...base, emailConfirmed: false })).toEqual({
      ok: false,
      code: SKIP_CODES.ADDRESS_NOT_CONFIRMED,
    });
  });

  it("confirmed: anything but an explicit true is unconfirmed", () => {
    for (const value of [undefined, "true", 1, null]) {
      // Reflect.apply takes untyped arguments: the contact comes from another API's JSON.
      const answer: unknown = Reflect.apply(addressFor, undefined, [
        "confirmed",
        { ...base, emailConfirmed: value },
      ]);
      expect(answer).toMatchObject({ ok: false });
    }
  });

  it("confirmed: never the pending address", () => {
    expect(
      addressFor("confirmed", { ...base, emailConfirmed: true, pendingEmail: "new@example.test" })
    ).toEqual({ ok: true, email: "current@example.test" });
  });

  it("any: the account's address, confirmed or not", () => {
    expect(addressFor("any", { ...base, emailConfirmed: false })).toEqual({
      ok: true,
      email: "current@example.test",
    });
  });

  it("pending: the pending address only, skipped without one", () => {
    expect(
      addressFor("pending", { ...base, emailConfirmed: true, pendingEmail: "new@example.test" })
    ).toEqual({ ok: true, email: "new@example.test" });
    expect(addressFor("pending", { ...base, emailConfirmed: true })).toEqual({
      ok: false,
      code: SKIP_CODES.NO_PENDING_ADDRESS,
    });
    expect(addressFor("pending", { ...base, emailConfirmed: true, pendingEmail: "" }).ok).toBe(false);
  });
});
