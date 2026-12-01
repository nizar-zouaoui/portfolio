// @vitest-environment node
import { describe, expect, it } from "vitest";

describe("next.config.js", () => {
  it.each(["/confirm-email", "/reset-password"])("sends Referrer-Policy: no-referrer for %s", async (source) => {
    const config = (await import("../next.config.js")).default as {
      headers: () => Promise<{ source: string; headers: { key: string; value: string }[] }[]>;
    };

    const rules = await config.headers();

    expect(rules).toContainEqual({
      source,
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    });
  });
});
