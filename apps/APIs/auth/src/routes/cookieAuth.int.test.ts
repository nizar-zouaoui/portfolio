// The browser's way in: the access token in the httpOnly AUTH_SESSION
// cookie, sent by the browser itself (pages and APIs share the gateway's
// origin). State-changing requests authenticated that way must pass the CSRF
// check of route-protection; GET requests need the cookie alone.
import { CSRF_REFUSED_MESSAGE } from "@nizar-repo/route-protection";
import { cookieRequestHeaders, declaredRoutes } from "@nizar-repo/route-protection/testing";
import User from "models/users";
import { actAs, app, BASE, request, useTestDatabase } from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const ME = `${BASE}/users/me`;

const patchMe = (headers: Record<string, string>, body: object) => {
  let call = request(app).patch(ME);
  for (const [name, value] of Object.entries(headers)) call = call.set(name, value);
  return call.send(body);
};

describe("a cookie-authenticated state change (PATCH /users/me)", () => {
  it("is refused without the CSRF header and the site's Origin, and nothing is written", async () => {
    const { user, token } = await actAs();
    const body = { fullName: "Changed By Someone Else" };
    const responses = [
      await patchMe({ Cookie: `__Host-AUTH_SESSION=${token}` }, body),
      await patchMe(await cookieRequestHeaders(token, { csrf: false }), body),
      await patchMe(await cookieRequestHeaders(token, { origin: "https://evil.example.test" }), body),
    ];

    for (const response of responses) {
      expect(response.status).toBe(403);
      expect(response.body.message).toBe(CSRF_REFUSED_MESSAGE);
    }
    expect((await User.findById(user._id).lean())!.fullName).toBeUndefined();
  });

  it("is accepted with the site's Origin and the session's CSRF token", async () => {
    const { user, token } = await actAs();

    const response = await patchMe(await cookieRequestHeaders(token), { fullName: "Amira Ben Salah" });

    expect(response.status).toBe(200);
    expect((await User.findById(user._id).lean())!.fullName).toBe("Amira Ben Salah");
  });

  it("covers POST /auth/logout-all too (authenticate())", async () => {
    const { token } = await actAs();
    let refused = request(app).post(`${BASE}/auth/logout-all`);
    for (const [name, value] of Object.entries(await cookieRequestHeaders(token, { csrf: false })))
      refused = refused.set(name, value);
    expect((await refused).status).toBe(403);

    let accepted = request(app).post(`${BASE}/auth/logout-all`);
    for (const [name, value] of Object.entries(await cookieRequestHeaders(token)))
      accepted = accepted.set(name, value);
    expect((await accepted).status).toBe(204);
  });
});

describe("a cookie-authenticated read (GET /users/me)", () => {
  it("works with the cookie alone", async () => {
    const { user, token } = await actAs();

    const response = await request(app).get(ME).set("Cookie", `__Host-AUTH_SESSION=${token}`);

    expect(response.status).toBe(200);
    expect(response.body.email).toBe(user.email);
  });
});

/**
 * GET (and so HEAD) requests skip the CSRF check, so every GET route must be
 * free of side effects. Each route below was read for writes down to its
 * service (P29): all of them only read. (The renewal of a session is
 * POST /auth/refresh; GET /auth/refresh-access-token is gone.) A new GET
 * route fails this test until it is audited too.
 */
const AUDITED_GET_ROUTES = [
  "GET /roles/",
  "GET /roles/:id",
  "GET /users/",
  "GET /users/:id",
  // Service route of the notifications API (P31): reads one account, writes nothing.
  "GET /users/:id/contact",
  "GET /users/:id/email-confirmation",
  "GET /users/me",
];

describe("GET routes", () => {
  it("are exactly the audited, read-only ones", () => {
    expect(declaredRoutes(app).filter((route) => route.startsWith("GET "))).toEqual(
      [...AUDITED_GET_ROUTES].sort()
    );
  });
});
