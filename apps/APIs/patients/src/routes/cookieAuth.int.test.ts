// The browser's way in: the access token in the httpOnly AUTH_SESSION
// cookie, sent by the browser itself (pages and APIs share the gateway's
// origin). State-changing requests authenticated that way must pass the CSRF
// check of route-protection; GET requests need the cookie alone.
import { doctorRole } from "@nizar-repo/auth-types/enums/defaultRoles";
import { CSRF_REFUSED_MESSAGE } from "@nizar-repo/route-protection";
import {
  cookieRequestHeaders,
  declaredRoutes,
  tokenInPractice,
} from "@nizar-repo/route-protection/testing";
import Patients from "models/patients";
import { app, BASE, newPatient, request, useTestDatabase } from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const PATIENTS = `${BASE}/patients`;

const post = (headers: Record<string, string>, body: object) => {
  let call = request(app).post(PATIENTS);
  for (const [name, value] of Object.entries(headers)) call = call.set(name, value);
  return call.send(body);
};

describe("a cookie-authenticated state change (POST /patients)", () => {
  it("is refused without the CSRF header and the site's Origin, and nothing is written", async () => {
    const token = tokenInPractice(doctorRole);
    const body = newPatient();
    const bare = await post({ Cookie: `__Host-AUTH_SESSION=${token}` }, body);
    const originOnly = await post(await cookieRequestHeaders(token, { csrf: false }), body);
    const foreign = await post(
      await cookieRequestHeaders(token, { origin: "https://evil.example.test" }),
      body
    );

    for (const response of [bare, originOnly, foreign]) {
      expect(response.status).toBe(403);
      expect(response.body.message).toBe(CSRF_REFUSED_MESSAGE);
    }
    expect(await Patients.countDocuments({ fullName: body.fullName })).toBe(0);
  });

  it("is accepted with the site's Origin and the session's CSRF token", async () => {
    const token = tokenInPractice(doctorRole);
    const body = newPatient();

    const response = await post(await cookieRequestHeaders(token), body);

    expect(response.status).toBe(201);
    expect(await Patients.countDocuments({ fullName: body.fullName })).toBe(1);
  });
});

describe("a cookie-authenticated read (GET /patients)", () => {
  it("works with the cookie alone", async () => {
    const response = await request(app)
      .get(PATIENTS)
      .set("Cookie", `__Host-AUTH_SESSION=${tokenInPractice(doctorRole)}`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("totalCount");
  });
});

/**
 * GET (and so HEAD) requests skip the CSRF check, so every GET route must be
 * free of side effects. Each route below was read for writes (P29): all of
 * them only read. A new GET route fails this test until it is audited too.
 */
const AUDITED_GET_ROUTES = [
  "GET /patients/", // list, read only
  "GET /patients/:id", // one patient, read only
  "GET /patients/matches", // possible matches, read only
];

describe("GET routes", () => {
  it("are exactly the audited, read-only ones", () => {
    expect(declaredRoutes(app).filter((route) => route.startsWith("GET "))).toEqual(
      [...AUDITED_GET_ROUTES].sort()
    );
  });
});
