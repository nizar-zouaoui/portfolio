/**
 * Cross-cutting behaviour: the colour theme, the site icon, keyboard use of the login form
 * and a refused sign-in's message. Uncaught page errors and console errors are checked on
 * every page of every test by the `consoleErrors` fixture.
 */
import { Page } from "@playwright/test";

import { expect, test } from "./support/fixtures";
import { fillLoginForm, formAlert, isLoginResponse, passwordField, toast } from "./support/ui";

/** The visible three-way theme switch of the bar: Light, Dark, System. */
const themeSwitch = (page: Page) => page.getByRole("group", { name: "Colour theme" });
const themeButton = (page: Page, name: "Light" | "Dark" | "System") =>
  themeSwitch(page).getByRole("button", { name, exact: true });

/** The chosen button is pressed, and only that one. */
const expectChosen = async (page: Page, chosen: "Light" | "Dark" | "System") => {
  for (const name of ["Light", "Dark", "System"] as const)
    await expect(themeButton(page, name)).toHaveAttribute("aria-pressed", String(name === chosen));
};

for (const app of [
  { name: "client", path: "/" },
  { name: "dashboard", path: "/dashboard/" },
]) {
  test(`the theme switch sets light, dark and system, and the choice survives a reload (${app.name})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(app.path);
    const html = page.locator("html");
    await expectChosen(page, "System");
    await expect(html).toHaveAttribute("data-theme", "light");

    await themeButton(page, "Dark").click();
    await expectChosen(page, "Dark");
    await expect(html).toHaveAttribute("data-theme", "dark");
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");
    // The theme is data-theme alone: no class on <html>.
    await expect(html).not.toHaveAttribute("class", /\bdark\b/);

    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expectChosen(page, "Dark");

    await themeButton(page, "Light").click();
    await expectChosen(page, "Light");
    await expect(html).toHaveAttribute("data-theme", "light");
    // Light stays light when the system is dark.
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html).toHaveAttribute("data-theme", "light");

    // System follows the (now dark) system setting, and its changes.
    await themeButton(page, "System").click();
    await expectChosen(page, "System");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(html).toHaveAttribute("data-theme", "light");
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("system");
    await page.reload();
    await expectChosen(page, "System");
    await expect(html).toHaveAttribute("data-theme", "light");
  });

  test(`an explicit theme stays when the system theme changes (${app.name})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(app.path);
    const html = page.locator("html");
    await expectChosen(page, "System");
    await themeButton(page, "Dark").click();
    await expectChosen(page, "Dark");
    await expect(html).toHaveAttribute("data-theme", "dark");

    // The operating system switches to dark and back (for example at dusk);
    // each switch is waited for until the page has dispatched its change event.
    await page.evaluate(() => {
      const w = window as Window & { systemThemeChanges?: boolean[] };
      w.systemThemeChanges = [];
      window
        .matchMedia("(prefers-color-scheme: dark)")
        .addEventListener("change", (event) => w.systemThemeChanges!.push(event.matches));
    });
    const changes = () =>
      page.evaluate(() => (window as Window & { systemThemeChanges?: boolean[] }).systemThemeChanges);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect.poll(changes).toEqual([true]);
    await page.emulateMedia({ colorScheme: "light" });
    await expect.poll(changes).toEqual([true, false]);
    await expect(html).toHaveAttribute("data-theme", "dark");
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
  });
}

for (const app of [
  { name: "client", path: "/login", signedIn: (page: Page) => expect(page).toHaveURL("/") },
  {
    name: "dashboard",
    path: "/dashboard/login",
    signedIn: (page: Page) => expect(page.getByRole("link", { name: "Patients", exact: true }).first()).toBeVisible(),
  },
]) {
  test(`the login form works with the keyboard alone (${app.name})`, async ({ page, doctor }) => {
    await page.goto(app.path);
    const email = page.getByRole("textbox", { name: "Email address" });
    const showPassword = page.getByRole("button", { name: "Show password" });
    const signIn = page.getByRole("button", { name: "Sign in" });

    await email.focus();
    await page.keyboard.type(doctor.email);
    await page.keyboard.press("Tab");
    await expect(passwordField(page)).toBeFocused();
    await page.keyboard.type(doctor.password);
    await page.keyboard.press("Tab");
    await expect(showPassword).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Hide password" })).toBeFocused();
    await expect(passwordField(page)).toHaveAttribute("type", "text");
    // Under the fields, before the button: "Forgot your password?".
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Forgot your password?" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(signIn).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(passwordField(page)).toBeFocused();

    await page.keyboard.press("Enter");
    await app.signedIn(page);
  });
}

test("a signed-out visitor gets the site icon, not the login page", async ({ page }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="icon"]').first().getAttribute("href");
  expect(href).toMatch(/^\/icon\.svg/);

  const response = await page.request.get(href ?? "", { maxRedirects: 0 });

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("image/svg+xml");
});

test("a refused login shows the message in the form, marks both fields and keeps the form usable", async ({
  page,
  doctor,
  consoleErrors,
}) => {
  consoleErrors.allow(/status of 401/);
  await page.goto("/login");
  const response = page.waitForResponse(isLoginResponse);
  await fillLoginForm(page, doctor.email, "Wrong-Password-1!");
  await page.getByRole("button", { name: "Sign in" }).click();
  const { message } = (await (await response).json()) as { message: string };
  expect(message).toBe("Invalid email or password");
  // The patient site says it in its own words, in the form, not in a toast.
  await expect(formAlert(page, "The email address or password is not correct.")).toBeVisible();
  await expect(toast(page, message)).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Email address" })).toHaveAttribute("aria-invalid", "true");
  await expect(passwordField(page)).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
});
