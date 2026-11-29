import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { actAs, app, BASE, request, useTestDatabase } from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const expectJsonError = (
  response: { headers: Record<string, string>; body: unknown },
  message?: string
) => {
  expect(response.headers["content-type"]).toMatch(/application\/json/);
  expect(response.body).toEqual({
    message: message ?? expect.any(String),
    timestamp: expect.any(String),
  });
};

describe("errors are JSON", () => {
  it("answers 404 JSON for an unknown path under the base URL", async () => {
    const response = await request(app).get(`${BASE}/no-such-route`);

    expect(response.status).toBe(404);
    expectJsonError(response, "Route not found");
  });

  it("answers 404 JSON for an unknown method on a known path", async () => {
    const response = await request(app).put(`${BASE}/users/me`);

    expect(response.status).toBe(404);
    expectJsonError(response, "Route not found");
  });

  it("answers 404 JSON for a path outside the base URL", async () => {
    const response = await request(app).get("/elsewhere");

    expect(response.status).toBe(404);
    expectJsonError(response, "Route not found");
  });

  it("answers 400 JSON for a malformed JSON body", async () => {
    const response = await request(app)
      .post(`${BASE}/auth/classic/login`)
      .set("Content-Type", "application/json")
      .send('{"email": ');

    expect(response.status).toBe(400);
    expectJsonError(response, "Malformed JSON body");
  });

  it("answers 401 JSON when protectRoute finds no token", async () => {
    const response = await request(app).get(`${BASE}/users`);

    expect(response.status).toBe(401);
    expectJsonError(response, "Authorization header is required");
  });

  it("answers 403 JSON when protectRoute finds no privilege", async () => {
    const { auth } = await actAs(DEFAULT_ROLES_NAMES.USER);

    const response = await request(app)
      .get(`${BASE}/users`)
      .set("Authorization", auth);

    expect(response.status).toBe(403);
    expectJsonError(response, "Insufficient permissions for this resource");
  });

  it("answers 422 with the failing fields named", async () => {
    const response = await request(app)
      .post(`${BASE}/auth/classic/login`)
      .send({ email: "not-an-email", password: "x" });

    expect(response.status).toBe(422);
    expect(response.body.fields).toEqual([
      expect.objectContaining({ path: "email", msg: "Invalid email" }),
    ]);
  });
});
