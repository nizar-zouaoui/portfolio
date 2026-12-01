import { describe, expect, it } from "vitest";

import { APP_NAME } from "./brand";

describe("brand", () => {
  it("names the product", () => {
    expect(APP_NAME).toBe("Dentini");
  });
});
