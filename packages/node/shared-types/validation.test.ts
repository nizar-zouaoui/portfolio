import { describe, expect, it } from "vitest";

import { validatePaginationQuery } from "./validation";

describe("validatePaginationQuery", () => {
  it("fills in the default page and limit", () => {
    const result = validatePaginationQuery({});

    expect(result.isValid).toBe(true);
    expect(result.data).toMatchObject({ page: 1, limit: 10 });
  });

  it("rejects a limit above the maximum", () => {
    const result = validatePaginationQuery({ limit: 101 });

    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual(["Limit cannot exceed 100"]);
  });
});
