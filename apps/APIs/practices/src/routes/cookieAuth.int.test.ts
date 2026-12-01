// The browser's way in: the access token in the httpOnly AUTH_SESSION
// cookie, sent by the browser itself (pages and APIs share the gateway's
// origin). State-changing requests authenticated that way must pass the CSRF
// check of route-protection; GET requests need the cookie alone.
import { doctorRole } from "@nizar-repo/auth-types/enums/defaultRoles";
import { CSRF_REFUSED_MESSAGE } from "@nizar-repo/route-protection";
import {
  cookieRequestHeaders,
  declaredRoutes,
  tokenForRole,
} from "@nizar-repo/route-protection/testing";
import Practices from "models/practices";
import { app, BASE, createPractice, request, unique, useTestDatabase } from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const MINE = `${BASE}/practices/mine`;

const patch = (headers: Record<string, string>, body: object) => {
  let call = request(app).patch(MINE);
  for (const [name, value] of Object.entries(headers)) call = call.set(name, value);
  return call.send(body);
};

const doctorIn = async () => {
  const practice = await createPractice();
  const practiceId = practice._id.toString();
  return { practiceId, token: tokenForRole(doctorRole, { practiceId }) };
};

describe("a cookie-authenticated state change (PATCH /practices/mine)", () => {
  it("is refused without the CSRF header and the site's Origin, and nothing is written", async () => {
    const { practiceId, token } = await doctorIn();
    const body = { name: `Renamed ${unique()}` };
    const responses = [
      await patch({ Cookie: `__Host-AUTH_SESSION=${token}` }, body),
      await patch(await cookieRequestHeaders(token, { csrf: false }), body),
      await patch(await cookieRequestHeaders(token, { origin: "https://evil.example.test" }), body),
      await patch(
        { ...(await cookieRequestHeaders(token)), "Sec-Fetch-Site": "cross-site" },
        body
      ),
    ];

    for (const response of responses) {
      expect(response.status).toBe(403);
      expect(response.body.message).toBe(CSRF_REFUSED_MESSAGE);
    }
    expect((await Practices.findById(practiceId).lean())!.name).not.toBe(body.name);
  });

  it("is accepted with the site's Origin and the session's CSRF token", async () => {
    const { practiceId, token } = await doctorIn();
    const body = { name: `Renamed ${unique()}` };

    const response = await patch(await cookieRequestHeaders(token), body);

    expect(response.status).toBe(200);
    expect((await Practices.findById(practiceId).lean())!.name).toBe(body.name);
  });
});

describe("a cookie-authenticated read (GET /practices/mine)", () => {
  it("works with the cookie alone", async () => {
    const { practiceId, token } = await doctorIn();

    const response = await request(app).get(MINE).set("Cookie", `__Host-AUTH_SESSION=${token}`);

    expect(response.status).toBe(200);
    expect(response.body._id).toBe(practiceId);
  });
});

/**
 * GET (and so HEAD) requests skip the CSRF check, so every GET route must be
 * free of side effects. Each route below was read for writes down to its
 * service (P29): all of them only read. A new GET route fails this test
 * until it is audited too.
 */
const AUDITED_GET_ROUTES = [
  "GET /applications/", // admin list
  "GET /applications/:id",
  "GET /applications/mine", // the applicant's own
  "GET /doctor-profiles/mine",
  "GET /practices/", // admin list
  "GET /practices/:id",
  "GET /practices/:id/email-details", // service route: the medical-histories service token only, never a cookie
  "GET /practices/mine",
  "GET /public/doctors", // public search
  "GET /public/doctors-by-id", // public
  "GET /public/doctors/:slug", // public doctor page
];

describe("GET routes", () => {
  it("are exactly the audited, read-only ones", () => {
    expect(declaredRoutes(app).filter((route) => route.startsWith("GET "))).toEqual(
      [...AUDITED_GET_ROUTES].sort()
    );
  });
});
