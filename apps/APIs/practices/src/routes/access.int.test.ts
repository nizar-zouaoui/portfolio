/**
 * Authentication and authorisation of every practices API route, plus the
 * JSON shape of errors that do not come from a handler.
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { createServiceToken } from "@nizar-repo/route-protection";
import {
  bearer,
  fakeObjectId,
  invalidAuthorizationHeaders,
  payloadForRole,
} from "@nizar-repo/route-protection/testing";
import { app, as, BASE, request, useTestDatabase } from "test/helpers";
import { describe, expect, it, vi } from "vitest";

// A status change calls the medical-histories API; no request leaves the process.
vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));

useTestDatabase();

type Method = "get" | "patch" | "put";
type RoleName = keyof typeof as;
const ROLES: RoleName[] = ["GOD", "DOCTOR", "USER"];
const MEMBERS: RoleName[] = ["GOD", "DOCTOR"];
const ADMINS: RoleName[] = ["GOD"];
const id = fakeObjectId();

const routes: [Method, string, RoleName[]][] = [
  ["get", "/practices/mine", MEMBERS],
  ["patch", "/practices/mine", MEMBERS],
  ["get", "/practices", ADMINS],
  ["get", `/practices/${id}`, ADMINS],
  ["patch", `/practices/${id}/status`, ADMINS],
  ["get", "/doctor-profiles/mine", MEMBERS],
  ["put", "/doctor-profiles/mine", MEMBERS],
];

const badHeaders = invalidAuthorizationHeaders(
  payloadForRole({ name: "GOD", accessResources: [] })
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

  it.each(ROLES)("lets %s through or answers 403", async (roleName) => {
    const response = await request(app)
      [method](`${BASE}${path}`)
      .set("Authorization", as[roleName](fakeObjectId()))
      .send({});

    if (allowed.includes(roleName)) {
      expect([401, 403]).not.toContain(response.status);
    } else {
      expect(response.status).toBe(403);
      expect(response.body.message).toBe("Insufficient permissions for this resource");
    }
  });

  it("answers 403 to a service token of another service", async () => {
    const response = await request(app)
      [method](`${BASE}${path}`)
      .set(
        "Authorization",
        bearer(
          createServiceToken("patients", [
            { accessPrivilege: ACCESS_PRIVILEGE.WRITE, resource: RESOURCE.MEDICAL_HISTORIES },
          ])
        )
      )
      .send({});

    expect(response.status).toBe(403);
  });
});

describe("the public routes", () => {
  it.each([
    "/public/doctors",
    "/public/doctors/some-doctor",
    `/public/doctors-by-id?ids=${"a".repeat(24)}`,
  ])(
    "answer %s without any token, never 401 or 403",
    async (path) => {
      for (const [, header] of badHeaders) {
        let call = request(app).get(`${BASE}${path}`);
        if (header) call = call.set("Authorization", header);
        const response = await call;
        expect([200, 404]).toContain(response.status);
      }
    }
  );

  it.each(["post", "put", "patch", "delete"] as const)(
    "have no %s route",
    async (method) => {
      const response = await request(app)[method](`${BASE}/public/doctors`).send({});

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Route not found");
    }
  );
});

describe("errors outside the routes", () => {
  it("answers 404 JSON for an unknown path", async () => {
    const response = await request(app).get(`${BASE}/nothing-here`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      message: "Route not found",
      timestamp: expect.any(String),
    });
  });

  it("answers 404 JSON for a create route, which does not exist", async () => {
    const response = await request(app)
      .post(`${BASE}/practices`)
      .set("Authorization", as.GOD())
      .send({ name: "Nope" });

    expect(response.status).toBe(404);
  });

  it("answers 400 JSON for a malformed JSON body", async () => {
    const response = await request(app)
      .patch(`${BASE}/practices/mine`)
      .set("Content-Type", "application/json")
      .set("Authorization", as.DOCTOR())
      .send("{");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Malformed JSON body");
  });
});
