import { describe, expect, it } from "vitest";

import { corsOptionsFor } from "./cors";

/** What the origin callback decides for one request origin. */
const decide = (allowed: string[], requestOrigin: string | undefined) => {
  const { origin } = corsOptionsFor(allowed);
  let decision: { error: Error | null; allow?: string | false } | undefined;
  origin(requestOrigin, (error, allow) => {
    decision = { error, allow };
  });
  return decision;
};

// The list itself (CORS_ORIGINS, BASE_URL) is tested with allowedOrigins in
// route-protection (auth-types has no test runner).
describe("corsOptionsFor", () => {
  const allowed = ["https://localhost:3000", "https://localhost:3443"];

  it("allows credentials, for the listed origins only", () => {
    expect(corsOptionsFor(allowed).credentials).toBe(true);
  });

  it("reflects an allowed origin", () => {
    expect(decide(allowed, "https://localhost:3443")).toEqual({
      error: null,
      allow: "https://localhost:3443",
    });
  });

  it("answers no CORS for any other origin, without an error", () => {
    for (const origin of [
      "https://evil.example.test",
      "http://localhost:3000",
      "https://localhost:3000.evil.example.test",
      "https://localhost:30000",
      "null",
    ])
      expect(decide(allowed, origin)).toEqual({ error: null, allow: false });
  });

  it("answers no CORS, without an error, for a request without Origin", () => {
    expect(decide(allowed, undefined)).toEqual({ error: null, allow: false });
  });

  it("matches the Origin header exactly (browsers send it normalised)", () => {
    expect(decide(allowed, "https://LOCALHOST:3000")).toEqual({ error: null, allow: false });
    expect(decide(allowed, "https://localhost:3000/")).toEqual({ error: null, allow: false });
  });

  it("refuses an empty list or '*' when it is built", () => {
    expect(() => corsOptionsFor([])).toThrow();
    expect(() => corsOptionsFor(["*"])).toThrow();
  });
});
