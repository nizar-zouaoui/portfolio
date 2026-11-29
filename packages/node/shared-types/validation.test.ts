import { describe, expect, it } from "vitest";

import { escapeRegex, validatePaginationQuery } from "./validation";

const errorPaths = (query: Record<string, unknown>, allowedSortFields?: string[]) =>
  validatePaginationQuery(query, { allowedSortFields }).errors.map(
    (error) => error.path
  );

describe("validatePaginationQuery", () => {
  it("fills in the default page and limit", () => {
    const result = validatePaginationQuery({});

    expect(result.isValid).toBe(true);
    expect(result.data).toEqual({ page: 1, limit: 10 });
  });

  it("converts page and limit from query strings", () => {
    const result = validatePaginationQuery({ page: "3", limit: "25" });

    expect(result.data).toEqual({ page: 3, limit: 25 });
  });

  it("accepts the bounds", () => {
    expect(validatePaginationQuery({ limit: 1, page: 1 }).isValid).toBe(true);
    expect(validatePaginationQuery({ limit: 100, page: 10000 }).isValid).toBe(true);
  });

  it("rejects a limit above the maximum", () => {
    const result = validatePaginationQuery({ limit: 101 });

    expect(result.isValid).toBe(false);
    expect(result.data).toBeUndefined();
    expect(result.errors).toEqual([
      {
        type: "field",
        location: "query",
        path: "limit",
        value: 101,
        msg: "limit cannot exceed 100",
      },
    ]);
  });

  it.each([
    ["limit 0", { limit: "0" }, "limit"],
    ["a negative limit", { limit: "-1" }, "limit"],
    ["a fractional limit", { limit: "2.5" }, "limit"],
    ["a non-numeric limit", { limit: "ten" }, "limit"],
    ["an empty limit", { limit: "" }, "limit"],
    ["a limit array", { limit: ["1", "2"] }, "limit"],
    ["page 0", { page: "0" }, "page"],
    ["a negative page", { page: "-3" }, "page"],
    ["a page beyond 10000", { page: "10001" }, "page"],
    ["an unknown sort direction", { "sort-direction": "up" }, "sort-direction"],
    ["an empty sort field", { "sort-field": "" }, "sort-field"],
    ["a sort field with an operator", { "sort-field": "$where" }, "sort-field"],
    ["a sort field object", { "sort-field": { $gt: "" } }, "sort-field"],
    ["a keyword object", { keyword: { $ne: "" } }, "keyword"],
    ["a keyword over 100 characters", { keyword: "k".repeat(101) }, "keyword"],
  ])("rejects %s", (_case, query, path) => {
    expect(errorPaths(query)).toEqual([path]);
  });

  it("reports every invalid parameter at once", () => {
    expect(errorPaths({ limit: "0", page: "0", "sort-direction": "x" })).toEqual([
      "limit",
      "page",
      "sort-direction",
    ]);
  });

  it("accepts only the allowed sort fields when a list is given", () => {
    expect(errorPaths({ "sort-field": "fullName" }, ["fullName"])).toEqual([]);
    expect(errorPaths({ "sort-field": "password" }, ["fullName"])).toEqual([
      "sort-field",
    ]);
  });

  it("keeps a valid sort field and direction", () => {
    const result = validatePaginationQuery(
      { "sort-field": "name", "sort-direction": "asc" },
      { allowedSortFields: ["name"] }
    );

    expect(result.data).toMatchObject({ "sort-field": "name", "sort-direction": "asc" });
  });

  it("trims the keyword and drops a blank one", () => {
    expect(validatePaginationQuery({ keyword: "  Ben  " }).data?.keyword).toBe("Ben");
    expect(validatePaginationQuery({ keyword: "   " }).data).not.toHaveProperty(
      "keyword"
    );
  });

  it("keeps apostrophes and other characters in the keyword", () => {
    expect(validatePaginationQuery({ keyword: "O'Neil <b>" }).data?.keyword).toBe(
      "O'Neil <b>"
    );
  });
});

describe("escapeRegex", () => {
  it.each([".*", "(", "a+b", "[x]", "^$", "a|b", "\\d", "{2}", "?", "/", "-"])(
    "makes %s match only itself",
    (text) => {
      const pattern = new RegExp(escapeRegex(text));

      expect(pattern.test(text)).toBe(true);
      expect(pattern.test("unrelated")).toBe(false);
    }
  );

  it("leaves letters, digits and spaces alone", () => {
    expect(escapeRegex("Ben Salah 22")).toBe("Ben Salah 22");
  });
});
