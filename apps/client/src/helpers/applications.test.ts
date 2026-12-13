import { afterEach, describe, expect, it, vi } from "vitest";

import {
  clearDraft,
  DRAFT_KEY,
  errorMessage,
  readDraft,
  saveDraft,
  sendApplication,
} from "./applicationClient";
import {
  applicationFieldError,
  emptyApplication,
  PHONE_NUMBER_PATTERN,
  toApplicationBody,
  toApplicationInput,
} from "./applications";

afterEach(() => {
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

describe("toApplicationBody", () => {
  it("trims every value and leaves out empty optional address parts", () => {
    expect(
      toApplicationBody({
        practiceName: " Smile ",
        address: { street: " ", postalCode: " 1000 ", city: " Tunis ", country: "" },
        phoneNumber: " 71 000 000 ",
        licenceNumber: " L-1 ",
      })
    ).toEqual({
      practiceName: "Smile",
      address: { city: "Tunis", postalCode: "1000" },
      phoneNumber: "71 000 000",
      licenceNumber: "L-1",
    });
  });
});

describe("toApplicationInput", () => {
  it("fills missing parts with empty text", () => {
    expect(toApplicationInput({ practiceName: "Smile", address: { city: "Tunis" } })).toEqual({
      ...emptyApplication(),
      practiceName: "Smile",
      address: { street: "", postalCode: "", city: "Tunis", country: "" },
    });
    expect(toApplicationInput(null)).toEqual(emptyApplication());
  });
});

describe("PHONE_NUMBER_PATTERN", () => {
  it("is the practices API's rule", () => {
    for (const ok of ["+216 71 000 000", "(71) 000-000", "123"])
      expect(PHONE_NUMBER_PATTERN.test(ok)).toBe(true);
    for (const bad of ["12", "call me", "1".repeat(31)])
      expect(PHONE_NUMBER_PATTERN.test(bad)).toBe(false);
  });
});

describe("errorMessage", () => {
  it("uses the message and lists the fields", () => {
    expect(
      errorMessage({
        message: "Unprocessable Entity",
        fields: [{ path: "address.city", msg: "Invalid city" }],
      })
    ).toBe("Unprocessable Entity (address.city: Invalid city)");
  });

  it("falls back when there is no message", () => {
    expect(errorMessage(undefined)).toBe("Something went wrong");
  });
});

describe("sendApplication", () => {
  it("never throws: a network failure is a result", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }));

    await expect(sendApplication(toApplicationBody(emptyApplication()))).resolves.toEqual({
      ok: false,
      status: 0,
      message: "The application could not be sent: check your connection.",
    });
  });
});

describe("drafts", () => {
  it("are kept in this tab's session storage and cleared", () => {
    const draft = { values: emptyApplication(), message: "down" };
    saveDraft(draft);
    expect(JSON.parse(window.sessionStorage.getItem(DRAFT_KEY)!)).toEqual(draft);
    expect(readDraft()).toEqual(draft);
    clearDraft();
    expect(readDraft()).toBeNull();
  });

  it("ignores a damaged draft", () => {
    window.sessionStorage.setItem(DRAFT_KEY, "{not json");
    expect(readDraft()).toBeNull();
  });
});

describe("applicationFieldError", () => {
  it("names the form's field and its sentence for a path the API named", () => {
    expect(applicationFieldError("phoneNumber")).toEqual({
      name: "phoneNumber",
      message: "Enter a phone number: 3 to 30 digits, spaces and + ( ) - .",
    });
    expect(applicationFieldError("city")?.name).toBe("address.city");
    expect(applicationFieldError("address.city")?.message).toBe("City must not exceed 200 characters");
  });

  it("is null for a path the form does not hold", () => {
    expect(applicationFieldError("status")).toBeNull();
  });
});

describe("sendApplication field paths", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the paths of a 422", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ message: "Validation failed", fields: [{ path: "practiceName", msg: "x" }] }), {
            status: 422,
          })
      )
    );
    const result = await sendApplication({
      practiceName: "x",
      address: { city: "Tunis" },
      phoneNumber: "71",
      licenceNumber: "TN",
    });
    expect(result).toMatchObject({ ok: false, status: 422, fields: ["practiceName"] });
  });
});
