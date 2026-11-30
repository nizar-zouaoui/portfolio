/**
 * Accounts and access (D10, A8): sign-up, the waiting page, granting the
 * DOCTOR role, login failures, logout across both apps and the redirects.
 */
import { Api, decodeToken } from "./support/api";
import { newAccount } from "./support/data";
import { expect, test } from "./support/fixtures";
import {
  expectClinicDashboard,
  logoutFromDashboard,
  signInThroughClient,
  signInThroughDashboard,
  signUpThroughClient,
  toast,
} from "./support/ui";
import { databaseName, runId } from "../src/config";
import { toObjectId, withTestServer } from "../src/db";

const apiToken = async (context: import("@playwright/test").BrowserContext) =>
  (await context.cookies()).find((cookie) => cookie.name === "API_TOKEN")?.value;

test.describe("sign-up and access", () => {
  test("a new account waits for access until an administrator grants the DOCTOR role", async ({
    page,
    admin,
    newContext,
  }) => {
    const account = newAccount("signup");

    await test.step("sign up through the client", async () => {
      await signUpThroughClient(page, account);
      await expect(page).toHaveURL("/");
      await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();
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
      await expect(other.page.getByTestId("awaiting-access-email")).toHaveText(account.email);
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

  // Regression: a DOCTOR token is about 2.7 KB and /api/session sets it in two
  // cookies; the gateway answered 502 ("upstream sent too big header").
  test("a DOCTOR's session cookies pass through the gateway", async ({ context, doctor }) => {
    const anonymous = await Api.create();
    const tokens = await anonymous.loginTokens(doctor.email, doctor.password);
    await anonymous.dispose();
    expect(tokens.accessToken.length).toBeGreaterThan(2000);
    for (const method of ["post", "put"] as const) {
      const response =
        method === "post"
          ? await context.request.post("/api/session", {
              data: { token: tokens.accessToken, refreshToken: tokens.refreshToken },
            })
          : await context.request.put("/api/session");
      expect(response.status(), `${method.toUpperCase()} /api/session`).toBe(200);
      const cookies = response.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie");
      // A renewal right after the login does not rotate the refresh token,
      // so PUT leaves AUTH_REFRESH as it is.
      expect(cookies.map((c) => c.value.split("=")[0]).sort()).toEqual(
        method === "post"
          ? ["API_TOKEN", "AUTH_REFRESH", "AUTH_SESSION", "AUTH_STATUS"]
          : ["API_TOKEN", "AUTH_SESSION", "AUTH_STATUS"]
      );
    }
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
    await expect(toast(page, /already in use/)).toBeVisible();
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

      await signIn(page, doctor.email, "Not-The-Password-1!");
      const wrongPassword = toast(page, "Invalid email or password");
      await expect(wrongPassword).toBeVisible();
      const firstMessage = await wrongPassword.innerText();
      await wrongPassword.getByRole("button", { name: "Dismiss notification" }).click();
      await expect(wrongPassword).toHaveCount(0);

      await signIn(page, newAccount("nobody").email, "Not-The-Password-1!");
      const unknownEmail = toast(page, "Invalid email or password");
      await expect(unknownEmail).toBeVisible();
      expect(await unknownEmail.innerText()).toBe(firstMessage);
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
    await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();

    await page.getByRole("link", { name: "Dashboard", exact: true }).click();
    await expectClinicDashboard(page);

    await logoutFromDashboard(page, doctor.username);
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Patients", exact: true })).toHaveCount(0);

    // The client no longer sees a session: its navbar offers Login, /login
    // renders, and a private dashboard URL goes back to the dashboard login.
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toHaveCount(0);
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Welcome Back" })).toBeVisible();
    expect((await page.context().cookies()).map((c) => c.name)).not.toContain("AUTH_SESSION");
    expect((await page.context().cookies()).map((c) => c.name)).not.toContain("AUTH_REFRESH");
    await page.goto("/dashboard/patients");
    await expect(page).toHaveURL(/\/dashboard\/login$/);
  });

  test("logging out of the client ends the session in the dashboard too", async ({
    page,
    doctor,
  }) => {
    await signInThroughClient(page, doctor.email, doctor.password);
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Logout" }).click();

    // The navbar changes at once and the session cookie is gone.
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Logout" })).toHaveCount(0);
    expect((await page.context().cookies()).map((c) => c.name)).not.toContain("AUTH_SESSION");
    expect((await page.context().cookies()).map((c) => c.name)).not.toContain("AUTH_REFRESH");

    // It stays signed out after a reload, and the dashboard asks to sign in.
    await page.reload();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await page.goto("/dashboard/patients");
    await expect(page).toHaveURL(/\/dashboard\/login$/);
  });

  test("signing in on the dashboard signs the client in", async ({ page, doctor }) => {
    await signInThroughDashboard(page, doctor.email, doctor.password);
    await expectClinicDashboard(page);
    await page.goto("/about-us");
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
    await expect(page.getByRole("heading", { name: "Welcome Back" })).toBeVisible();
  });

  test("a private dashboard URL sends a signed-out visitor to the dashboard login", async ({
    page,
  }) => {
    await page.goto("/dashboard/patients/add");
    await expect(page).toHaveURL(/\/dashboard\/login$/);
    await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
  });

  test("the client navbar shows Dashboard on public pages only when signed in", async ({
    page,
    doctor,
    signIn,
  }) => {
    for (const path of ["/", "/about-us"]) {
      await page.goto(path);
      await expect(page.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/login");
    }
    await signIn(doctor.token);
    for (const path of ["/", "/about-us"]) {
      await page.goto(path);
      await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toHaveAttribute("href", "/dashboard");
      await expect(page.getByRole("link", { name: "Login" })).toHaveCount(0);
    }
  });
});
