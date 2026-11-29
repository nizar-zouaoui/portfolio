import { describe, expect, it } from "vitest";

import {
  allowedCorsOrigins,
  corsOptionsFromEnv,
  DEFAULT_CORS_ORIGIN,
  toOrigin,
} from "./cors";

/** What the origin callback decides for one request origin. */
const decide = (env: NodeJS.ProcessEnv, requestOrigin: string | undefined) => {
  const { origin } = corsOptionsFromEnv(env);
  let decision: { error: Error | null; allow?: string | false } | undefined;
  origin(requestOrigin, (error, allow) => {
    decision = { error, allow };
  });
  return decision;
};

describe("allowedCorsOrigins", () => {
  it("defaults to https://localhost:3000 when neither CORS_ORIGINS nor BASE_URL is set", () => {
    expect(allowedCorsOrigins({})).toEqual([DEFAULT_CORS_ORIGIN]);
    expect(DEFAULT_CORS_ORIGIN).toBe("https://localhost:3000");
  });

  it("defaults to the origin of BASE_URL", () => {
    expect(allowedCorsOrigins({ BASE_URL: "https://clinic.example.test/" })).toEqual([
      "https://clinic.example.test",
    ]);
    expect(
      allowedCorsOrigins({ BASE_URL: "https://localhost:3000/some/path?x=1" })
    ).toEqual(["https://localhost:3000"]);
  });

  it("treats an empty or blank CORS_ORIGINS as unset", () => {
    expect(allowedCorsOrigins({ CORS_ORIGINS: "", BASE_URL: "https://a.test" })).toEqual([
      "https://a.test",
    ]);
    expect(allowedCorsOrigins({ CORS_ORIGINS: " , " })).toEqual([DEFAULT_CORS_ORIGIN]);
  });

  it("reads a comma-separated list, trimmed, normalised and without duplicates", () => {
    expect(
      allowedCorsOrigins({
        CORS_ORIGINS:
          " https://localhost:3000 ,https://localhost:3443/, HTTPS://Clinic.Example.test:443,https://localhost:3000",
        BASE_URL: "https://ignored.test",
      })
    ).toEqual([
      "https://localhost:3000",
      "https://localhost:3443",
      "https://clinic.example.test",
    ]);
  });

  it("refuses '*' because the APIs allow credentials", () => {
    expect(() => allowedCorsOrigins({ CORS_ORIGINS: "*" })).toThrow(/not allowed/);
  });

  it("refuses an entry that is not an http(s) origin, naming the variable", () => {
    expect(() => allowedCorsOrigins({ CORS_ORIGINS: "localhost:3000" })).toThrow(
      /CORS_ORIGINS/
    );
    expect(() => allowedCorsOrigins({ CORS_ORIGINS: "not an origin" })).toThrow(
      /CORS_ORIGINS: "not an origin"/
    );
    expect(() => allowedCorsOrigins({ BASE_URL: "nope" })).toThrow(/BASE_URL/);
    expect(() => toOrigin("ftp://files.example.test")).toThrow(/https:\/\/ or http:\/\//);
  });
});

describe("corsOptionsFromEnv", () => {
  const env = { CORS_ORIGINS: "https://localhost:3000,https://localhost:3443" };

  it("allows credentials", () => {
    expect(corsOptionsFromEnv(env).credentials).toBe(true);
  });

  it("reflects an allowed origin", () => {
    expect(decide(env, "https://localhost:3443")).toEqual({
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
      expect(decide(env, origin)).toEqual({ error: null, allow: false });
  });

  it("answers no CORS, without an error, for a request without Origin", () => {
    expect(decide(env, undefined)).toEqual({ error: null, allow: false });
  });

  it("matches the Origin header exactly (browsers send it normalised)", () => {
    expect(decide(env, "https://LOCALHOST:3000")).toEqual({ error: null, allow: false });
    expect(decide(env, "https://localhost:3000/")).toEqual({ error: null, allow: false });
  });

  it("fails when it is built, not on a request, for an invalid list", () => {
    expect(() => corsOptionsFromEnv({ CORS_ORIGINS: "*" })).toThrow();
  });
});
