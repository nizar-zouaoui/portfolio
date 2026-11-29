import { describe, expect, it } from "vitest";

import { safeGetValueByPath, safeRenderContent } from "./safeDataAccess";

describe("safeGetValueByPath", () => {
  const obj = { a: { b: { c: 1 } }, list: [{ x: "first" }], name: "Ann" };

  it("reads a top-level property", () => {
    expect(safeGetValueByPath(obj, "name")).toBe("Ann");
  });

  it("reads a nested property by dotted path", () => {
    expect(safeGetValueByPath(obj, "a.b.c")).toBe(1);
  });

  it("reads through an array index", () => {
    expect(safeGetValueByPath(obj, "list[0].x")).toBe("first");
  });

  it("returns undefined for a missing path", () => {
    expect(safeGetValueByPath(obj, "a.z.c")).toBeUndefined();
  });

  it("returns undefined for a missing object, a non-object or an empty path", () => {
    expect(safeGetValueByPath(null, "a")).toBeUndefined();
    expect(safeGetValueByPath("text", "a")).toBeUndefined();
    expect(safeGetValueByPath(obj, "")).toBeUndefined();
  });

  it.each(["__proto__", "constructor", "prototype", "a.__proto__.x", "__x__"])(
    "refuses the dangerous key %s",
    (path) => {
      expect(safeGetValueByPath(obj, path)).toBeUndefined();
    }
  );

  it("does not read inherited properties", () => {
    expect(safeGetValueByPath({}, "toString")).toBeUndefined();
  });
});

describe("safeRenderContent", () => {
  it("returns an empty string for null and undefined", () => {
    expect(safeRenderContent(null)).toBe("");
    expect(safeRenderContent(undefined)).toBe("");
  });

  it("returns a string unchanged, because React escapes it when rendering", () => {
    expect(safeRenderContent("O'Brien")).toBe("O'Brien");
    expect(safeRenderContent("A & B <c> \"d\"")).toBe("A & B <c> \"d\"");
  });

  it("converts numbers and booleans to text", () => {
    expect(safeRenderContent(12.5)).toBe("12.5");
    expect(safeRenderContent(false)).toBe("false");
  });

  it("serialises an object as JSON", () => {
    expect(safeRenderContent({ a: 1 })).toBe('{"a":1}');
  });

  it("does not throw on a circular object", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(safeRenderContent(circular)).toBe("[Object]");
  });
});
