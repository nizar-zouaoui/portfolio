/**
 * Authentication and authorisation of every auth API route: 401 for each
 * kind of bad token, and which default role passes protectRoute (any status
 * but 401/403) or gets 403.
 */
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import {
  fakeObjectId,
  invalidAuthorizationHeaders,
  payloadForRole,
} from "@nizar-repo/route-protection/testing";
import { actAs, app, BASE, request, useTestDatabase } from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const { GOD, DOCTOR, USER } = DEFAULT_ROLES_NAMES;
const EVERYONE = [GOD, DOCTOR, USER];
const ADMIN = [GOD];

type Method = "get" | "post" | "patch" | "delete";
const id = fakeObjectId();

// [method, path, roles allowed]
const routes: [Method, string, string[]][] = [
  ["post", "/auth/logout-all", EVERYONE],
  ["post", "/auth/email/resend", EVERYONE],
  ["delete", "/users/me/pending-email", EVERYONE],
  ["get", "/users/me", EVERYONE],
  ["patch", "/users/me", EVERYONE],
  ["get", "/users", ADMIN],
  ["post", "/users", ADMIN],
  ["get", `/users/${id}`, ADMIN],
  ["patch", `/users/${id}`, ADMIN],
  ["delete", `/users/${id}`, ADMIN],
  // The practices API's service token only (practiceMembership.int.test.ts).
  ["post", `/users/${id}/practice-membership`, []],
  // The notifications API's service token only (contact.int.test.ts).
  ["get", `/users/${id}/contact`, []],
  // The medical-histories API's service token only (emailConfirmation.int.test.ts).
  ["get", `/users/${id}/email-confirmation`, []],
  ["get", "/roles", ADMIN],
  ["post", "/roles", ADMIN],
  ["post", "/roles/assign-role", ADMIN],
  ["get", `/roles/${id}`, ADMIN],
  ["patch", `/roles/${id}`, ADMIN],
  ["delete", `/roles/${id}`, ADMIN],
];

const badHeaders = invalidAuthorizationHeaders(
  payloadForRole({ name: GOD, accessResources: [] })
);

describe.each(routes)("%s %s", (method, path, allowed) => {
  it.each(badHeaders)("answers 401 JSON to %s", async (_case, header) => {
    let call = request(app)[method](`${BASE}${path}`);
    if (header) call = call.set("Authorization", header);

    const response = await call;

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      message: expect.any(String),
      timestamp: expect.any(String),
    });
  });

  it.each(EVERYONE)("lets %s through or answers 403", async (roleName) => {
    const { auth } = await actAs(roleName);

    const response = await request(app)
      [method](`${BASE}${path}`)
      .set("Authorization", auth)
      .send({});

    if (allowed.includes(roleName)) {
      expect([401, 403]).not.toContain(response.status);
    } else {
      expect(response.status).toBe(403);
    }
  });
});

describe("public routes", () => {
  it.each(["/auth/classic/login", "/auth/classic/sign-up"])(
    "POST %s needs no token",
    async (path) => {
      const response = await request(app).post(`${BASE}${path}`).send({});

      expect(response.status).toBe(422);
    }
  );

  it("POST /auth/refresh needs no access token: the refresh token is the credential", async () => {
    const response = await request(app).post(`${BASE}/auth/refresh`).send({});

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Session expired. Please sign in again.");
  });

  it("POST /auth/email/confirm needs no token: the link's token is the credential", async () => {
    const response = await request(app).post(`${BASE}/auth/email/confirm`).send({});

    expect(response.status).toBe(400);
  });

  it("POST /auth/password/forgot and /auth/password/reset need no token", async () => {
    const forgot = await request(app).post(`${BASE}/auth/password/forgot`).send({ email: "nobody@example.test" });
    const reset = await request(app)
      .post(`${BASE}/auth/password/reset`)
      .send({ token: "A".repeat(43), password: "New-pass1!" });

    expect(forgot.status).toBe(202);
    expect(reset.status).toBe(400);
  });

  it("POST /auth/logout needs no access token (it works after the access token expired)", async () => {
    const response = await request(app).post(`${BASE}/auth/logout`).send({});

    expect(response.status).toBe(204);
  });
});
