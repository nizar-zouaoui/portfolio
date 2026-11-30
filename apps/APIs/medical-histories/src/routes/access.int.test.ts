/**
 * Authentication and authorisation of every medical-histories API route,
 * plus the JSON shape of errors that do not come from a handler.
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { createServiceToken } from "@nizar-repo/route-protection";
import {
  bearer,
  fakeObjectId,
  invalidAuthorizationHeaders,
  payloadForRole,
} from "@nizar-repo/route-protection/testing";
import { app, as, BASE, PRACTICE_A, request, useTestDatabase } from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

type Method = "get" | "post" | "put" | "patch" | "delete";
type RoleName = keyof typeof as;
const ROLES: RoleName[] = ["GOD", "DOCTOR", "USER"];
const CLINIC: RoleName[] = ["GOD", "DOCTOR"];
const id = fakeObjectId();

// [method, path, roles allowed, allowed for the patients service token]
const routes: [Method, string, RoleName[], boolean][] = [
  ["get", "/acts", CLINIC, false],
  ["post", "/acts", CLINIC, false],
  ["get", `/acts/${id}`, CLINIC, false],
  ["patch", `/acts/${id}`, CLINIC, false],
  ["delete", `/acts/${id}`, CLINIC, false],
  ["post", `/acts/${id}/restore`, CLINIC, false],
  ["post", "/medical-histories", CLINIC, true],
  ["get", `/medical-histories/${id}`, CLINIC, false],
  ["delete", `/medical-histories/${id}`, CLINIC, false],
  ["delete", `/medical-histories/${id}/link`, CLINIC, false],
  ["post", `/appointments/${id}`, CLINIC, false],
  ["post", `/appointments/${id}/link`, CLINIC, false],
  ["get", `/appointments/${id}`, CLINIC, false],
  ["patch", `/appointments/${id}`, CLINIC, false],
  ["delete", `/appointments/${id}`, CLINIC, false],
  ["get", "/booking-settings", CLINIC, false],
  ["put", "/booking-settings", CLINIC, false],
  // Only the practices API's own service token (availability.int.test.ts).
  ["post", "/booking-settings/suspension", [], false],
  ["get", "/availability/mine", CLINIC, false],
  ["put", "/availability/mine", CLINIC, false],
  ["get", "/availability/mine/exceptions", CLINIC, false],
  ["post", "/availability/mine/exceptions", CLINIC, false],
  ["delete", `/availability/mine/exceptions/${id}`, CLINIC, false],
  ["get", "/appointments/online", CLINIC, false],
  // Any signed-in account (a patient), never a service token.
  ["post", "/bookings", ROLES, false],
  ["get", "/bookings/mine", ROLES, false],
  ["post", `/bookings/${id}/cancel`, ROLES, false],
  ["post", `/bookings/${id}/unlink`, ROLES, false],
];

const badHeaders = invalidAuthorizationHeaders(
  payloadForRole({ name: "GOD", accessResources: [] })
);

/** As the patients API mints it: for the practice of the user it acts for. */
const patientsServiceToken = () =>
  bearer(
    createServiceToken(
      "patients",
      [
        {
          accessPrivilege: ACCESS_PRIVILEGE.WRITE,
          resource: RESOURCE.MEDICAL_HISTORIES,
        },
      ],
      { practiceId: PRACTICE_A }
    )
  );

describe.each(routes)("%s %s", (method, path, allowed, forService) => {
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

  it(`${forService ? "lets" : "refuses"} the patients service token`, async () => {
    const response = await request(app)
      [method](`${BASE}${path}`)
      .set("Authorization", patientsServiceToken())
      .send({});

    if (forService) expect([401, 403]).not.toContain(response.status);
    else expect(response.status).toBe(403);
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
      .post(`${BASE}/acts`)
      .set("Content-Type", "application/json")
      .set("Authorization", as.DOCTOR())
      .send("[1,");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Malformed JSON body");
  });
});
