import Role from "models/roles";
import {
  app,
  BASE,
  browserPassword,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

// No default roles: sign-up cannot find the USER role, a real server fault.
useTestDatabase({ seedRoles: false });

describe("server errors", () => {
  it("answers 500 JSON without internal details", async () => {
    expect(await Role.countDocuments()).toBe(0);
    const id = unique();

    const response = await request(app)
      .post(`${BASE}/auth/classic/sign-up`)
      .send({
        email: `x-${id}@example.test`,
        username: `x-${id}`,
        password: browserPassword("x"),
      });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      message: "Internal Server Error",
      timestamp: expect.any(String),
    });
  });
});
