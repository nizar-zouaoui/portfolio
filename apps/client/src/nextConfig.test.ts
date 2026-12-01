// @vitest-environment node
import { describe, expect, it } from "vitest";

describe("next.config.js", () => {
  it("sends Referrer-Policy: no-referrer for the email confirmation page", async () => {
    const config = (await import("../next.config.js")).default as {
      headers: () => Promise<{ source: string; headers: { key: string; value: string }[] }[]>;
    };

    const rules = await config.headers();

    expect(rules).toContainEqual({
      source: "/confirm-email",
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    });
  });
});
