/**
 * Cross-cutting behaviour: the colour theme, the site icon, keyboard use of the login form
 * and error toasts. Uncaught page errors and console errors are checked on
 * every page of every test by the `consoleErrors` fixture.
 */
import { Page } from "@playwright/test";

import { expect, test } from "./support/fixtures";
import { fillLoginForm, isLoginResponse, passwordField, toast } from "./support/ui";

const themeToggle = (page: Page) => page.getByRole("button", { name: "Toggle color theme" });

for (const app of [
  { name: "client", path: "/" },
  { name: "dashboard", path: "/dashboard/" },
]) {
  test(`the dark mode toggle changes the theme and survives a reload (${app.name})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(app.path);
    const html = page.locator("html");
    await expect(themeToggle(page)).toHaveAttribute("title", "Theme: system");
    await expect(html).not.toHaveClass(/\bdark\b/);

    // system -> light -> dark
    await themeToggle(page).click();
    await expect(themeToggle(page)).toHaveAttribute("title", "Theme: light");
    await expect(html).not.toHaveClass(/\bdark\b/);
    await themeToggle(page).click();
    await expect(themeToggle(page)).toHaveAttribute("title", "Theme: dark");
    await expect(html).toHaveClass(/\bdark\b/);

    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(themeToggle(page)).toHaveAttribute("title", "Theme: dark");

    // dark -> system follows the (light) system setting again.
    await themeToggle(page).click();
    await expect(themeToggle(page)).toHaveAttribute("title", "Theme: system");
    await expect(html).not.toHaveClass(/\bdark\b/);
  });

  test(`an explicit theme stays when the system theme changes (${app.name})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(app.path);
    const html = page.locator("html");
    await expect(themeToggle(page)).toHaveAttribute("title", "Theme: system");
    await themeToggle(page).click();
    await themeToggle(page).click();
    await expect(themeToggle(page)).toHaveAttribute("title", "Theme: dark");
    await expect(html).toHaveClass(/\bdark\b/);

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
    await expect(html).toHaveClass(/\bdark\b/);
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");
    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);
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
    await page.keyboard.press("Tab");
    await expect(signIn).toBeFocused();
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

test("a refused login shows the server's message in a toast and keeps the form usable", async ({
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
  await expect(toast(page, message)).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
});
