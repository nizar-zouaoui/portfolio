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
import Acts from "models/acts";
import { app, BASE, newAct, request, useTestDatabase } from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const ACTS = `${BASE}/acts`;

const post = (headers: Record<string, string>, body: object) => {
  let call = request(app).post(ACTS);
  for (const [name, value] of Object.entries(headers)) call = call.set(name, value);
  return call.send(body);
};

describe("a cookie-authenticated state change (POST /acts)", () => {
  it("is refused without the CSRF header and the site's Origin, and nothing is written", async () => {
    const token = tokenInPractice(doctorRole);
    const body = newAct();
    const responses = [
      await post({ Cookie: `__Host-AUTH_SESSION=${token}` }, body),
      await post(await cookieRequestHeaders(token, { csrf: false }), body),
      await post(await cookieRequestHeaders(token, { origin: null }), body),
      await post(await cookieRequestHeaders(token, { origin: "https://evil.example.test" }), body),
    ];

    for (const response of responses) {
      expect(response.status).toBe(403);
      expect(response.body.message).toBe(CSRF_REFUSED_MESSAGE);
    }
    expect(await Acts.countDocuments({ name: body.name })).toBe(0);
  });

  it("is accepted with the site's Origin and the session's CSRF token", async () => {
    const body = newAct();

    const response = await post(await cookieRequestHeaders(tokenInPractice(doctorRole)), body);

    expect(response.status).toBe(201);
    expect(await Acts.countDocuments({ name: body.name })).toBe(1);
  });
});

describe("a cookie-authenticated read (GET /acts)", () => {
  it("works with the cookie alone", async () => {
    const response = await request(app)
      .get(ACTS)
      .set("Cookie", `__Host-AUTH_SESSION=${tokenInPractice(doctorRole)}`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("totalCount");
  });
});

/**
 * GET (and so HEAD) requests skip the CSRF check, so every GET route must be
 * free of side effects. Each route below was read for writes down to its
 * service (P29): all of them only read (the booking settings are read with
 * findOne, never upserted on a read; slots are computed, not stored). A new
 * GET route fails this test until it is audited too.
 */
const AUDITED_GET_ROUTES = [
  "GET /acts/", // list
  "GET /acts/:id",
  "GET /appointments/:id",
  "GET /appointments/calendar", // the practice's calendar (find and act names, P45)
  "GET /appointments/online", // the practice's online bookings
  "GET /availability/mine", // own working hours
  "GET /availability/mine/exceptions", // own closed days
  "GET /booking-settings",
  "GET /bookings/mine", // the patient's own appointments
  "GET /medical-histories/:id", // a history and its appointments
  "GET /public/doctors/:doctorId/booking-info", // public, no token
  "GET /public/doctors/:doctorId/slots", // public, computed
];

describe("GET routes", () => {
  it("are exactly the audited, read-only ones", () => {
    expect(declaredRoutes(app).filter((route) => route.startsWith("GET "))).toEqual(
      [...AUDITED_GET_ROUTES].sort()
    );
  });
});
