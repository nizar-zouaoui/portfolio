/**
 * Authentication and authorisation of every patients API route, plus the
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
import { describe, expect, it } from "vitest";

useTestDatabase();

type Method = "get" | "post" | "patch" | "delete";
type RoleName = keyof typeof as;
const ROLES: RoleName[] = ["GOD", "DOCTOR", "USER"];
const CLINIC: RoleName[] = ["GOD", "DOCTOR"];
const id = fakeObjectId();

const routes: [Method, string, RoleName[]][] = [
  ["get", "/patients", CLINIC],
  ["get", "/patients/matches?birthDate=1990-01-01", CLINIC],
  ["post", "/patients", CLINIC],
  ["post", "/patients/bulk", CLINIC],
  ["get", `/patients/${id}`, CLINIC],
  ["patch", `/patients/${id}`, CLINIC],
  ["delete", `/patients/${id}`, CLINIC],
  ["post", `/patients/${id}/restore`, CLINIC],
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
      .set("Authorization", as[roleName]())
      .send({});

    if (allowed.includes(roleName)) {
      expect([401, 403]).not.toContain(response.status);
    } else {
      expect(response.status).toBe(403);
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

describe("errors outside the routes", () => {
  it("answers 404 JSON for an unknown path", async () => {
    const response = await request(app).get(`${BASE}/nothing-here`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      message: "Route not found",
      timestamp: expect.any(String),
    });
  });

  it("answers 400 JSON for a malformed JSON body", async () => {
    const response = await request(app)
      .post(`${BASE}/patients`)
      .set("Content-Type", "application/json")
      .set("Authorization", as.DOCTOR())
      .send("{");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Malformed JSON body");
  });
});
