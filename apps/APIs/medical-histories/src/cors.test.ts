// Through the real app and the cors middleware, without a database: the
// route answers 401 (no token) before anything reads the database.
// CORS_ORIGINS is set by src/test/setup.ts.
import app from "app";
import request from "supertest";
import { describe, expect, it } from "vitest";

const URL_PATH = "/api/v1/medical-histories/acts";
const ALLOWED = "https://clinic.example.test";

describe("CORS allow-list", () => {
  it("answers an allowed origin with its origin and credentials", async () => {
    const response = await request(app).get(URL_PATH).set("Origin", ALLOWED);

    expect(response.status).toBe(401);
    expect(response.headers["access-control-allow-origin"]).toBe(ALLOWED);
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
    expect(response.headers.vary).toMatch(/Origin/);
  });

  it("sends no CORS header to another origin, and still answers the request", async () => {
    const response = await request(app)
      .get(URL_PATH)
      .set("Origin", "https://evil.example.test");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      message: "Authorization header is required",
      timestamp: expect.any(String),
    });
    for (const header of Object.keys(response.headers))
      expect(header).not.toMatch(/^access-control-/);
  });

  it("works as before for a request without Origin", async () => {
    const response = await request(app).get(URL_PATH);

    expect(response.status).toBe(401);
    for (const header of Object.keys(response.headers))
      expect(header).not.toMatch(/^access-control-/);
  });

  it("answers the preflight of an allowed origin", async () => {
    const response = await request(app)
      .options(URL_PATH)
      .set("Origin", ALLOWED)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "authorization,content-type");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(ALLOWED);
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
    expect(response.headers["access-control-allow-methods"]).toMatch(/POST/);
    expect(response.headers["access-control-allow-headers"]).toBe(
      "authorization,content-type"
    );
  });

  it("does not answer the preflight of another origin with CORS headers", async () => {
    const response = await request(app)
      .options(URL_PATH)
      .set("Origin", "https://evil.example.test")
      .set("Access-Control-Request-Method", "POST");

    // Express answers OPTIONS for a known path itself (200, Allow header).
    expect(response.status).toBe(200);
    for (const header of Object.keys(response.headers))
      expect(header).not.toMatch(/^access-control-/);
  });
});
