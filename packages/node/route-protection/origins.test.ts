// Tests of the site's origin allow-list (auth-types/security/origins), shared
// by the APIs' CORS headers, the APIs' CSRF check and the Next server. They
// live here because auth-types has no test runner.
import {
  allowedOrigins,
  DEFAULT_ALLOWED_ORIGIN,
  isAllowedOrigin,
  isSameOriginFetch,
  toOrigin,
} from "@nizar-repo/auth-types/security/origins";
import { describe, expect, it } from "vitest";

describe("allowedOrigins", () => {
  it("defaults to https://localhost:3000 when neither CORS_ORIGINS nor BASE_URL is set", () => {
    expect(allowedOrigins({})).toEqual([DEFAULT_ALLOWED_ORIGIN]);
    expect(DEFAULT_ALLOWED_ORIGIN).toBe("https://localhost:3000");
  });

  it("defaults to the origin of BASE_URL", () => {
    expect(allowedOrigins({ BASE_URL: "https://clinic.example.test/" })).toEqual([
      "https://clinic.example.test",
    ]);
    expect(allowedOrigins({ BASE_URL: "https://localhost:3000/some/path?x=1" })).toEqual([
      "https://localhost:3000",
    ]);
  });

  it("treats an empty or blank CORS_ORIGINS as unset", () => {
    expect(allowedOrigins({ CORS_ORIGINS: "", BASE_URL: "https://a.test" })).toEqual(["https://a.test"]);
    expect(allowedOrigins({ CORS_ORIGINS: " , " })).toEqual([DEFAULT_ALLOWED_ORIGIN]);
  });

  it("reads a comma-separated list, trimmed, normalised and without duplicates", () => {
    expect(
      allowedOrigins({
        CORS_ORIGINS:
          " https://localhost:3000 ,https://localhost:3443/, HTTPS://Clinic.Example.test:443,https://localhost:3000",
        BASE_URL: "https://ignored.test",
      })
    ).toEqual(["https://localhost:3000", "https://localhost:3443", "https://clinic.example.test"]);
  });

  it("refuses '*' because the APIs allow credentials", () => {
    expect(() => allowedOrigins({ CORS_ORIGINS: "*" })).toThrow(/not allowed/);
  });

  it("refuses an entry that is not an http(s) origin, naming the variable", () => {
    expect(() => allowedOrigins({ CORS_ORIGINS: "localhost:3000" })).toThrow(/CORS_ORIGINS/);
    expect(() => allowedOrigins({ CORS_ORIGINS: "not an origin" })).toThrow(
      /CORS_ORIGINS: "not an origin"/
    );
    expect(() => allowedOrigins({ BASE_URL: "nope" })).toThrow(/BASE_URL/);
    expect(() => toOrigin("ftp://files.example.test")).toThrow(/https:\/\/ or http:\/\//);
  });
});

describe("isAllowedOrigin and isSameOriginFetch", () => {
  const allowed = ["https://localhost:3000"];

  it("allows exactly the listed origins", () => {
    expect(isAllowedOrigin("https://localhost:3000", allowed)).toBe(true);
    for (const origin of [
      undefined,
      "",
      "null",
      "https://localhost:3000/",
      "https://LOCALHOST:3000",
      "http://localhost:3000",
      "https://localhost:3000, https://evil.example",
      ["https://localhost:3000"],
    ])
      expect(isAllowedOrigin(origin, allowed)).toBe(false);
  });

  it("accepts a missing Sec-Fetch-Site or same-origin, nothing else", () => {
    expect(isSameOriginFetch(undefined)).toBe(true);
    expect(isSameOriginFetch("same-origin")).toBe(true);
    for (const value of ["same-site", "cross-site", "none", "", "SAME-ORIGIN", ["same-origin"]])
      expect(isSameOriginFetch(value)).toBe(false);
  });
});
