import createHttpError from "http-errors";
import { describe, expect, it } from "vitest";

import {
  createSecureErrorResponse,
  getErrorStatus,
  sanitizeErrorMessage,
  toErrorResponse,
} from "./secureErrorHandling";

describe("sanitizeErrorMessage", () => {
  it("removes file paths", () => {
    expect(sanitizeErrorMessage("failed at /srv/app/src/db.ts line 3")).toBe(
      "failed at [PATH_REMOVED] line 3"
    );
  });

  it.each([
    ["password=hunter2", "password=[REDACTED]"],
    ["token: abc.def", "token=[REDACTED]"],
    ["key=s3cr3t", "key=[REDACTED]"],
    ["PASSWORD: x", "password=[REDACTED]"],
  ])("redacts %s", (input, output) => {
    expect(sanitizeErrorMessage(input)).toBe(output);
  });

  it("leaves an ordinary message alone", () => {
    expect(sanitizeErrorMessage("Patient not found")).toBe("Patient not found");
  });
});

describe("getErrorStatus", () => {
  it.each([
    [createHttpError(404), 404],
    [Object.assign(new Error(), { statusCode: 409 }), 409],
    [Object.assign(new Error(), { status: 200 }), 500],
    [Object.assign(new Error(), { status: "404" }), 500],
    [Object.assign(new Error(), { name: "ValidationError" }), 422],
    [Object.assign(new Error(), { name: "CastError" }), 400],
    [new Error(), 500],
    [undefined, 500],
  ])("maps %o to %i", (error, status) => {
    expect(getErrorStatus(error)).toBe(status);
  });
});

describe("createSecureErrorResponse", () => {
  it("has message and timestamp, and no stack or code even in development", () => {
    const error = Object.assign(createHttpError(400, "Bad"), { code: "E_BAD" });

    const response = createSecureErrorResponse(error);

    expect(Object.keys(response).sort()).toEqual(["message", "timestamp"]);
  });

  it("drops fields from a 5xx", () => {
    const error = Object.assign(new Error("x"), { fields: [] });

    expect(createSecureErrorResponse(error, 500)).not.toHaveProperty("fields");
  });
});

describe("toErrorResponse", () => {
  it("accepts a non-error value", () => {
    expect(toErrorResponse("boom")).toMatchObject({
      status: 500,
      body: { message: "Internal Server Error" },
    });
  });

  it("uses a default message for an error without one", () => {
    expect(toErrorResponse(createHttpError(400, "")).body.message).toBe(
      "An error occurred"
    );
  });
});
