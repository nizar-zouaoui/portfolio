import { describe, expect, it } from "vitest";

import {
  duplicateField,
  getDuplicateFieldsError,
  handleDuplicateFieldsError,
} from "./errors";

const duplicateKeyError = (keyValue: Record<string, unknown>) =>
  Object.assign(new Error("E11000 duplicate key error collection: x"), {
    name: "MongoServerError",
    code: 11000,
    keyPattern: Object.fromEntries(Object.keys(keyValue).map((key) => [key, 1])),
    keyValue,
  });

describe("handleDuplicateFieldsError", () => {
  it("turns a duplicate key error into a 400 naming the field", () => {
    const error = handleDuplicateFieldsError(
      duplicateKeyError({ email: "a@b.co" })
    ) as { status: number; message: string; fields: unknown[] };

    expect(error.status).toBe(400);
    expect(error.message).toBe("Duplicate keys");
    expect(error.fields).toEqual([duplicateField("email", "a@b.co")]);
  });

  it("names every field of a compound unique index", () => {
    const error = handleDuplicateFieldsError(
      duplicateKeyError({ fullName: "A", birthDate: "2000-01-01", phoneNumber: "1" })
    ) as { fields: { path: string }[] };

    expect(error.fields.map((field) => field.path)).toEqual([
      "fullName",
      "birthDate",
      "phoneNumber",
    ]);
  });

  it("leaves the hidden fields out of the answer", () => {
    const error = handleDuplicateFieldsError(
      duplicateKeyError({ practiceId: "0000000000000000000000a1", name: "Scaling" }),
      { hiddenFields: ["practiceId"] }
    ) as { fields: { path: string; value: unknown }[] };

    expect(error.fields).toEqual([duplicateField("name", "Scaling")]);
    expect(JSON.stringify(error)).not.toContain("0000000000000000000000a1");
  });

  it("answers a generic 400 for a bulk write error", () => {
    const bulk = Object.assign(new Error("E11000"), {
      name: "MongoBulkWriteError",
      code: 11000,
      writeErrors: [{ index: 0 }],
    });

    const error = handleDuplicateFieldsError(bulk) as { status: number; message: string };

    expect(error.status).toBe(400);
    expect(error.message).toBe("Duplicate keys, one or more elements are duplicated");
  });

  it("answers a generic 400 when the key pattern is unknown", () => {
    const error = handleDuplicateFieldsError(
      Object.assign(new Error("E11000"), { code: 11000 })
    ) as { status: number; message: string };

    expect(error.status).toBe(400);
    expect(error.message).toBe("Duplicate keys");
  });

  it.each([
    ["another Mongo error", Object.assign(new Error("x"), { code: 2 })],
    ["a plain error", new Error("x")],
    ["a non-error", "x"],
  ])("returns %s unchanged", (_case, error) => {
    expect(handleDuplicateFieldsError(error)).toBe(error);
  });
});

describe("duplicateField", () => {
  it("has the shape express-validator uses", () => {
    expect(duplicateField("name", "Scaling")).toEqual({
      type: "field",
      value: "Scaling",
      msg: "Please provide another value for name, because it's already in use and it's a unique prop!",
      path: "name",
      location: "body",
    });
  });
});

describe("getDuplicateFieldsError", () => {
  it("builds a 400 from field names and values", () => {
    const error = getDuplicateFieldsError(["email"], { keyValue: { email: "x" } });

    expect(error.status).toBe(400);
  });
});
