/**
 * Cookie-only sessions and CSRF protection (batch 3b, P29), in a real
 * browser through the gateway:
 *
 * - after a login, page JavaScript can read no token: `document.cookie` holds
 *   only the CSRF token and the status hint; the access and refresh tokens are
 *   in httpOnly, Secure, SameSite=Lax cookies; the dashboard works with them;
 * - the readable API_TOKEN cookie of earlier versions is deleted;
 * - a state-changing API call made from the page with the session cookie is
 *   refused without the X-CSRF-Token header and succeeds with it;
 * - the same call from another origin is refused, even with the right token,
 *   and so is a login posted from another origin (login CSRF).
 */
import { uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { expectClinicDashboard, isLoginResponse, signInThroughClient } from "./support/ui";
import { apiUrl, gatewayOrigin } from "../src/config";

const REFUSED = "Request refused: cross-site request check failed";

test("no token is readable by page JavaScript, and cookie-authenticated changes need the CSRF token and the site's origin", async ({
  page,
  context,
  doctor,
  consoleErrors,
}) => {
  // The page's own refused call is logged by the browser.
  consoleErrors.allow(/status of 403/);
  consoleErrors.allow(/status of 404/);

  await test.step("cookies of earlier versions (API_TOKEN, the unprefixed session names) are deleted at the next page load", async () => {
    const legacy = ["API_TOKEN", "AUTH_SESSION", "AUTH_REFRESH", "CSRF_TOKEN", "AUTH_STATUS"];
    await context.addCookies(
      legacy.map((name) => ({ name, value: "left.over.value", url: gatewayOrigin(), secure: true, sameSite: "Lax" as const }))
    );
    await page.goto("/about-us");
    const names = (await context.cookies()).map((cookie) => cookie.name);
    for (const name of legacy) expect(names, name).not.toContain(name);
  });

  await test.step("a cookie without the __Host- prefix cannot plant a session: it is ignored", async () => {
    await context.addCookies([
      { name: "AUTH_REFRESH", value: "planted", url: gatewayOrigin(), secure: true, sameSite: "Lax" },
    ]);
    await page.goto("/profile");
    await expect(page).toHaveURL(/\/login\?next=%2Fprofile$/);
  });

  await test.step("log in through the client's form: the page gets no token", async () => {
    const login = page.waitForResponse(isLoginResponse);
    await signInThroughClient(page, doctor.email, doctor.password);
    const response = await login;
    expect(response.status()).toBe(200);
    const text = await response.text();
    // No JWT, no token field, and neither token the cookies now hold.
    expect(text).not.toMatch(/eyJ|"accessToken"|"refreshToken"|"token"/);
    const jar = Object.fromEntries((await context.cookies()).map((cookie) => [cookie.name, cookie.value]));
    expect(jar["__Host-AUTH_SESSION"]).toMatch(/^eyJ/);
    expect(text).not.toContain(jar["__Host-AUTH_SESSION"]);
    expect(text).not.toContain(jar["__Host-AUTH_REFRESH"]);
    await expect(page).toHaveURL(/\/$/);
  });

  await test.step("document.cookie holds only the CSRF token and the status hint", async () => {
    const readable = await page.evaluate(() => document.cookie);
    const names = readable
      .split(";")
      .map((pair) => pair.trim().split("=")[0])
      .filter(Boolean)
      .sort();
    // The app's readable cookies are exactly these two; a development cookie
    // of the framework itself (named __next...) would not be a token either.
    expect(names.filter((name) => !name.startsWith("__next"))).toEqual(["__Host-AUTH_STATUS", "__Host-CSRF_TOKEN"]);
    expect(readable).not.toMatch(/eyJ|AUTH_SESSION|AUTH_REFRESH|API_TOKEN/);
    const jar = Object.fromEntries((await context.cookies()).map((cookie) => [cookie.name, cookie.value]));
    expect(readable).not.toContain(jar["__Host-AUTH_SESSION"]);
    expect(readable).not.toContain(jar["__Host-AUTH_REFRESH"]);
    expect(await page.content()).not.toMatch(/eyJ[\w-]+\.eyJ/);
  });

  await test.step("the session cookies are httpOnly, Secure and SameSite=Lax; the readable ones are not tokens", async () => {
    const cookies = Object.fromEntries((await context.cookies()).map((cookie) => [cookie.name, cookie]));
    for (const name of ["__Host-AUTH_SESSION", "__Host-AUTH_REFRESH"])
      expect(cookies[name], name).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
    for (const name of ["__Host-CSRF_TOKEN", "__Host-AUTH_STATUS"])
      expect(cookies[name], name).toMatchObject({ httpOnly: false, secure: true, sameSite: "Lax", path: "/" });
    expect(cookies["__Host-CSRF_TOKEN"].value).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(cookies).not.toHaveProperty("API_TOKEN");
  });

  await test.step("GET /api/session answers the claims, never a token", async () => {
    const response = await page.evaluate(async () => (await fetch("/api/session")).text());
    expect(JSON.parse(response)).toMatchObject({
      authenticated: true,
      claims: { email: doctor.email, role: { name: "DOCTOR" } },
    });
    expect(response).not.toMatch(/eyJ/);
  });
  await test.step("a page cannot obtain tokens from the auth API through the gateway", async () => {
    const answers = await page.evaluate(
      async ({ email, password, refreshToken }) => {
        const paths = [
          "/api/v1/auth/auth/classic/login",
          "/api/v1/auth/auth/classic/login/",
          "/api/v1/AUTH/auth/Classic/Login",
          "/api/v1/auth/auth/classic/sign-up",
          "/api/v1/auth/auth/refresh",
          "/api/v1/auth/auth/logout",
          "/api/v1/auth//auth/refresh",
          "/api/v1/auth/auth/%72efresh",
          // Email confirmation: browsers use the Next server's /api/email/confirm.
          "/api/v1/auth/auth/email/confirm",
          "/api/v1/auth/auth/Email/Confirm/",
          // Password reset: browsers use the Next server's /api/password/*.
          "/api/v1/auth/auth/password/forgot",
          "/api/v1/auth/auth/password/reset",
          "/api/v1/auth/auth/Password/Reset/",
        ];
        const out: { path: string; status: number; body: string }[] = [];
        for (const path of paths) {
          const response = await fetch(path, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password, username: "x-unused", refreshToken }),
          });
          out.push({ path, status: response.status, body: await response.text() });
        }
        return out;
      },
      { email: doctor.email, password: doctor.password, refreshToken: "x" }
    );
    for (const answer of answers) {
      expect(answer.status, answer.path).toBe(404);
      expect(answer.body, answer.path).not.toMatch(/eyJ|accessToken|refreshToken/);
    }
  });

  await test.step("a dashboard page works with the cookies alone", async () => {
    await page.goto("/dashboard/acts");
    await expectClinicDashboard(page);
  });

  const act = () => ({
    name: `Cookie check ${uniqueWord()}`,
    description: "Made from the page with the session cookie.",
    price: 5,
    durationMinutes: 30,
  });
  const fromThePage = (body: object, withCsrf: boolean) =>
    page.evaluate(
      async ({ url, body, withCsrf }) => {
        const csrf = document.cookie
          .split(";")
          .map((pair) => pair.trim())
          .find((pair) => pair.startsWith("__Host-CSRF_TOKEN="))
          ?.slice("__Host-CSRF_TOKEN=".length);
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(withCsrf && csrf ? { "X-CSRF-Token": csrf } : {}),
          },
          body: JSON.stringify(body),
        });
        return { status: response.status, body: await response.text() };
      },
      { url: "/api/v1/medical-histories/acts", body, withCsrf }
    );

  await test.step("from the page, without the X-CSRF-Token header, a change is refused", async () => {
    const answer = await fromThePage(act(), false);
    expect(answer.status).toBe(403);
    expect(JSON.parse(answer.body).message).toBe(REFUSED);
  });

  await test.step("from the page, with the header, the same change succeeds", async () => {
    const created = act();
    const answer = await fromThePage(created, true);
    expect(answer.status, answer.body).toBe(201);
    // And the cookie alone reads it back.
    const list = await page.evaluate(
      async (name) =>
        (await fetch(`/api/v1/medical-histories/acts?keyword=${encodeURIComponent(name)}`)).json(),
      created.name
    );
    expect((list as { items: { name: string }[] }).items.map((item) => item.name)).toContain(created.name);
  });

  const csrf = (await context.cookies()).find((cookie) => cookie.name === "__Host-CSRF_TOKEN")!.value;

  await test.step("the same call from another origin is refused, even with the right CSRF token", async () => {
    // context.request sends the browser context's cookies, as a browser
    // sends them on another site's request when it is allowed to.
    for (const headers of <Record<string, string>[]>[
      { Origin: "https://evil.example", "X-CSRF-Token": csrf },
      { Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site", "X-CSRF-Token": csrf },
      { Origin: gatewayOrigin(), "Sec-Fetch-Site": "cross-site", "X-CSRF-Token": csrf },
      { "X-CSRF-Token": csrf },
    ]) {
      const response = await context.request.post(`${apiUrl()}/medical-histories/acts`, {
        headers,
        data: act(),
      });
      expect(response.status(), JSON.stringify(headers)).toBe(403);
      expect((await response.json()).message).toBe(REFUSED);
    }
    // The site's own origin with the token passes (the same request context).
    const own = await context.request.post(`${apiUrl()}/medical-histories/acts`, {
      headers: { Origin: gatewayOrigin(), "X-CSRF-Token": csrf },
      data: act(),
    });
    expect(own.status()).toBe(201);
  });

  await test.step("the Next server's own routes refuse another origin too", async () => {
    const renewal = await context.request.put("/api/session", {
      headers: { Origin: "https://evil.example", "X-CSRF-Token": csrf },
    });
    expect(renewal.status()).toBe(403);
    const noCsrf = await context.request.put("/api/session", { headers: { Origin: gatewayOrigin() } });
    expect(noCsrf.status()).toBe(403);
    const login = await context.request.post("/api/session", {
      headers: { Origin: "https://evil.example" },
      data: { email: doctor.email, password: doctor.password },
    });
    expect(login.status()).toBe(403);
    // Tokens are not accepted from a browser any more.
    const tokens = await context.request.post("/api/session", {
      headers: { Origin: gatewayOrigin() },
      data: { token: "a.b.c", refreshToken: `${"0".repeat(24)}.${"A".repeat(43)}` },
    });
    expect(tokens.status()).toBe(400);
  });

});
