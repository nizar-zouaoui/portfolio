/**
 * Accounts and access (D10, A8): sign-up, the waiting page, granting the
 * DOCTOR role, login failures, logout across both apps and the redirects.
 */
import { Api, decodeToken } from "./support/api";
import { newAccount } from "./support/data";
import { expect, test } from "./support/fixtures";
import {
  barSignIn,
  expectClinicDashboard,
  expectNoDashboardEntry,
  formAlert,
  logoutFromDashboard,
  openAccountMenu,
  signInThroughClient,
  signInThroughDashboard,
  signUpThroughClient,
} from "./support/ui";
import { databaseName, gatewayOrigin, runId } from "../src/config";
import { toObjectId, withTestServer } from "../src/db";

/** The browser's access token, read by the test from the httpOnly cookie (no page script can). */
const apiToken = async (context: import("@playwright/test").BrowserContext) =>
  (await context.cookies()).find((cookie) => cookie.name === "__Host-AUTH_SESSION")?.value;

test.describe("sign-up and access", () => {
  test("a new account waits for access until an administrator grants the DOCTOR role", async ({
    page,
    admin,
    newContext,
  }) => {
    const account = newAccount("signup");

    await test.step("sign up through the client", async () => {
      await signUpThroughClient(page, account);
      // A new account is told to check its inbox (email step 2).
      await expect(page).toHaveURL("/confirm-email");
      await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
      // A patient has no dashboard access: the navbar offers no Dashboard.
      await expectNoDashboardEntry(page, "/");
    });

    await test.step("the account exists in the database with the USER role", async () => {
      await withTestServer(async (connection) => {
        const db = connection.useDb(databaseName(runId(), "auth"));
        const user = await db.collection("users").findOne({ email: account.email });
        expect(user?.username).toBe(account.username);
        const role = await db.collection("roles").findOne({ _id: toObjectId(user!.roleId) });
        expect(role?.name).toBe("USER");
      });
    });

    const other = await newContext();
    await test.step("signing in to the dashboard shows the waiting page", async () => {
      // After a login the dashboard refreshes the session once more; wait for
      // it, so that it cannot pick up the role granted below by itself.
      const refreshed = other.page.waitForResponse(
        (r) => r.url().endsWith("/api/session") && r.request().method() === "PUT"
      );
      await signInThroughDashboard(other.page, account.email, account.password);
      await refreshed;
      await expect(other.page.getByRole("heading", { name: "Waiting for access" })).toBeVisible();
      await expect(other.page.getByRole("main").getByText(account.email, { exact: true })).toBeVisible();
      await expect(other.page.getByRole("link", { name: "Patients" })).toHaveCount(0);
      await expect(other.page.getByRole("link", { name: "Acts" })).toHaveCount(0);
    });

    await test.step("the clinic API refuses its token with 403", async () => {
      const token = await apiToken(other.context);
      expect(decodeToken(token!).role.name).toBe("USER");
      const api = await Api.create(token);
      expect((await api.get("/patients/patients")).status()).toBe(403);
      expect((await api.get("/medical-histories/acts")).status()).toBe(403);
      await api.dispose();
    });

    await test.step("after the DOCTOR role is granted, Check again opens the dashboard", async () => {
      await admin.assignRole(decodeToken((await apiToken(other.context))!).userId, "DOCTOR");
      await other.page.getByRole("button", { name: "Check again" }).click();
      await expectClinicDashboard(other.page);
      await expect(other.page.getByRole("heading", { name: "Waiting for access" })).toHaveCount(0);
      expect(decodeToken((await apiToken(other.context))!).role.name).toBe("DOCTOR");
    });

  });

  // Regression: a DOCTOR token is about 2.7 KB and /api/session sets it with
  // the other session cookies; the gateway answered 502 ("upstream sent too
  // big header") before its buffers were raised.
  test("a DOCTOR's session cookies pass through the gateway", async ({ context, doctor }) => {
    const origin = { Origin: gatewayOrigin() };
    const LEGACY = ["API_TOKEN", "AUTH_REFRESH", "AUTH_SESSION", "AUTH_STATUS", "CSRF_TOKEN"];
    for (const method of ["post", "put"] as const) {
      const csrf = (await context.cookies()).find((c) => c.name === "__Host-CSRF_TOKEN")?.value ?? "";
      const response =
        method === "post"
          ? await context.request.post("/api/session", {
              headers: origin,
              data: { email: doctor.email, password: doctor.password },
            })
          : await context.request.put("/api/session", { headers: { ...origin, "X-CSRF-Token": csrf } });
      expect(response.status(), `${method.toUpperCase()} /api/session`).toBe(200);
      const cookies = response.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie");
      // A renewal right after the login does not rotate the refresh token,
      // so PUT leaves __Host-AUTH_REFRESH as it is. The unprefixed names and
      // API_TOKEN are the deletions of the cookies of earlier versions.
      // __Host-AUTH_USERNAME is the name the navbar shows (every session write).
      expect(cookies.map((c) => c.value.split("=")[0]).sort()).toEqual(
        method === "post"
          ? [...LEGACY, "__Host-AUTH_REFRESH", "__Host-AUTH_SESSION", "__Host-AUTH_STATUS", "__Host-AUTH_USERNAME", "__Host-CSRF_TOKEN"]
          : [...LEGACY, "__Host-AUTH_SESSION", "__Host-AUTH_STATUS", "__Host-AUTH_USERNAME", "__Host-CSRF_TOKEN"]
      );
      expect(cookies.find((c) => c.value.startsWith("API_TOKEN="))!.value).toMatch(/^API_TOKEN=;/);
    }
    expect((await apiToken(context))!.length).toBeGreaterThan(2000);
  });

  test("a DOCTOR cannot use user and role administration", async ({ doctor }) => {
    const api = await Api.create(doctor.token);
    for (const [method, path] of [
      ["get", "/auth/users"],
      ["get", `/auth/users/${doctor.userId}`],
      ["get", "/auth/roles"],
      ["post", "/auth/roles"],
      ["post", "/auth/roles/assign-role"],
      ["delete", `/auth/users/${doctor.userId}`],
    ] as const) {
      const response = await (method === "get"
        ? api.get(path)
        : method === "post"
          ? api.post(path, {})
          : api.delete(path));
      expect(response.status(), `${method.toUpperCase()} ${path}`).toBe(403);
    }
    // Its own profile stays readable.
    expect((await api.get("/auth/users/me")).status()).toBe(200);
    await api.dispose();
  });

  test("sign-up with an email already in use is refused with a visible message", async ({
    page,
    consoleErrors,
  }) => {
    consoleErrors.allow(/status of 400/);
    const existing = newAccount("taken");
    const api = await Api.create();
    await api.signUp(existing);
    await api.dispose();

    await signUpThroughClient(page, { ...newAccount("second"), email: existing.email });
    // Under the field, with a way to sign in instead.
    await expect(formAlert(page, "This email address already has an account.")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Email address" })).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL("/sign-up");
  });
});

test.describe("login failures", () => {
  for (const app of ["client", "dashboard"] as const) {
    test(`a wrong password and an unknown email show the same message (${app})`, async ({
      page,
      doctor,
      consoleErrors,
    }) => {
      consoleErrors.allow(/status of 401/);
      const signIn = app === "client" ? signInThroughClient : signInThroughDashboard;

      // In the form's own line above the fields (no toast), in each app's words.
      const words =
        app === "client" ? "The email address or password is not correct." : "Invalid email or password";

      await signIn(page, doctor.email, "Not-The-Password-1!");
      const wrongPassword = formAlert(page, words);
      await expect(wrongPassword).toBeVisible();
      const firstMessage = await wrongPassword.innerText();

      await signIn(page, newAccount("nobody").email, "Not-The-Password-1!");
      const unknownEmail = formAlert(page, words);
      await expect(unknownEmail).toBeVisible();
      expect(await unknownEmail.innerText()).toBe(firstMessage);
      // Said once, in the form: no toast repeats it.
      await expect(page.getByRole("alert").or(page.getByRole("status")).filter({ hasText: words })).toHaveCount(1);
      await expect(page).toHaveURL(/\/login$/);
    });
  }
});

test.describe("sessions shared by both apps", () => {
  test("logging out of the dashboard ends the session in the client too", async ({
    page,
    doctor,
  }) => {
    await signInThroughClient(page, doctor.email, doctor.password);
    await expect(page).toHaveURL("/");
    await openAccountMenu(page);
    await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();

    await page.getByRole("link", { name: "Dashboard", exact: true }).click();
    await expectClinicDashboard(page);

    await logoutFromDashboard(page, doctor.username);
    await expect(barSignIn(page)).toBeVisible();
    await expect(page.getByRole("link", { name: "Patients", exact: true })).toHaveCount(0);

    // The client no longer sees a session: its navbar offers Login, /login
    // renders, and a private dashboard URL goes back to the dashboard login.
    await page.goto("/");
    await expect(barSignIn(page)).toBeVisible();
    await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toHaveCount(0);
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    expect((await page.context().cookies()).map((c) => c.name)).not.toContain("__Host-AUTH_SESSION");
    expect((await page.context().cookies()).map((c) => c.name)).not.toContain("__Host-AUTH_REFRESH");
    await page.goto("/dashboard/patients");
    await expect(page).toHaveURL(/\/dashboard\/login\?next=%2Fpatients$/);
  });

  test("logging out of the client ends the session in the dashboard too", async ({
    page,
    doctor,
  }) => {
    await signInThroughClient(page, doctor.email, doctor.password);
    await expect(page).toHaveURL("/");
    await openAccountMenu(page);
    await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();

    // The navbar changes at once and the session cookie is gone.
    await expect(barSignIn(page)).toBeVisible();
    await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
    expect((await page.context().cookies()).map((c) => c.name)).not.toContain("__Host-AUTH_SESSION");
    expect((await page.context().cookies()).map((c) => c.name)).not.toContain("__Host-AUTH_REFRESH");

    // It stays signed out after a reload, and the dashboard asks to sign in.
    await page.reload();
    await expect(barSignIn(page)).toBeVisible();
    await page.goto("/dashboard/patients");
    await expect(page).toHaveURL(/\/dashboard\/login\?next=%2Fpatients$/);
  });

  test("signing in on the dashboard signs the client in", async ({ page, doctor }) => {
    await signInThroughDashboard(page, doctor.email, doctor.password);
    await expectClinicDashboard(page);
    await page.goto("/about-us");
    await openAccountMenu(page);
    await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toHaveAttribute("href", "/dashboard");
  });
});

test.describe("redirects", () => {
  test("a signed-in visitor of /login or /sign-up is sent home, in both apps", async ({
    page,
    doctor,
    signIn,
  }) => {
    await signIn(doctor.token);
    await page.goto("/login");
    await expect(page).toHaveURL("/");
    await page.goto("/sign-up");
    await expect(page).toHaveURL("/");
    await page.goto("/dashboard/login");
    await expect(page).toHaveURL(/\/dashboard\/?$/);
    await expectClinicDashboard(page);
  });

  test("an unknown client path sends a signed-out visitor to /login, with that path to come back to", async ({
    page,
  }) => {
    await page.goto("/no-such-page");
    await expect(page).toHaveURL("/login?next=%2Fno-such-page");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  });

  test("an unknown client path shows a signed-in visitor the not-found page, with ways on", async ({
    page,
    doctor,
    signIn,
    consoleErrors,
  }) => {
    // The page answers 404, which the browser logs.
    consoleErrors.allow(/status of 404/);
    await signIn(doctor.token);
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    await expect(page).toHaveURL("/no-such-page");
    await expect(page).toHaveTitle("Page not found - Dentini");
    const message = page.getByRole("region", { name: "Page not found" });
    await expect(message.getByRole("heading", { name: "Page not found", level: 1 })).toBeVisible();
    // Inside the site's frame: the bar still knows the account.
    await expect(barSignIn(page)).toHaveCount(0);
    await expect(message.getByRole("link", { name: "Find a dentist" })).toHaveAttribute("href", "/doctors");
    await message.getByRole("link", { name: "Go to the home page" }).click();
    await expect(page).toHaveURL("/");
  });

  test("a private dashboard URL sends a signed-out visitor to the dashboard login", async ({
    page,
  }) => {
    await page.goto("/dashboard/patients/add");
    // The path is kept, to come back to after signing in.
    await expect(page).toHaveURL(/\/dashboard\/login\?next=%2Fpatients%2Fadd$/);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("the client navbar shows Dashboard in the account menu on public pages only to a signed-in doctor", async ({
    page,
    doctor,
    signIn,
  }) => {
    for (const path of ["/", "/about-us"]) {
      await page.goto(path);
      await expect(barSignIn(page)).toHaveAttribute("href", "/login");
    }
    await signIn(doctor.token);
    for (const path of ["/", "/about-us"]) {
      await page.goto(path);
      await openAccountMenu(page);
      await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toHaveAttribute("href", "/dashboard");
      await expect(barSignIn(page)).toHaveCount(0);
    }
  });

  test("a patient account sees no Dashboard button on the home page, the profile and the appointments page, and a doctor does", async ({
    page,
    doctor,
    signIn,
    newContext,
  }) => {
    await test.step("a patient, signed up in the client", async () => {
      const patient = newAccount("nodash");
      await signUpThroughClient(page, patient);
      await expect(page).toHaveURL("/confirm-email");
      for (const path of ["/", "/about-us", "/profile", "/appointments"])
        await expectNoDashboardEntry(page, path);
    });

    await test.step("a doctor sees the Dashboard button, and the home page's link", async () => {
      const other = await newContext();
      await signIn(doctor.token, other.context);
      await other.page.goto("/");
      await openAccountMenu(other.page);
      await expect(other.page.getByRole("link", { name: "Dashboard", exact: true })).toHaveAttribute(
        "href",
        "/dashboard"
      );
      await expect(other.page.getByRole("link", { name: "Open the dashboard" })).toBeVisible();
      await expect(other.page.getByRole("contentinfo").getByRole("link", { name: "Go to the dashboard" })).toBeVisible();
    });
  });
});
